import { GraphQLScalarType } from "graphql";

// ISO Date Output
export const dateTimeType = new GraphQLScalarType({
    name: "DateTime",
    description: "Date as an ISO string",
    serialize: (value) => new Date(value as string | number | Date).toISOString()
});
