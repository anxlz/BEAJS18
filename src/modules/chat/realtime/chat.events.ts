import type { IAuthSocket } from "../../../common/interface/index.js";
import { parseInput } from "../../../common/utils/validation.js";
import { emitNewMessage, getIo, SocketEvents, userRoom, type SocketResult } from "../../realtime/realtime.utils.js";
import { chatService, type ChatService } from "../chat.service.js";
import * as validators from "../chat.validation.js";

// Chat Socket Events
export class ChatEvents {
    constructor(private readonly service: ChatService = chatService) {}

    // One To One
    sendMessage = async (socket: IAuthSocket, payload: unknown): Promise<SocketResult> => {
        const userId = socket.data.userId;
        const dto = parseInput(validators.sendMessage, payload);
        const message = await this.service.sendMessage(userId, dto);

        // Receiver Room Only
        emitNewMessage(message);
        // My Other Devices
        getIo().to(userRoom(userId)).emit(SocketEvents.SUCCESS_MESSAGE, message);
        return { message: "Message sent", status: 201, data: message };
    };

    typing = (socket: IAuthSocket, payload: unknown): void => {
        const userId = socket.data.userId;
        const dto = parseInput(validators.typing, payload);
        if (dto.receiverId === userId) return;
        socket.to(userRoom(dto.receiverId)).emit(SocketEvents.USER_TYPING, { userId, isTyping: dto.isTyping });
    };

    // Group Room
    joinRoom = async (socket: IAuthSocket, payload: unknown): Promise<SocketResult> => {
        const { roomId } = parseInput(validators.roomPayload, payload);
        await this.service.joinRoom(socket.data.userId, roomId);
        await socket.join(roomId);
        return { message: "Room joined", status: 200, data: { roomId } };
    };

    leaveRoom = async (socket: IAuthSocket, payload: unknown): Promise<SocketResult> => {
        const { roomId } = parseInput(validators.roomPayload, payload);
        await socket.leave(roomId);
        return { message: "Room left", status: 200, data: { roomId } };
    };

    sendGroupMessage = async (socket: IAuthSocket, payload: unknown): Promise<SocketResult> => {
        const dto = parseInput(validators.sendGroupMessage, payload);
        const message = await this.service.sendGroupMessage(socket.data.userId, dto);

        // Room Members Only
        getIo().to(dto.groupId).emit(SocketEvents.NEW_MESSAGE, message);
        return { message: "Message sent", status: 201, data: message };
    };
}

export const chatEvents = new ChatEvents();
