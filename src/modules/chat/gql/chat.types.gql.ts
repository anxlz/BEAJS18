import {
    GraphQLBoolean,
    GraphQLID,
    GraphQLInputObjectType,
    GraphQLInt,
    GraphQLList,
    GraphQLNonNull,
    GraphQLObjectType,
    GraphQLString
} from "graphql";
import { dateTimeType } from "../../gql/gql.types.js";
import type { GqlContext } from "../../gql/gql.utils.js";
import { resolveUserField } from "../../user/gql/user.resolver.js";
import { userType } from "../../user/gql/user.types.gql.js";

type MessageParent = { senderId: string; receiverId: string };

// Input Type
export const sendMessageInput = new GraphQLInputObjectType({
    name: "SendMessageInput",
    fields: {
        receiverId: { type: new GraphQLNonNull(GraphQLID) },
        content: { type: new GraphQLNonNull(GraphQLString) }
    }
});

// Message Type
export const messageType = new GraphQLObjectType({
    name: "Message",
    fields: {
        id: { type: new GraphQLNonNull(GraphQLID) },
        senderId: { type: new GraphQLNonNull(GraphQLID) },
        receiverId: { type: new GraphQLNonNull(GraphQLID) },
        content: { type: new GraphQLNonNull(GraphQLString) },
        createdAt: { type: dateTimeType },
        // My Message
        mine: {
            type: new GraphQLNonNull(GraphQLBoolean),
            resolve: (message: MessageParent, args: unknown, ctx: GqlContext) => message.senderId === ctx.userId
        },
        sender: {
            type: userType,
            resolve: (message: MessageParent, args: unknown, ctx: GqlContext) => resolveUserField(ctx, message.senderId)
        },
        receiver: {
            type: userType,
            resolve: (message: MessageParent, args: unknown, ctx: GqlContext) => resolveUserField(ctx, message.receiverId)
        }
    }
});

export const messagePageType = new GraphQLObjectType({
    name: "MessagePage",
    fields: {
        total: { type: new GraphQLNonNull(GraphQLInt) },
        page: { type: new GraphQLNonNull(GraphQLInt) },
        limit: { type: new GraphQLNonNull(GraphQLInt) },
        hasMore: { type: new GraphQLNonNull(GraphQLBoolean) },
        // Oldest First
        items: { type: new GraphQLNonNull(new GraphQLList(new GraphQLNonNull(messageType))) }
    }
});
