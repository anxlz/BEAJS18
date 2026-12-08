import { z } from "zod";
import { generalValidationFields } from "../../common/utils/validation.js";

const { objectId, file } = generalValidationFields;

const content = z.string().trim().min(1).max(2000);

const pagination = {
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20)
};

const MAX_PARTICIPANTS = 50;

// Remove Duplicates
const unique = <T>(items: T[]): T[] => [...new Set(items)];

// One Form Value Is A String
const toArray = (value: unknown) => (typeof value === "string" ? [value] : value);

// ---------- Socket And GraphQL Payloads ----------
export const sendMessage = z.strictObject({ receiverId: objectId, content });

export const sendGroupMessage = z.strictObject({ groupId: objectId, content });

export const roomPayload = z.strictObject({ roomId: objectId });

export const typing = z.strictObject({ receiverId: objectId, isTyping: z.boolean().default(true) });

export const chatHistory = z.strictObject({ userId: objectId, ...pagination });

export const groupMessagesArgs = z.strictObject({ groupId: objectId, ...pagination });

// ---------- REST ----------
export const ovoChat = z.object({
    query: z.strictObject({ friendId: objectId, ...pagination })
});

export const ovmChat = z.object({
    query: z.strictObject({ groupId: objectId, ...pagination })
});

export const createGroup = z.object({
    body: z.strictObject({
        groupName: z.string().trim().min(2).max(50),
        participants: z.preprocess(toArray, z.array(objectId).min(1).max(MAX_PARTICIPANTS).transform(unique))
    }),
    files: z.array(file).max(1).optional()
});
