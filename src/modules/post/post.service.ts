import { unlink } from "node:fs/promises";
import { Types } from "mongoose";
import { NotificationTypeEnum, PrivacyEnum, StorageApproachEnum } from "../../common/enum/index.js";
import { BadRequestException, ForbiddenException, NotFoundException } from "../../common/exception/index.js";
import type { IPost, RawDocument } from "../../common/interface/index.js";
import { CommentRepository, PostRepository, UserRepository } from "../../common/repository/index.js";
import { cloudService, PostAccessService } from "../../common/service/index.js";
import { createOtp } from "../../common/utils/index.js";
import { notificationsService, type NotificationsService } from "../notification/notification.service.js";
import type { CreatePostDto, FeedDto, ListPostsDto, ReactToPostDto, UpdatePostDto } from "./dto/index.js";
import { MAX_POST_ATTACHMENTS } from "./post.validation.js";

// Ids To ObjectIds
const toObjectIds = (ids: string[]) => ids.map((id) => new Types.ObjectId(id));

export class PostService {
    constructor(
        private readonly postRepository: PostRepository = new PostRepository(),
        private readonly commentRepository: CommentRepository = new CommentRepository(),
        private readonly userRepository: UserRepository = new UserRepository(),
        private readonly notifications: NotificationsService = notificationsService,
        private readonly postAccess: PostAccessService = new PostAccessService(postRepository, userRepository)
    ) {}

    private async toPost(post: RawDocument<IPost>) {
        const attachments = await Promise.all(
            (post.attachments ?? []).map(async (key) => ({
                key,
                url: await cloudService.createFetchPreSignedAssetLink({ Key: key })
            }))
        );
        return {
            id: String(post._id),
            content: post.content ?? null,
            attachments,
            mentions: (post.mentions ?? []).map(String),
            reactions: (post.reactions ?? []).map((item) => ({ userId: String(item.userId), reaction: item.reaction })),
            reactionsCount: (post.reactions ?? []).length,
            allowShare: post.allowShare ?? true,
            privacy: post.privacy ?? PrivacyEnum.PUBLIC,
            userId: String(post.userId),
            createdAt: post.createdAt,
            updatedAt: post.updatedAt
        };
    }

    // Upload Files
    private async uploadFiles(folder: string | number, files: Express.Multer.File[]) {
        try {
            return await cloudService.uploadAssets({
                storageApproach: StorageApproachEnum.DISK,
                path: `post/${folder}`,
                files
            });
        } finally {
            await Promise.all(files.map((file) => unlink(file.path).catch(() => undefined)));
        }
    }

    // Delete Files
    private async deleteFiles(keys: string[]) {
        if (keys.length) {
            await cloudService.deleteAssets({ Keys: keys.map((Key) => ({ Key })) });
        }
    }

    // Find Owned Post
    private async getOwnedPost(userId: string, postId: string) {
        const post = await this.postRepository.findById(postId, undefined, { lean: true });
        if (!post) {
            throw new NotFoundException("Post not found");
        }
        if (String(post.userId) !== userId) {
            throw new ForbiddenException("Only the post owner can do this");
        }
        return post;
    }

    // Privacy Filter
    private getPrivacy(userId: string, friends: Types.ObjectId[] = []) {
        return {
            $or: [
                // Public For Everyone
                { privacy: PrivacyEnum.PUBLIC },
                // My Posts
                { userId: new Types.ObjectId(userId) },
                // Friends Posts Only
                { userId: { $in: friends }, privacy: PrivacyEnum.FRIENDS }
            ]
        };
    }

    // Mentioned Accounts Exist
    private async assertUsersExist(ids: string[]) {
        if (!ids.length) return;
        const found = await this.userRepository.find({ _id: { $in: ids } }, "_id", { lean: true });
        if (found.length !== ids.length) {
            throw new NotFoundException("Some of mentioned account not exist");
        }
    }

    // Notify Mentions
    private async notifyMentions(authorId: string, postId: string, privacy: PrivacyEnum, mentions: string[] = []) {
        if (!mentions.length || privacy === PrivacyEnum.ONLY_ME) return;

        // Friends Only
        let recipients = mentions;
        if (privacy === PrivacyEnum.FRIENDS) {
            const author = await this.userRepository.findById(authorId, "friends", { lean: true });
            const friends = (author?.friends ?? []).map(String);
            recipients = mentions.filter((id) => friends.includes(id));
        }

        await Promise.all(
            recipients.map((recipientId) =>
                this.notifications.notify({
                    recipientId,
                    senderId: authorId,
                    type: NotificationTypeEnum.MENTION,
                    targetId: postId
                })
            )
        );
    }

