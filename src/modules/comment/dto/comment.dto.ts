import { z } from "zod";
import * as validators from "../comment.validation.js";

export type CreateCommentDto = z.infer<typeof validators.createComment>["body"];
export type CreateReplyDto = z.infer<typeof validators.createReply>["body"];
export type ListCommentsDto = z.infer<typeof validators.listComments>["query"];
export type UpdateCommentDto = z.infer<typeof validators.updateComment>["body"];
