import { Types } from "mongoose";
import { BadRequestException, NotFoundException } from "../../common/exception/index.js";
import type { IMessage, RawDocument } from "../../common/interface/index.js";
import { MessageRepository, UserRepository } from "../../common/repository/index.js";
import type { ChatHistoryDto, SendMessageDto } from "./dto/chat.dto.js";

export class ChatService {
    constructor(
        private readonly messageRepository: MessageRepository = new MessageRepository(),
        private readonly userRepository: UserRepository = new UserRepository()
    ) {}

    private toMessage(message: RawDocument<IMessage>) {
        return {
            id: String(message._id),
            senderId: String(message.senderId),
            receiverId: String(message.receiverId),
            content: message.content,
            createdAt: message.createdAt
        };
    }

    // Other User Must Exist
    private async assertUser(userId: string) {
        const user = await this.userRepository.findById(userId, "_id confirmEmail", { lean: true });
        if (!user || !user.confirmEmail) {
            throw new NotFoundException("User not found");
        }
    }

    // ---------- 1. Send And Save Message ----------
    async sendMessage(senderId: string, dto: SendMessageDto) {
        if (senderId === dto.receiverId) {
            throw new BadRequestException("You cannot message yourself");
        }
        await this.assertUser(dto.receiverId);

        const message = await this.messageRepository.create({
            senderId: new Types.ObjectId(senderId),
            receiverId: new Types.ObjectId(dto.receiverId),
            content: dto.content
        });
        return this.toMessage(message.toObject() as RawDocument<IMessage>);
    }

    // ---------- 2. Chat History ----------
    async getHistory(viewerId: string, dto: ChatHistoryDto) {
        if (viewerId === dto.userId) {
            throw new BadRequestException("Choose another user");
        }
        await this.assertUser(dto.userId);

        const me = new Types.ObjectId(viewerId);
        const other = new Types.ObjectId(dto.userId);
        // Both Directions
        const filter = {
            $or: [
                { senderId: me, receiverId: other },
                { senderId: other, receiverId: me }
            ]
        };

        const [total, messages] = await Promise.all([
            this.messageRepository.countDocuments(filter),
            this.messageRepository.find(filter, undefined, {
                lean: true,
                sort: { createdAt: -1, _id: -1 },
                skip: (dto.page - 1) * dto.limit,
                limit: dto.limit
            })
        ]);

        return {
            total,
            page: dto.page,
            limit: dto.limit,
            hasMore: dto.page * dto.limit < total,
            // Oldest First
            items: messages.reverse().map((message) => this.toMessage(message))
        };
    }
}

export const chatService = new ChatService();
