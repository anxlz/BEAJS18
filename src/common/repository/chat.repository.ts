import { ChatModel } from "../../DB/model/index.js";
import type { IChat } from "../interface/index.js";
import { BaseRepository } from "./base.repository.js";

export class ChatRepository extends BaseRepository<IChat> {
    constructor() {
        super(ChatModel);
    }
}
