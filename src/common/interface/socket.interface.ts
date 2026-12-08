import type { Socket } from "socket.io";
import type { IAuthSocketData } from "./chat.interface.js";

// Socket After Auth
export interface IAuthSocket extends Socket {
    data: IAuthSocketData;
}