    // ---------- 1. Create Post ----------
    async createPost(userId: string, dto: CreatePostDto, files: Express.Multer.File[] = []) {
        const { content, mentions, allowShare = true, privacy = PrivacyEnum.PUBLIC } = dto;
        if (!content && !files.length) {
            throw new BadRequestException("Post needs content or attachments");
        }

        await this.assertUsersExist(mentions ?? []);

        const folderId = createOtp();
        const attachments = await this.uploadFiles(folderId, files);
        const post = await this.postRepository.create({
            folderId,
            content,
            attachments,
            mentions: toObjectIds(mentions ?? []),
            allowShare,
            privacy,
            userId: new Types.ObjectId(userId)
        });

        await this.notifyMentions(userId, String(post._id), privacy, mentions);
        return await this.toPost(post.toObject());
    }

    // ---------- 2. Get All Posts ----------
    async getMyPosts(userId: string) {
        const posts = await this.postRepository.find({ userId }, undefined, { lean: true, sort: { createdAt: -1 } });
        return await Promise.all(posts.map((post) => this.toPost(post)));
    }

    // ---------- 2.1 Get Feed ----------
    async getFeed(userId: string, dto: FeedDto) {
        // Own, Following, Friends
        const viewer = await this.userRepository.findById(userId, "following friends", { lean: true });
        const filter = {
            $or: [
                { userId: new Types.ObjectId(userId) },
                { userId: { $in: viewer?.following ?? [] }, privacy: PrivacyEnum.PUBLIC },
                { userId: { $in: viewer?.friends ?? [] }, privacy: { $in: [PrivacyEnum.PUBLIC, PrivacyEnum.FRIENDS] } }
            ]
        };

        const [total, posts] = await Promise.all([
            this.postRepository.countDocuments(filter),
            this.postRepository.find(filter, undefined, {
                lean: true,
                sort: { createdAt: -1 },
                skip: (dto.page - 1) * dto.limit,
                limit: dto.limit
            })
        ]);
        return {
            total,
            page: dto.page,
            limit: dto.limit,
            items: await Promise.all(posts.map((post) => this.toPost(post)))
        };
    }

    // ---------- 2.2 List All Posts With Privacy ----------
    async listPosts(userId: string, dto: ListPostsDto) {
        const viewer = await this.userRepository.findById(userId, "friends", { lean: true });
        const filter = this.getPrivacy(userId, viewer?.friends);

        const [total, posts] = await Promise.all([
            this.postRepository.countDocuments(filter),
            this.postRepository.find(filter, undefined, {
                lean: true,
                sort: { createdAt: -1 },
                skip: (dto.page - 1) * dto.limit,
                limit: dto.limit
            })
        ]);
        return {
            total,
            page: dto.page,
            limit: dto.limit,
            items: await Promise.all(posts.map((post) => this.toPost(post)))
        };
    }

    // ---------- 3. Get Single Post ----------
    async getPost(viewerId: string, postId: string) {
        const post = await this.postAccess.getVisiblePost(viewerId, postId);
        return await this.toPost(post);
    }

    // ---------- 4. Update Post ----------
    async updatePost(userId: string, postId: string, dto: UpdatePostDto, files: Express.Multer.File[] = []) {
        const { allowShare, privacy, content, mentions = [], removeAttachments = [], removeMentions = [] } = dto;
        const post = await this.getOwnedPost(userId, postId);

        // Old Files Only
        const oldAttachments = post.attachments ?? [];
        if (removeAttachments.some((key) => !oldAttachments.includes(key))) {
            throw new BadRequestException("Some attachments to remove do not belong to this post");
        }

        // Final Post Shape
        const postContent = content || post.content || "";
        const remainingAttachments = oldAttachments.length - removeAttachments.length + files.length;
        if (remainingAttachments > MAX_POST_ATTACHMENTS) {
            throw new BadRequestException(`A post can hold ${MAX_POST_ATTACHMENTS} attachments at most`);
        }
        if (!postContent.length && remainingAttachments <= 0) {
            throw new BadRequestException("Sorry we cannot hold an empty post please provide post content or attachments");
        }
        await this.assertUsersExist(mentions);

        const newAttachments = files.length ? await this.uploadFiles(post.folderId ?? userId, files) : [];

        // Attachments After Update
        const attachmentsAfter = {
            $setUnion: [{ $setDifference: [{ $ifNull: ["$attachments", []] }, removeAttachments] }, newAttachments]
        };

        // Atomic Update
        const updated = await this.postRepository.findOneAndUpdate(
            {
                _id: postId,
                userId,
                // Attachments Limit
                $expr: { $lte: [{ $size: attachmentsAfter }, MAX_POST_ATTACHMENTS] }
            },
            [
                {
                    $set: {
                        allowShare: allowShare ?? post.allowShare,
                        privacy: privacy ?? post.privacy,
                        // Keep Text Literal
                        content: { $literal: postContent },
                        attachments: attachmentsAfter,
                        mentions: {
                            $setUnion: [
                                { $setDifference: [{ $ifNull: ["$mentions", []] }, toObjectIds(removeMentions)] },
                                toObjectIds(mentions)
                            ]
                        }
                    }
                }
            ]
        );

        // Undo New Uploads
        if (!updated) {
            await this.deleteFiles(newAttachments);
            throw new NotFoundException("Fail to update this post");
        }

        await this.deleteFiles(removeAttachments);

        // New Mentions Only
        const oldMentions = (post.mentions ?? []).map(String);
        await this.notifyMentions(
            userId,
            postId,
            updated.privacy,
            mentions.filter((id) => !oldMentions.includes(id))
        );
        return await this.toPost(updated);
    }

