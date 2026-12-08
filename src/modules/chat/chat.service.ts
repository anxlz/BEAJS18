import { Types } from "mongoose";
import { ChatTypeEnum } from "../../common/enum/index.js";
import { BadRequestException, ForbiddenException, NotFoundException } from "../../common/exception/index.js";
import type { IChat, IChatMessage, IUser, RawDocument } from "../../common/interface/index.js";
import { ChatMessageRepository, ChatRepository, UserRepository } from "../../common/repository/index.js";
import { cloudService, type CloudService } from "../../common/service/index.js";
import type {
    CreateGroupDto,
    IChatMessageItem,
    IChatPage,
    IGroupItem,
    OvmChatDto,
    OvoChatDto,
    SendGroupMessageDto,
    SendMessageDto
} from "./dto/chat.dto.js";

type PopulatedUser = Pick<IUser, "firstName" | "lastName" | "image"> & { _id: Types.ObjectId };

const SENDER_FIELDS = "firstName lastName image";

const toSender = (user: PopulatedUser) => ({
    id: String(user._id),
    username: `${user.firstName} ${user.lastName}`,
    image: user.image ?? null
});

export class ChatService {
    constructor(
        private readonly chatRepository: ChatRepository = new ChatRepository(),
        private readonly chatMessageRepository: ChatMessageRepository = new ChatMessageRepository(),
        private readonly userRepository: UserRepository = new UserRepository(),
        private readonly cloud: CloudService = cloudService
    ) {}

    // ---------- Mapping ----------
    private toMessage(
        message: RawDocument<IChatMessage>,
        extra: { receiverId?: string; groupId?: string } = {}
    ): IChatMessageItem {
        // Populated Or Plain Id
        const author = message.createdBy as unknown as PopulatedUser | Types.ObjectId;
        const populated = typeof author === "object" && "firstName" in author;
        return {
            id: String(message._id),
            chatId: String(message.chatId),
            senderId: String(populated ? (author as PopulatedUser)._id : author),
            receiverId: extra.receiverId ?? null,
            groupId: extra.groupId ?? null,
            content: message.content,
            createdAt: message.createdAt,
            ...(populated ? { sender: toSender(author as PopulatedUser) } : {})
        };
    }

    private toGroup(chat: RawDocument<IChat>): IGroupItem {
        return {
            id: String(chat._id),
            groupName: chat.groupName as string,
            groupImage: chat.groupImage ?? null,
            participants: chat.participants.map(String),
            createdBy: String(chat.createdBy),
            createdAt: chat.createdAt
        };
    }

    // ---------- Shared ----------
    private async getPage(
        chatId: Types.ObjectId,
        page: number,
        limit: number,
        extra: { receiverId?: string; groupId?: string },
        withSender = false
    ): Promise<IChatPage> {
        const filter = { chatId };
        const [total, messages] = await Promise.all([
            this.chatMessageRepository.countDocuments(filter),
            this.chatMessageRepository.find(filter, undefined, {
                lean: true,
                sort: { createdAt: -1, _id: -1 },
                skip: (page - 1) * limit,
                limit,
                ...(withSender ? { populate: { path: "createdBy", select: SENDER_FIELDS } } : {})
            })
        ]);

        return {
            total,
            page,
            limit,
            hasMore: page * limit < total,
            // Oldest First
            items: messages.reverse().map((message) => this.toMessage(message, extra))
        };
    }

    // Member Of A Group
    private async findGroup(userId: string, groupId: string) {
        return await this.chatRepository.findOne(
            { _id: groupId, type: ChatTypeEnum.GROUP, participants: userId },
            undefined,
            { lean: true }
        );
    }

    // ---------- 1. Send One To One Message ----------
    async sendMessage(senderId: string, dto: SendMessageDto): Promise<IChatMessageItem> {
        if (senderId === dto.receiverId) {
            throw new BadRequestException("You cannot message yourself");
        }

        const receiver = await this.userRepository.findById(dto.receiverId, "confirmEmail friends", { lean: true });
        if (!receiver || !receiver.confirmEmail) {
            throw new NotFoundException("User not found");
        }
        if (!(receiver.friends ?? []).some((friend) => String(friend) === senderId)) {
            throw new ForbiddenException("You can chat with friends only");
        }

        const me = new Types.ObjectId(senderId);
        const friend = new Types.ObjectId(dto.receiverId);

        // Create On First Message
        let chat = await this.chatRepository.findOne(
            { type: ChatTypeEnum.INDIVIDUAL, participants: { $all: [me, friend] } },
            "_id",
            { lean: true }
        );
        if (!chat) {
            const created = await this.chatRepository.create({
                participants: [friend, me],
                type: ChatTypeEnum.INDIVIDUAL,
                createdBy: me
            });
            chat = created.toObject() as RawDocument<IChat>;
        }

        const message = await this.chatMessageRepository.create({ chatId: chat._id, content: dto.content, createdBy: me });
        return this.toMessage(message.toObject() as RawDocument<IChatMessage>, { receiverId: dto.receiverId });
    }

