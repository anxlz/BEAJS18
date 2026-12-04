import { parseInput } from "../../../common/utils/validation.js";
import { protect } from "../../gql/gql.utils.js";
import { postService, type PostService } from "../post.service.js";
import * as validators from "../post.validation.js";

// GQL Controller
export class PostResolver {
    private postService: PostService;

    constructor() {
        this.postService = postService;
    }

    feed = protect(async (userId, args: { page?: number; limit?: number }) => {
        const dto = parseInput(validators.getFeed.shape.query, args);
        return await this.postService.getFeed(userId, dto);
    });

    post = protect(async (userId, args: { postId: string }) => {
        const { postId } = parseInput(validators.postIdOnly.shape.params, args);
        return await this.postService.getPost(userId, postId);
    });
}

export const postResolver = new PostResolver();
