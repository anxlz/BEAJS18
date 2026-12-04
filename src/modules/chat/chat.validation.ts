import { z } from "zod";
import { generalValidationFields } from "../../common/utils/validation.js";

const { objectId } = generalValidationFields;

const content = z.string().trim().min(1).max(2000);

// Socket And GraphQL Payloads
export const sendMessage = z.strictObject({ receiverId: objectId, content });

export const typing = z.strictObject({ receiverId: objectId, isTyping: z.boolean().default(true) });

export const chatHistory = z.strictObject({
    userId: objectId,
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20)
});