    // ---------- 2. Get One To One Chat ----------
    async getOvoChat(viewerId: string, dto: OvoChatDto): Promise<IChatPage> {
        if (viewerId === dto.friendId) {
            throw new BadRequestException("Choose another user");
        }
        const other = await this.userRepository.findById(dto.friendId, "_id confirmEmail", { lean: true });
        if (!other || !other.confirmEmail) {
            throw new NotFoundException("User not found");
        }

        const chat = await this.chatRepository.findOne(
            {
                type: ChatTypeEnum.INDIVIDUAL,
                participants: { $all: [new Types.ObjectId(viewerId), new Types.ObjectId(dto.friendId)] }
            },
            "_id",
            { lean: true }
        );
        // No Messages Yet
        if (!chat) {
            return { total: 0, page: dto.page, limit: dto.limit, hasMore: false, items: [] };
        }
        return await this.getPage(chat._id, dto.page, dto.limit, { receiverId: dto.friendId });
    }

    // ---------- 3. Create Group ----------
    async createChattingGroup(userId: string, dto: CreateGroupDto, file?: Express.Multer.File): Promise<IGroupItem> {
        // Creator Is Added Once
        const participants = dto.participants.filter((id) => id !== userId);
        if (!participants.length) {
            throw new BadRequestException("Choose at least one friend");
        }

        // Friends Only
        const friends = await this.userRepository.find({ _id: { $in: participants }, friends: userId }, "_id", { lean: true });
        if (friends.length !== participants.length) {
            throw new BadRequestException("All participants must be your friends");
        }

        const groupImage = file ? await this.cloud.uploadAsset({ file, path: `chat/${userId}` }) : undefined;
        try {
            const group = await this.chatRepository.create({
                participants: [new Types.ObjectId(userId), ...participants.map((id) => new Types.ObjectId(id))],
                type: ChatTypeEnum.GROUP,
                createdBy: new Types.ObjectId(userId),
                groupName: dto.groupName,
                ...(groupImage ? { groupImage } : {})
            });
            return this.toGroup(group.toObject() as RawDocument<IChat>);
        } catch (error) {
            // No Orphan Image
            if (groupImage) {
                await this.cloud.deleteAsset({ Key: groupImage }).catch(() => undefined);
            }
            throw error;
        }
    }

    // ---------- 4. My Groups ----------
    async getMyGroups(userId: string): Promise<IGroupItem[]> {
        const groups = await this.chatRepository.find(
            { type: ChatTypeEnum.GROUP, participants: userId },
            undefined,
            { lean: true, sort: { createdAt: -1 }, limit: 100 }
        );
        return groups.map((group) => this.toGroup(group));
    }

    // ---------- 5. Join Room ----------
    async joinRoom(userId: string, roomId: string): Promise<{ roomId: string }> {
        const group = await this.findGroup(userId, roomId);
        if (!group) {
            throw new ForbiddenException("You are not a member of this room");
        }
        return { roomId };
    }

    // ---------- 6. Send Group Message ----------
    async sendGroupMessage(userId: string, dto: SendGroupMessageDto): Promise<IChatMessageItem> {
        const group = await this.findGroup(userId, dto.groupId);
        if (!group) {
            throw new ForbiddenException("Invalid chatting group");
        }

        const message = await this.chatMessageRepository.create({
            chatId: group._id,
            content: dto.content,
            createdBy: new Types.ObjectId(userId)
        });
        const sender = await this.userRepository.findById(userId, SENDER_FIELDS, { lean: true });

        return {
            ...this.toMessage(message.toObject() as RawDocument<IChatMessage>, { groupId: dto.groupId }),
            ...(sender ? { sender: toSender(sender) } : {})
        };
    }

    // ---------- 7. Get Group Messages ----------
    async getOvmChat(viewerId: string, dto: OvmChatDto): Promise<IChatPage> {
        const group = await this.findGroup(viewerId, dto.groupId);
        if (!group) {
            throw new NotFoundException("Invalid chat");
        }
        return await this.getPage(group._id, dto.page, dto.limit, { groupId: dto.groupId }, true);
    }
}

export const chatService = new ChatService();
