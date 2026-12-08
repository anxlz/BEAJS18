import type { IAuthSocket } from "../../../common/interface/index.js";
import { listen, SocketEvents } from "../../realtime/realtime.utils.js";
import { chatEvents, type ChatEvents } from "./chat.events.js";

// Register Chat Events
export class ChatGateway {
    constructor(private readonly events: ChatEvents = chatEvents) {}

    register = (socket: IAuthSocket): void => {
        listen(socket, SocketEvents.SEND_MESSAGE, (payload) => this.events.sendMessage(socket, payload));
        listen(socket, SocketEvents.SEND_GROUP_MESSAGE, (payload) => this.events.sendGroupMessage(socket, payload));
        listen(socket, SocketEvents.JOIN_ROOM, (payload) => this.events.joinRoom(socket, payload));
        listen(socket, SocketEvents.LEAVE_ROOM, (payload) => this.events.leaveRoom(socket, payload));
        listen(socket, SocketEvents.TYPING, (payload) => this.events.typing(socket, payload));
    };
}

export const chatGateway = new ChatGateway();
