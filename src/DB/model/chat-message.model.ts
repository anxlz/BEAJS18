import { model, Schema } from "mongoose";
import type { IChatMessage } from "../../common/interface/index.js";

const chatMessageSchema = new Schema<IChatMessage>(
    {
        chatId: { type: Schema.Types.ObjectId, ref: "Chat", required: true },
        content: { type: String, required: true, minlength: 1, maxlength: 2000, trim: true },
        createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true }
    },
    { timestamps: true }
);

// Newest First
chatMessageSchema.index({ chatId: 1, createdAt: -1 });

export const ChatMessageModel = model<IChatMessage>("ChatMessage", chatMessageSchema);
