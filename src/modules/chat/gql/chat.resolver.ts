import { parseInput } from "../../../common/utils/validation.js";
import { protect } from "../../gql/gql.utils.js";
import { emitNewMessage } from "../../realtime/realtime.utils.js";
import { chatService, type ChatService } from "../chat.service.js";
import * as validators from "../chat.validation.js";

// GQL Controller
export class ChatResolver {
    private chatService: ChatService;

    constructor() {
        this.chatService = chatService;
    }

    chatHistory = protect(async (userId, args: { userId: string; page?: number; limit?: number }) => {
        const dto = parseInput(validators.chatHistory, args);
        return await this.chatService.getOvoChat(userId, { friendId: dto.userId, page: dto.page, limit: dto.limit });
    });

    groups = protect(async (userId) => {
        return await this.chatService.getMyGroups(userId);
    });

    groupMessages = protect(async (userId, args: { groupId: string; page?: number; limit?: number }) => {
        const dto = parseInput(validators.groupMessagesArgs, args);
        return await this.chatService.getOvmChat(userId, dto);
    });

    sendMessage = protect(async (userId, args: { input: unknown }) => {
        const dto = parseInput(validators.sendMessage, args.input);
        const message = await this.chatService.sendMessage(userId, dto);
        // Live Delivery
        emitNewMessage(message);
        return message;
    });
}

export const chatResolver = new ChatResolver();
