import { z } from "zod";
import { generalValidationFields } from "../../common/utils/validation.js";

const { objectId } = generalValidationFields;

const content = z.string().trim().min(1).max(1000);

export const createComment = z.object({
    params: z.strictObject({ postId: objectId }),
    // Reply With parentId
    body: z.strictObject({ content, parentId: objectId.optional() })
});

// Reply Route Body
export const createReply = z.object({
    params: z.strictObject({ commentId: objectId }),
    body: z.strictObject({ content })
});

export const listComments = z.object({
    params: z.strictObject({ postId: objectId }),
    query: z.strictObject({
        page: z.coerce.number().int().min(1).default(1),
        limit: z.coerce.number().int().min(1).max(50).default(10)
    })
});

export const commentIdOnly = z.object({
    params: z.strictObject({ commentId: objectId })
});

export const updateComment = z.object({
    params: z.strictObject({ commentId: objectId }),
    body: z.strictObject({ content })
});
