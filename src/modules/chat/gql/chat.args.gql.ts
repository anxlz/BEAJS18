import { GraphQLID, GraphQLInt, GraphQLNonNull } from "graphql";
import { sendMessageInput } from "./chat.types.gql.js";

// Chat With One User
export const chatHistory = {
    userId: { type: new GraphQLNonNull(GraphQLID) },
    page: { type: GraphQLInt, defaultValue: 1 },
    limit: { type: GraphQLInt, defaultValue: 20 }
};

export const sendMessage = {
    input: { type: new GraphQLNonNull(sendMessageInput) }
};

// Group Messages
export const groupMessages = {
    groupId: { type: new GraphQLNonNull(GraphQLID) },
    page: { type: GraphQLInt, defaultValue: 1 },
    limit: { type: GraphQLInt, defaultValue: 20 }
};
