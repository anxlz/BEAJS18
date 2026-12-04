import { GraphQLError } from "graphql";
import { UnauthorizedException } from "../../common/exception/index.js";

// Per Request Data
export type GqlContext = {
    userId: string | null;
    authError: unknown;
};

const CODES: Record<number, string> = {
    400: "BAD_USER_INPUT",
    401: "UNAUTHENTICATED",
    403: "FORBIDDEN",
    404: "NOT_FOUND",
    409: "CONFLICT",
    429: "TOO_MANY_REQUESTS"
};

// App Error To GraphQL
export const toGraphQLError = (error: unknown): GraphQLError => {
    if (error instanceof GraphQLError) return error;

    const cause = (error as { cause?: { status?: number; issues?: unknown } }).cause;
    const status = cause?.status ?? 500;
    return new GraphQLError(status === 500 ? "Server error" : (error as Error).message, {
        extensions: { code: CODES[status] ?? "INTERNAL_SERVER_ERROR", status, issues: cause?.issues }
    });
};

// Login Required
export const requireUser = (ctx: GqlContext): string => {
    if (ctx.userId) return ctx.userId;
    throw ctx.authError ?? new UnauthorizedException("Authorization header is required");
};

// Protected Resolver
export const protect = <Args, Result, Parent = unknown>(
    resolver: (userId: string, args: Args, parent: Parent) => Promise<Result> | Result
) => {
    return async (parent: Parent, args: Args, ctx: GqlContext): Promise<Result> => {
        try {
            return await resolver(requireUser(ctx), args, parent);
        } catch (error) {
            throw toGraphQLError(error);
        }
    };
};
