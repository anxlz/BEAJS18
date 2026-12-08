import { GraphQLNonNull } from "graphql";
import * as PostGQLArgs from "./post.args.gql.js";
import { postResolver } from "./post.resolver.js";
import * as PostGQLTypes from "./post.types.gql.js";

export class PostGQLSchema {
    constructor() {}

    registerQuery() {
        return {
            feed: {
                type: new GraphQLNonNull(PostGQLTypes.postPageType),
                description: "My feed (token required)",
                args: PostGQLArgs.feed,
                resolve: postResolver.feed
            },
            post: {
                type: PostGQLTypes.postType,
                description: "One visible post (token required)",
                args: PostGQLArgs.post,
                resolve: postResolver.post
            }
        };
    }
}

export const postGQLSchema = new PostGQLSchema();
