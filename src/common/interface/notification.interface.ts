import type { Types } from "mongoose";
import type { NotificationTypeEnum } from "../enum/index.js";

export interface INotification {
    recipient_id: Types.ObjectId;
    sender_id: Types.ObjectId;
    type: NotificationTypeEnum;
    // Post Or User
    target_id: Types.ObjectId;
    // Comment Or Reply
    comment_id?: Types.ObjectId;
    is_seen: boolean;
    created_at?: Date;
}
