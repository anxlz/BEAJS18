import { z } from "zod";
import * as validators from "../chat.validation.js";

export type SendMessageDto = z.infer<typeof validators.sendMessage>;
export type SendGroupMessageDto = z.infer<typeof validators.sendGroupMessage>;
export type TypingDto = z.infer<typeof validators.typing>;
export type OvoChatDto = z.infer<typeof validators.ovoChat>["query"];
export type OvmChatDto = z.infer<typeof validators.ovmChat>["query"];
export type CreateGroupDto = z.infer<typeof validators.createGroup>["body"];

// Message Response
export interface IChatMessageItem {
    id: string;
    chatId: string;
    senderId: string;
    // One To One Only
    receiverId: string | null;
    // Group Only
    groupId: string | null;
    content: string;
    createdAt?: Date;
    sender?: { id: string; username: string; image: string | null };
}

export interface IChatPage {
    total: number;
    page: number;
    limit: number;
    hasMore: boolean;
    // Oldest First
    items: IChatMessageItem[];
}

export interface IGroupItem {
    id: string;
    groupName: string;
    groupImage: string | null;
    participants: string[];
    createdBy: string;
    createdAt?: Date;
}
