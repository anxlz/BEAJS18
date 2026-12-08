import { GraphQLID, GraphQLInt, GraphQLNonNull } from "graphql";

// Feed Pages
export const feed = {
    page: { type: GraphQLInt, defaultValue: 1 },
    limit: { type: GraphQLInt, defaultValue: 10 }
};

// One Post
export const post = {
    postId: { type: new GraphQLNonNull(GraphQLID) }
};
