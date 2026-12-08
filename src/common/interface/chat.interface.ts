import type { Types } from "mongoose";
import type { ChatTypeEnum } from "../enum/index.js";

// One Chat Or One Group
export interface IChat {
    participants: Types.ObjectId[];
    type: ChatTypeEnum;
    createdBy: Types.ObjectId;
    groupName?: string;
    groupImage?: string;
    createdAt?: Date;
    updatedAt?: Date;
}

export interface IChatMessage {
    chatId: Types.ObjectId;
    content: string;
    createdBy: Types.ObjectId;
    createdAt?: Date;
    updatedAt?: Date;
}

// Socket Authenticated User
export interface IAuthSocketData {
    userId: string;
}
