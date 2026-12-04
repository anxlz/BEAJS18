import { model, Schema } from "mongoose";
import type { IMessage } from "../../common/interface/index.js";

const messageSchema = new Schema<IMessage>(
    {
        senderId: { type: Schema.Types.ObjectId, ref: "User", required: true },
        receiverId: { type: Schema.Types.ObjectId, ref: "User", required: true },
        content: { type: String, required: true, minlength: 1, maxlength: 2000, trim: true }
    },
    { timestamps: true }
);

// Both Directions
messageSchema.index({ senderId: 1, receiverId: 1, createdAt: -1 });
messageSchema.index({ receiverId: 1, senderId: 1, createdAt: -1 });

export const MessageModel = model<IMessage>("Message", messageSchema);
