import {
    GraphQLBoolean,
    GraphQLEnumType,
    GraphQLID,
    GraphQLInt,
    GraphQLList,
    GraphQLNonNull,
    GraphQLObjectType,
    GraphQLString
} from "graphql";
import { EmojiEnum, PrivacyEnum } from "../../../common/enum/index.js";
import { dateTimeType } from "../../gql/gql.types.js";
import type { GqlContext } from "../../gql/gql.utils.js";
import { resolveUserField } from "../../user/gql/user.resolver.js";
import { userType } from "../../user/gql/user.types.gql.js";

// Enum Types
export const privacyType = new GraphQLEnumType({
    name: "PostPrivacy",
    values: {
        PUBLIC: { value: PrivacyEnum.PUBLIC },
        FRIENDS: { value: PrivacyEnum.FRIENDS },
        ONLY_ME: { value: PrivacyEnum.ONLY_ME }
    }
});

export const reactionType = new GraphQLEnumType({
    name: "ReactionType",
    values: {
        LIKE: { value: EmojiEnum.LIKE },
        LOVE: { value: EmojiEnum.LOVE },
        HAHA: { value: EmojiEnum.HAHA },
        WOW: { value: EmojiEnum.WOW },
        SAD: { value: EmojiEnum.SAD },
        ANGRY: { value: EmojiEnum.ANGRY }
    }
});

// Nested Types
export const attachmentType = new GraphQLObjectType({
    name: "PostAttachment",
    fields: {
        key: { type: new GraphQLNonNull(GraphQLString) },
        url: { type: GraphQLString }
    }
});

export const postReactionType = new GraphQLObjectType({
    name: "PostReaction",
    fields: {
        userId: { type: new GraphQLNonNull(GraphQLID) },
        reaction: { type: new GraphQLNonNull(reactionType) },
        // Who Reacted
        user: {
            type: userType,
            resolve: (item: { userId: string }, args: unknown, ctx: GqlContext) => resolveUserField(ctx, item.userId)
        }
    }
});

// Main Type
export const postType = new GraphQLObjectType({
    name: "Post",
    fields: {
        id: { type: new GraphQLNonNull(GraphQLID) },
        content: { type: GraphQLString },
        attachments: { type: new GraphQLNonNull(new GraphQLList(new GraphQLNonNull(attachmentType))) },
        mentions: { type: new GraphQLNonNull(new GraphQLList(new GraphQLNonNull(GraphQLID))) },
        reactions: { type: new GraphQLNonNull(new GraphQLList(new GraphQLNonNull(postReactionType))) },
        reactionsCount: { type: new GraphQLNonNull(GraphQLInt) },
        allowShare: { type: new GraphQLNonNull(GraphQLBoolean) },
        privacy: { type: new GraphQLNonNull(privacyType) },
        userId: { type: new GraphQLNonNull(GraphQLID) },
        createdAt: { type: dateTimeType },
        updatedAt: { type: dateTimeType },
        // Post Owner
        author: {
            type: userType,
            resolve: (post: { userId: string }, args: unknown, ctx: GqlContext) => resolveUserField(ctx, post.userId)
        }
    }
});

export const postPageType = new GraphQLObjectType({
    name: "PostPage",
    fields: {
        total: { type: new GraphQLNonNull(GraphQLInt) },
        page: { type: new GraphQLNonNull(GraphQLInt) },
        limit: { type: new GraphQLNonNull(GraphQLInt) },
        items: { type: new GraphQLNonNull(new GraphQLList(new GraphQLNonNull(postType))) }
    }
});
