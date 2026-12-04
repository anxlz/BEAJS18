import type { IncomingHttpHeaders } from "node:http";
import { TokenTypeEnum } from "../../common/enum/index.js";
import { UnauthorizedException } from "../../common/exception/index.js";
import { decodeToken } from "../../common/security/index.js";
import type { GqlContext } from "./gql.utils.js";

// Verify Token Once
export const createContext = async (req: { raw: { headers: IncomingHttpHeaders } }): Promise<GqlContext> => {
    const { authorization } = req.raw.headers;

    // Public Queries Allowed
    if (!authorization) {
        return { userId: null, authError: null };
    }

    try {
        const [scheme, token] = authorization.split(" ");
        if (scheme !== "Bearer" || !token) {
            throw new UnauthorizedException("Invalid authorization format");
        }
        const { user } = await decodeToken({ token, tokenType: TokenTypeEnum.ACCESS });
        return { userId: String(user._id), authError: null };
    } catch (error) {
        // Resolvers Decide
        return { userId: null, authError: error };
    }
};
