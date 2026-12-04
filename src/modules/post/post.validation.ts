import { z } from "zod";
import { EmojiEnum, PrivacyEnum } from "../../common/enum/index.js";
import { generalValidationFields } from "../../common/utils/validation.js";

const { objectId, file } = generalValidationFields;

export const MAX_POST_ATTACHMENTS = 3;
const MAX_MENTIONS = 20;

// ---------- Shared Fields ----------
const content = z.string().trim().min(1).max(2000);

// Form Text Values
const allowShare = z.union([z.boolean(), z.stringbool()]);

const privacy = z.coerce.number().refine((value) => Object.values(PrivacyEnum).includes(value), { message: "Invalid privacy" });

// Remove Duplicates
const unique = <T>(items: T[]): T[] => [...new Set(items)];

const mentionsList = z.array(objectId).max(MAX_MENTIONS).transform(unique);

const pagination = z.strictObject({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10)
});

// ---------- Schemas ----------
export const createPost = z
    .object({
        body: z.strictObject({
            content: content.optional(),
            allowShare: allowShare.optional(),
            privacy: privacy.optional(),
            mentions: mentionsList.optional()
        }),
        files: z.array(file).max(MAX_POST_ATTACHMENTS).optional()
    })
    .superRefine((data, ctx) => {
        if (!data.body.content?.length && !data.files?.length) {
            ctx.addIssue({
                code: "custom",
                path: ["body", "content"],
                message: "content is required"
            });
        }
    });

export const postIdOnly = z.object({
    params: z.strictObject({ postId: objectId })
});

export const updatePost = z
    .object({
        params: z.strictObject({ postId: objectId }),
        body: z.strictObject({
            content: content.optional(),
            allowShare: allowShare.optional(),
            privacy: privacy.optional(),
            mentions: mentionsList.optional(),
            removeMentions: mentionsList.optional(),
            // Old File Keys
            removeAttachments: z.array(z.string().trim().min(1)).max(MAX_POST_ATTACHMENTS).transform(unique).optional()
        }),
        files: z.array(file).max(MAX_POST_ATTACHMENTS).optional()
    })
    .superRefine((data, ctx) => {
        // At Least One
        const hasChange = Object.values(data.body).some((value) => value !== undefined) || !!data.files?.length;
        if (!hasChange) {
            ctx.addIssue({
                code: "custom",
                path: ["body"],
                message: "Send at least one field to update"
            });
        }

        // Same User Twice
        const { mentions = [], removeMentions = [] } = data.body;
        if (mentions.some((id) => removeMentions.includes(id))) {
            ctx.addIssue({
                code: "custom",
                path: ["body", "removeMentions"],
                message: "A user cannot be mentioned and removed together"
            });
        }
    });

export const listPosts = z.object({
    query: pagination
});

export const getFeed = listPosts;

export const reactToPost = z.object({
    params: z.strictObject({ postId: objectId }),
    body: z.strictObject({ reaction: z.enum(EmojiEnum) })
});
