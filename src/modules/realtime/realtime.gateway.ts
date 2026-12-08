import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import { TokenTypeEnum } from "../../common/enum/index.js";
import { UnauthorizedException } from "../../common/exception/index.js";
import type { IAuthSocket } from "../../common/interface/index.js";
import { decodeToken } from "../../common/security/index.js";
import { realtimeService } from "../../common/service/index.js";
import { chatGateway } from "../chat/realtime/chat.gateway.js";
import { userGateway } from "../user/realtime/user.gateway.js";
import { getIo, setIo, SocketEvents, toErrorResponse, userRoom } from "./realtime.utils.js";

// Last Device Gone
const markOffline = async (socket: IAuthSocket): Promise<void> => {
    const userId = socket.data.userId;
    try {
        if ((await realtimeService.removeSocket(userId, socket.id)) === 0) {
            getIo().emit(SocketEvents.USER_OFFLINE, { userId, lastSeen: new Date() });
        }
    } catch (error) {
        console.log("Fail to update offline state", error);
    }
};

// ---------- Connection ----------
const onConnection = async (socket: IAuthSocket): Promise<void> => {
    const userId = socket.data.userId;

    // Handlers First
    chatGateway.register(socket);
    userGateway.register(socket);

    let tracked = false;
    let gone = false;
    socket.on("disconnect", () => {
        gone = true;
        if (tracked) void markOffline(socket);
    });

    try {
        await socket.join(userRoom(userId));
        const total = await realtimeService.addSocket(userId, socket.id);
        tracked = true;

        // Left While Joining
        if (gone) {
            await markOffline(socket);
            return;
        }
        // First Device Only
        if (total === 1) {
            socket.broadcast.emit(SocketEvents.USER_ONLINE, { userId });
        }
    } catch (error) {
        console.log("Fail to update online state", error);
    }
};

// ---------- Start ----------
export const initIo = (httpServer: HttpServer): Server => {
    const io = new Server(httpServer, { cors: { origin: "*" } });
    setIo(io);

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

    io.on("connection", (socket) => void onConnection(socket as IAuthSocket));
    return io;
};
