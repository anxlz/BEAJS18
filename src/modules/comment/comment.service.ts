import { Types } from "mongoose";
import { NotificationTypeEnum } from "../../common/enum/index.js";
import { BadRequestException, ForbiddenException, NotFoundException } from "../../common/exception/index.js";
import type { IComment, RawDocument } from "../../common/interface/index.js";
import { CommentRepository, PostRepository } from "../../common/repository/index.js";
import { PostAccessService } from "../../common/service/index.js";
import { notificationsService, type NotificationsService } from "../notification/notification.service.js";
import type { CreateCommentDto, CreateReplyDto, ListCommentsDto, UpdateCommentDto } from "./dto/index.js";

export class CommentService {
    constructor(
        private readonly commentRepository: CommentRepository = new CommentRepository(),
        private readonly postRepository: PostRepository = new PostRepository(),
        private readonly notifications: NotificationsService = notificationsService,
        private readonly postAccess: PostAccessService = new PostAccessService(postRepository)
    ) {}

    private toComment(comment: RawDocument<IComment>) {
        return {
            id: String(comment._id),
            content: comment.content,
            postId: String(comment.postId),
            parentId: comment.parentId ? String(comment.parentId) : null,
            userId: String(comment.userId),
            createdAt: comment.createdAt,
            updatedAt: comment.updatedAt
        };
    }

    // Find Post
    private async getPostOrFail(postId: string) {
        const post = await this.postRepository.findById(postId, undefined, { lean: true });
        if (!post) {
            throw new NotFoundException("Post not found");
        }
        return post;
    }

    // Find Comment
    private async getCommentOrFail(commentId: string) {
        const comment = await this.commentRepository.findById(commentId, undefined, { lean: true });
        if (!comment) {
            throw new NotFoundException("Comment not found");
        }
        return comment;
    }

    // ---------- 1. Create Comment Or Reply ----------
    async createComment(userId: string, postId: string, dto: CreateCommentDto) {
        const post = await this.postAccess.getVisiblePost(userId, postId);

        // Reply Checks
        let parent: RawDocument<IComment> | null = null;
        if (dto.parentId) {
            parent = await this.commentRepository.findOne({ _id: dto.parentId, postId }, undefined, { lean: true });
            if (!parent) {
                throw new NotFoundException("Parent comment not found on this post");
            }
            if (parent.parentId) {
                throw new BadRequestException("You can only reply to a main comment");
            }
        }

        const comment = await this.commentRepository.create({
            content: dto.content,
            postId: new Types.ObjectId(postId),
            ...(parent ? { parentId: parent._id } : {}),
            userId: new Types.ObjectId(userId)
        });

        // Notify Owner
        await this.notifications.notify({
            recipientId: String(parent ? parent.userId : post.userId),
            senderId: userId,
            type: parent ? NotificationTypeEnum.REPLY : NotificationTypeEnum.COMMENT,
            targetId: postId,
            commentId: String(comment._id)
        });
        return this.toComment(comment.toObject());
    }

    // ---------- 1.1 Create Reply ----------
    async createReply(userId: string, commentId: string, dto: CreateReplyDto) {
        // Post From Parent
        const parent = await this.getCommentOrFail(commentId);
        return await this.createComment(userId, String(parent.postId), { content: dto.content, parentId: commentId });
    }

    // ---------- 2. Get Post Comments With Replies ----------
    async getPostComments(viewerId: string, postId: string, dto: ListCommentsDto) {
        await this.postAccess.getVisiblePost(viewerId, postId);

        // Main Comments Only
        const filter = { postId, parentId: null };
        const [total, comments] = await Promise.all([
            this.commentRepository.countDocuments(filter),
            this.commentRepository.find(filter, undefined, {
                lean: true,
                sort: { createdAt: 1 },
                skip: (dto.page - 1) * dto.limit,
                limit: dto.limit
            })
        ]);

        // Nested Replies
        const replies = comments.length
            ? await this.commentRepository.find({ parentId: { $in: comments.map((comment) => comment._id) } }, undefined, {
                  lean: true,
                  sort: { createdAt: 1 }
              })
            : [];

        const repliesByComment = new Map<string, ReturnType<CommentService["toComment"]>[]>();
        for (const reply of replies) {
            const key = String(reply.parentId);
            repliesByComment.set(key, [...(repliesByComment.get(key) ?? []), this.toComment(reply)]);
        }

        return {
            total,
            page: dto.page,
            limit: dto.limit,
            items: comments.map((comment) => {
                const commentReplies = repliesByComment.get(String(comment._id)) ?? [];
                return { ...this.toComment(comment), repliesCount: commentReplies.length, replies: commentReplies };
            })
        };
    }

    // ---------- 3. Get Single Comment ----------
    async getComment(viewerId: string, commentId: string) {
        const comment = await this.getCommentOrFail(commentId);
        await this.postAccess.getVisiblePost(viewerId, String(comment.postId));
        return this.toComment(comment);
    }

    // ---------- 3.1 Get Comment Replies ----------
    async getReplies(viewerId: string, commentId: string) {
        const comment = await this.getCommentOrFail(commentId);
        await this.postAccess.getVisiblePost(viewerId, String(comment.postId));

        const replies = await this.commentRepository.find({ parentId: commentId }, undefined, {
            lean: true,
            sort: { createdAt: 1 }
        });
        return replies.map((reply) => this.toComment(reply));
    }

    // ---------- 4. Update Comment ----------
    async updateComment(userId: string, commentId: string, dto: UpdateCommentDto) {
        const comment = await this.getCommentOrFail(commentId);
        if (String(comment.userId) !== userId) {
            throw new ForbiddenException("Only the comment owner can update it");
        }
        await this.commentRepository.updateOne({ _id: commentId }, { $set: { content: dto.content } });
        return this.toComment({ ...comment, content: dto.content, updatedAt: new Date() });
    }

    // ---------- 5. Delete Comment And Replies ----------
    async deleteComment(userId: string, commentId: string) {
        const comment = await this.getCommentOrFail(commentId);
        const post = await this.getPostOrFail(String(comment.postId));

        // Owner Checks
        const isCommentOwner = String(comment.userId) === userId;
        const isPostOwner = String(post.userId) === userId;
        if (!isCommentOwner && !isPostOwner) {
            throw new ForbiddenException("Only the comment owner or the post owner can delete it");
        }

        // Cascade Replies
        const replies = await this.commentRepository.find({ parentId: commentId }, "_id", { lean: true });
        const ids = [commentId, ...replies.map((reply) => String(reply._id))];
        await this.commentRepository.updateMany(
            { _id: { $in: ids } },
            { $set: { deletedAt: new Date(), deletedBy: new Types.ObjectId(userId) } }
        );

        // Remove Their Notifications
        await this.notifications.removeCommentNotifications(ids);
        return { id: commentId, deletedReplies: replies.length };
    }
}

export const commentService = new CommentService();
