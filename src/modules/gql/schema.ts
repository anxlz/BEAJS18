import { GraphQLObjectType, GraphQLSchema } from "graphql";
import { chatGQLSchema } from "../chat/gql/index.js";
import { postGQLSchema } from "../post/gql/index.js";
import { userGQLSchema } from "../user/gql/index.js";

// Read Operations
const query = new GraphQLObjectType({
    name: "Root_Schema_Query",
    description: "Optional text to describe object",
    fields: {
        ...userGQLSchema.registerQuery(),
        ...postGQLSchema.registerQuery(),
        ...chatGQLSchema.registerQuery()
    }
});

// Write Operations
const mutation = new GraphQLObjectType({
    name: "Root_Schema_Mutation",
    description: "All write operations",
    fields: {
        ...userGQLSchema.registerMutation(),
        ...chatGQLSchema.registerMutation()
    }
});

export const schema = new GraphQLSchema({ query, mutation });
