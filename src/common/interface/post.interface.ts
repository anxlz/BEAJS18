import type { Types } from "mongoose";
import type { EmojiEnum, PrivacyEnum } from "../enum/index.js";

export interface IReaction {
    userId: Types.ObjectId;
    reaction: EmojiEnum;
    createdAt?: Date;
    updatedAt?: Date;
}

export interface IPost {
    folderId?: number;
    content?: string;
    attachments?: string[];
    mentions?: Types.ObjectId[];
    reactions?: IReaction[];
    allowShare: boolean;
    privacy: PrivacyEnum;
    userId: Types.ObjectId;
    deletedAt?: Date;
    deletedBy?: Types.ObjectId;
    createdAt?: Date;
    updatedAt?: Date;
}
