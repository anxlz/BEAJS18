import type { Server, Socket } from "socket.io";

// ---------- Event Names ----------
export const SocketEvents = {
    SEND_MESSAGE: "send_message",
    SEND_GROUP_MESSAGE: "send_group_message",
    NEW_MESSAGE: "new_message",
    SUCCESS_MESSAGE: "success_message",
    JOIN_ROOM: "join_room",
    LEAVE_ROOM: "leave_room",
    TYPING: "typing",
    USER_TYPING: "user_typing",
    USER_ONLINE: "user_online",
    USER_OFFLINE: "user_offline",
    SAY_HI: "sayHi",
    SAY_HI_BACK: "sayHiBack",
    CUSTOM_ERROR: "custom_error"
} as const;

let io: Server | undefined;

export const setIo = (server: Server): void => {
    io = server;
};

export const getIo = (): Server => {
    if (!io) {
        throw new Error("Socket server is not started");
    }
    return io;
};

// ---------- Rooms ----------
export const userRoom = (userId: string): string => `user:${userId}`;

// Private Message Only
export const emitNewMessage = (message: { receiverId: string | null }): void => {
    if (!message.receiverId) return;
    io?.to(userRoom(message.receiverId)).emit(SocketEvents.NEW_MESSAGE, message);
};

// ---------- Helpers ----------
type Ack = (response: unknown) => void;
export type SocketResult = { message: string; status: number; data?: unknown };

export const toErrorResponse = (error: unknown) => {
    const cause = (error as { cause?: { status?: number; issues?: unknown } }).cause;
    const status = cause?.status ?? 500;
    return {
        message: status === 500 ? "Server error" : (error as Error).message,
        status,
        issues: cause?.issues
    };
};

// Ack Or Custom Error
export const listen = (
    socket: Socket,
    event: string,
    handler: (payload: unknown) => Promise<SocketResult | void> | SocketResult | void
): void => {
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
