import { z } from "zod";
import type { IAuthSocket } from "../../../common/interface/index.js";
import { generalValidationFields, parseInput } from "../../../common/utils/validation.js";
import { getIo, SocketEvents, userRoom, type SocketResult } from "../../realtime/realtime.utils.js";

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

// User Socket Events
export class UserEvents {
    // Emit Modes Demo
    sayHi = (socket: IAuthSocket, payload: unknown): SocketResult => {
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
}

export const userEvents = new UserEvents();
