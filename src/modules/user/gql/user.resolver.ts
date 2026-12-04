import { GenderEnum } from "../../../common/enum/index.js";
import { parseInput } from "../../../common/utils/validation.js";
import { protect, requireUser, toGraphQLError, type GqlContext } from "../../gql/gql.utils.js";
import { userService, type UserService } from "../user.service.js";
import * as validators from "../user.validation.js";

// GQL Controller
export class UserResolver {
    private userService: UserService;

    constructor() {
        this.userService = userService;
    }

    // ---------- Public ----------
    sayHi = (parent: unknown, args: { name?: string }, ctx: unknown): string => {
        return `Hi ${args.name ?? "there"}`;
    };

    sayHi2 = (parent: unknown, args: { name: string; gender: GenderEnum }, ctx: unknown): string => {
        const gender = args.gender === GenderEnum.FEMALE ? "female" : "male";
        return `Hi ${args.name} (${gender})`;
    };

    welcome = (parent: unknown, args: { name?: string }, ctx: unknown) => {
        return { name: args.name };
    };

    // ---------- Protected ----------
    me = protect(async (userId) => {
        return await this.userService.getProfile(userId);
    });

    profile = protect(async (userId, args: { userId: string }) => {
        const { userId: targetId } = parseInput(validators.userIdOnly.shape.params, args);
        return await this.userService.getUserProfile(userId, targetId);
    });
}

export const userResolver = new UserResolver();

// Nested User Field
export const resolveUserField = async (ctx: GqlContext, targetId: string) => {
    try {
        return await userService.getUserProfile(requireUser(ctx), targetId);
    } catch (error) {
        // Missing User Is Null
        if ((error as { cause?: { status?: number } }).cause?.status === 404) return null;
        throw toGraphQLError(error);
    }
};
