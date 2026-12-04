import { z } from "zod";
import * as validators from "../chat.validation.js";

export type SendMessageDto = z.infer<typeof validators.sendMessage>;
export type TypingDto = z.infer<typeof validators.typing>;
export type ChatHistoryDto = z.infer<typeof validators.chatHistory>;