    // ---------- 4.1 React To Post (Like Pipeline) ----------
    async reactToPost(userId: string, postId: string, dto: ReactToPostDto) {
        const { reaction } = dto;
        const viewerId = new Types.ObjectId(userId);
        const viewer = await this.userRepository.findById(userId, "friends", { lean: true });

        // One Atomic Update
        const post = await this.postRepository.findOneAndUpdate(
            { _id: postId, ...this.getPrivacy(userId, viewer?.friends) },
            [
                // Default Empty
                { $set: { reactions: { $ifNull: ["$reactions", []] } } },
                {
                    $set: {
                        reactions: {
                            $let: {
                                vars: {
                                    userReactions: {
                                        $filter: {
                                            input: "$reactions",
                                            as: "item",
                                            cond: { $eq: ["$$item.userId", viewerId] }
                                        }
                                    }
                                },
                                in: {
                                    // Already Reacted
                                    $cond: [
                                        { $gt: [{ $size: "$$userReactions" }, 0] },
                                        {
                                            $cond: [
                                                { $eq: [{ $first: "$$userReactions.reaction" }, reaction] },
                                                // Same Removes
                                                {
                                                    $filter: {
                                                        input: "$reactions",
                                                        as: "item",
                                                        cond: { $ne: ["$$item.userId", viewerId] }
                                                    }
                                                },
                                                // Other Changes
                                                {
                                                    $map: {
                                                        input: "$reactions",
                                                        as: "item",
                                                        in: {
                                                            $cond: [
                                                                { $eq: ["$$item.userId", viewerId] },
                                                                { $mergeObjects: ["$$item", { reaction, updatedAt: "$$NOW" }] },
                                                                "$$item"
                                                            ]
                                                        }
                                                    }
                                                }
                                            ]
                                        },
                                        // First Reaction
                                        {
                                            $concatArrays: [
                                                "$reactions",
                                                [{ userId: viewerId, reaction, createdAt: "$$NOW", updatedAt: "$$NOW" }]
                                            ]
                                        }
                                    ]
                                }
                            }
                        }
                    }
                }
            ]
        );

        // Missing Or Hidden
        if (!post) {
            throw new NotFoundException("Post not found");
        }

        const reactions = post.reactions ?? [];
        const mine = reactions.find((item) => String(item.userId) === userId);
        return { postId, myReaction: mine?.reaction ?? null, reactionsCount: reactions.length };
    }

    // ---------- 5. Delete Post ----------
    async deletePost(userId: string, postId: string) {
        await this.getOwnedPost(userId, postId);
        await this.postRepository.updateOne(
            { _id: postId },
            { $set: { deletedAt: new Date(), deletedBy: new Types.ObjectId(userId) } }
        );
        return { id: postId };
    }

    // ---------- 6. Force Delete Post ----------
    async forceDeletePost(userId: string, postId: string) {
        const post = await this.postRepository.findOne({ _id: postId, paranoid: false }, undefined, { lean: true });
        if (!post) {
            throw new NotFoundException("Post not found");
        }
        if (String(post.userId) !== userId) {
            throw new ForbiddenException("Only the post owner can do this");
        }

        await this.postRepository.deleteOne({ _id: postId });
        await this.commentRepository.deleteMany({ postId });
        await this.notifications.removePostNotifications(postId);
        await this.deleteFiles(post.attachments ?? []);
        return { id: postId };
    }
}

export const postService = new PostService();
