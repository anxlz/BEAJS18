import { MessageModel } from "../../DB/model/index.js";
import type { IMessage } from "../interface/index.js";
import { BaseRepository } from "./base.repository.js";

export class MessageRepository extends BaseRepository<IMessage> {
    constructor() {
        super(MessageModel);
    }
}
