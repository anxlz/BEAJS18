import { GraphQLID, GraphQLNonNull, GraphQLString } from "graphql";
import { GenderEnum } from "../../../common/enum/index.js";
import { genderType } from "./user.types.gql.js";

// Optional Name
export const sayHi = {
    name: { type: GraphQLString }
};

// Required Name
export const sayHi2 = {
    name: { type: new GraphQLNonNull(GraphQLString), description: "userName" },
    gender: { type: genderType, defaultValue: GenderEnum.MALE }
};

// Other User
export const profile = {
    userId: { type: new GraphQLNonNull(GraphQLID) }
};
