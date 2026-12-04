import type { Server as HttpServer } from "node:http";
import { Server, type Socket } from "socket.io";
import { z } from "zod";
import { TokenTypeEnum } from "../../common/enum/index.js";
import { UnauthorizedException } from "../../common/exception/index.js";
import { decodeToken } from "../../common/security/index.js";
import { generalValidationFields, parseInput } from "../../common/utils/validation.js";
import * as chatValidators from "../chat/chat.validation.js";
import { chatService } from "../chat/chat.service.js";

// ---------- Event Names ----------
export const SocketEvents = {
    SEND_MESSAGE: "send_message",
    NEW_MESSAGE: "new_message",
    TYPING: "typing",
    USER_TYPING: "user_typing",
    USER_ONLINE: "user_online",
    USER_OFFLINE: "user_offline",
    SAY_HI: "sayHi",
    SAY_HI_BACK: "sayHiBack",
    CUSTOM_ERROR: "custom_error"
} as const;

let io: Server | undefined;

// ---------- Rooms ----------
export const userRoom = (userId: string): string => `user:${userId}`;

export const getIo = (): Server => {
    if (!io) {
        throw new Error("Socket server is not started");
    }
    return io;
};

// Online Means One Socket
export const isUserOnline = async (userId: string): Promise<boolean> => {
    if (!io) return false;
    return (await io.in(userRoom(userId)).fetchSockets()).length > 0;
};

// Private Message Only
export const emitNewMessage = (message: { receiverId: string }): void => {
    io?.to(userRoom(message.receiverId)).emit(SocketEvents.NEW_MESSAGE, message);
};

// ---------- Helpers ----------
type Ack = (response: unknown) => void;
type Result = { message: string; status: number; data?: unknown };

const userIdOf = (socket: Socket): string => socket.data.userId;

const toErrorResponse = (error: unknown) => {
    const cause = (error as { cause?: { status?: number; issues?: unknown } }).cause;
    const status = cause?.status ?? 500;
    return {
        message: status === 500 ? "Server error" : (error as Error).message,
        status,
        issues: cause?.issues
    };
};

// Ack Or Custom Error
const listen = (socket: Socket, event: string, handler: (payload: unknown) => Promise<Result | void> | Result | void) => {
    socket.on(event, async (payload: unknown, ack?: unknown) => {
        const reply = typeof ack === "function" ? (ack as Ack) : undefined;
        try {
            const result = await handler(payload);
            if (result) reply?.(result);
        } catch (error) {
            const response = toErrorResponse(error);
            if (reply) {
                reply(response);
            } else {
                socket.emit(SocketEvents.CUSTOM_ERROR, response);
            }
        }
    });
};

// ---------- sayHi Demo ----------
const sayHiPayload = z
    .strictObject({
        name: z.string().trim().min(1).max(50).optional(),
        mode: z.enum(["me", "others", "all", "to", "except"]).default("me"),
        userId: generalValidationFields.objectId.optional()
    })
    .refine((data) => !["to", "except"].includes(data.mode) || !!data.userId, {
        path: ["userId"],
        message: "userId is required for to and except"
    });

const sayHi = (socket: Socket, payload: unknown): Result => {
    const { name, mode, userId } = parseInput(sayHiPayload, payload ?? {});
    const text = `Hi ${name ?? "there"} FROM BE`;
    const event = SocketEvents.SAY_HI_BACK;

    switch (mode) {
        // Only Sender
        case "me":
            socket.emit(event, text);
            break;
        // Everyone Except Sender
        case "others":
            socket.broadcast.emit(event, text);
            break;
        // Everyone
        case "all":
            getIo().emit(event, text);
            break;
        // One User Room
        case "to":
            getIo().to(userRoom(userId as string)).emit(event, text);
            break;
        // All Except One Room
        case "except":
            getIo().except(userRoom(userId as string)).emit(event, text);
            break;
    }
    return { message: "Done", status: 200, data: { mode } };
};

// ---------- Connection ----------
const onConnection = (socket: Socket): void => {
    const userId = userIdOf(socket);
    const room = userRoom(userId);

    // 1. Send Message
    listen(socket, SocketEvents.SEND_MESSAGE, async (payload) => {
        const dto = parseInput(chatValidators.sendMessage, payload);
        const message = await chatService.sendMessage(userId, dto);
        emitNewMessage(message);
        return { message: "Message sent", status: 201, data: message };
    });

    // 2. Typing
    listen(socket, SocketEvents.TYPING, (payload) => {
        const dto = parseInput(chatValidators.typing, payload);
        if (dto.receiverId === userId) return;
        socket.to(userRoom(dto.receiverId)).emit(SocketEvents.USER_TYPING, { userId, isTyping: dto.isTyping });
    });

    // 3. Say Hi
    listen(socket, SocketEvents.SAY_HI, (payload) => sayHi(socket, payload));

    // 4. Disconnect
    socket.on("disconnect", async () => {
        // Last Device Only
        if ((await getIo().in(room).fetchSockets()).length === 0) {
            getIo().emit(SocketEvents.USER_OFFLINE, { userId, lastSeen: new Date() });
        }
    });

    // 5. Join Room
    void (async () => {
        await socket.join(room);
        // First Device Only
        if ((await getIo().in(room).fetchSockets()).length === 1) {
            socket.broadcast.emit(SocketEvents.USER_ONLINE, { userId });
        }
    })().catch(() => undefined);
};

// ---------- Start ----------
export const initIo = (httpServer: HttpServer): Server => {
    io = new Server(httpServer, { cors: { origin: "*" } });

    // Authentication
    io.use(async (socket, next) => {
        try {
            // Header For Postman
            const raw = socket.handshake.auth?.token ?? socket.handshake.headers.authorization;
            if (typeof raw !== "string" || !raw.trim()) {
                throw new UnauthorizedException("Token is required");
            }
            const token = raw.startsWith("Bearer ") ? raw.slice(7) : raw;
            const { user } = await decodeToken({ token, tokenType: TokenTypeEnum.ACCESS });
            socket.data.userId = String(user._id);
            next();
        } catch (error) {
            const response = toErrorResponse(error);
            const err = new Error(response.message) as Error & { data?: unknown };
            err.data = { status: response.status };
            next(err);
        }
    });

    io.on("connection", onConnection);
    return io;
};
