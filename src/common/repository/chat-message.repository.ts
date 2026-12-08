import { ChatMessageModel } from "../../DB/model/index.js";
import type { IChatMessage } from "../interface/index.js";
import { BaseRepository } from "./base.repository.js";

export class ChatMessageRepository extends BaseRepository<IChatMessage> {
    constructor() {
        super(ChatMessageModel);
    }
}
