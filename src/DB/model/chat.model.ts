import { model, Schema } from "mongoose";
import { ChatTypeEnum } from "../../common/enum/index.js";
import type { IChat } from "../../common/interface/index.js";

const chatSchema = new Schema<IChat>(
    {
        participants: {
            type: [{ type: Schema.Types.ObjectId, ref: "User" }],
            required: true,
            validate: { validator: (list: unknown[]) => list.length >= 2, message: "A chat needs two participants" }
        },
        type: { type: String, enum: Object.values(ChatTypeEnum), required: true },
        createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
        // Group Only
        groupName: {
            type: String,
            minlength: 2,
            maxlength: 50,
            trim: true,
            required: function (this: any) {
                return this.type === ChatTypeEnum.GROUP;
            }
        },
        groupImage: { type: String }
    },
    { timestamps: true }
);

chatSchema.index({ participants: 1, type: 1 });

export const ChatModel = model<IChat>("Chat", chatSchema);
