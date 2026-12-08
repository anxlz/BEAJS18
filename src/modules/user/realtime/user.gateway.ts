import type { IAuthSocket } from "../../../common/interface/index.js";
import { listen, SocketEvents } from "../../realtime/realtime.utils.js";
import { userEvents, type UserEvents } from "./user.events.js";

// Register User Events
export class UserGateway {
    constructor(private readonly events: UserEvents = userEvents) {}

    register = (socket: IAuthSocket): void => {
        listen(socket, SocketEvents.SAY_HI, (payload) => this.events.sayHi(socket, payload));
    };
}

export const userGateway = new UserGateway();
