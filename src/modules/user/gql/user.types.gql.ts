import { GraphQLBoolean, GraphQLEnumType, GraphQLID, GraphQLInt, GraphQLNonNull, GraphQLObjectType, GraphQLString } from "graphql";
import { FollowStatusEnum, GenderEnum } from "../../../common/enum/index.js";
import { dateTimeType } from "../../gql/gql.types.js";
import { realtimeService } from "../../../common/service/index.js";

// Response Type
export const sayHiType = new GraphQLObjectType({
    name: "SayHiResponse",
    description: "Welcome message response",
    fields: {
        name: { type: GraphQLString }
    }
});

// Enum Type
export const genderType = new GraphQLEnumType({
    name: "UserGender",
    values: {
        MALE: { value: GenderEnum.MALE },
        FEMALE: { value: GenderEnum.FEMALE }
    }
});

export const followStatusType = new GraphQLEnumType({
    name: "FollowStatus",
    values: {
        SELF: { value: FollowStatusEnum.SELF },
        FOLLOWING: { value: FollowStatusEnum.FOLLOWING },
        PENDING: { value: FollowStatusEnum.PENDING },
        NONE: { value: FollowStatusEnum.NONE }
    }
});

// Profile Type
export const userType = new GraphQLObjectType({
    name: "User",
    description: "User profile (email and phone are for the owner only)",
    fields: {
        id: { type: new GraphQLNonNull(GraphQLID) },
        username: { type: new GraphQLNonNull(GraphQLString) },
        image: { type: GraphQLString },
        isPrivate: { type: new GraphQLNonNull(GraphQLBoolean) },
        followersCount: { type: new GraphQLNonNull(GraphQLInt) },
        followingCount: { type: new GraphQLNonNull(GraphQLInt) },
        followStatus: { type: followStatusType },
        bio: { type: GraphQLString },
        gender: { type: genderType },
        email: { type: GraphQLString },
        phone: { type: GraphQLString },
        followRequestsCount: { type: GraphQLInt },
        createdAt: { type: dateTimeType },
        // Socket Presence
        isOnline: {
            type: new GraphQLNonNull(GraphQLBoolean),
            resolve: (user: { id: string }) => realtimeService.isOnline(user.id)
        }
    }
});
