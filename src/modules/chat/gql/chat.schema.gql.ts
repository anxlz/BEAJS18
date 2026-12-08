import { GraphQLList, GraphQLNonNull } from "graphql";
import * as ChatGQLArgs from "./chat.args.gql.js";
import { chatResolver } from "./chat.resolver.js";
import * as ChatGQLTypes from "./chat.types.gql.js";

export class ChatGQLSchema {
    constructor() {}

    registerQuery() {
        return {
            chatHistory: {
                type: new GraphQLNonNull(ChatGQLTypes.messagePageType),
                description: "Messages between me and one user (token required)",
                args: ChatGQLArgs.chatHistory,
                resolve: chatResolver.chatHistory
            },
            groups: {
                type: new GraphQLNonNull(new GraphQLList(new GraphQLNonNull(ChatGQLTypes.groupType))),
                description: "Groups I am a member of (token required)",
                resolve: chatResolver.groups
            },
            groupMessages: {
                type: new GraphQLNonNull(ChatGQLTypes.messagePageType),
                description: "Messages of one group I belong to (token required)",
                args: ChatGQLArgs.groupMessages,
                resolve: chatResolver.groupMessages
            }
        };
    }

    registerMutation() {
        return {
            sendMessage: {
                type: new GraphQLNonNull(ChatGQLTypes.messageType),
                description: "Save a message and push it to the receiver (token required)",
                args: ChatGQLArgs.sendMessage,
                resolve: chatResolver.sendMessage
            }
        };
    }
}

export const chatGQLSchema = new ChatGQLSchema();
