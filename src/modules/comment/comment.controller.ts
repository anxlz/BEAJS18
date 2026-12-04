import { Router } from "express";
import { successResponse } from "../../common/utils/index.js";
import { authentication, validation } from "../../middleware/index.js";
import { commentService } from "./comment.service.js";
import * as validators from "./comment.validation.js";

const router = Router();

router.use(authentication());

// 1. POST /comment/post/:postId
router.post("/post/:postId", validation(validators.createComment), async (req, res) => {
    const data = await commentService.createComment(String(req.user._id), req.validate.params.postId, req.validate.body);
    successResponse({ res, status: 201, message: req.validate.body.parentId ? "Reply created" : "Comment created", data });
});

// 1.1 POST /comment/:commentId/reply
router.post("/:commentId/reply", validation(validators.createReply), async (req, res) => {
    const data = await commentService.createReply(String(req.user._id), req.validate.params.commentId, req.validate.body);
    successResponse({ res, status: 201, message: "Reply created", data });
});

// 2. GET /comment/post/:postId
router.get("/post/:postId", validation(validators.listComments), async (req, res) => {
    const data = await commentService.getPostComments(String(req.user._id), req.validate.params.postId, req.validate.query);
    successResponse({ res, message: "Comments fetched", data });
});

// 3. GET /comment/:commentId
router.get("/:commentId", validation(validators.commentIdOnly), async (req, res) => {
    const data = await commentService.getComment(String(req.user._id), req.validate.params.commentId);
    successResponse({ res, message: "Comment fetched", data });
});

// 3.1 GET /comment/:commentId/replies
router.get("/:commentId/replies", validation(validators.commentIdOnly), async (req, res) => {
    const data = await commentService.getReplies(String(req.user._id), req.validate.params.commentId);
    successResponse({ res, message: "Replies fetched", data });
});

// 4. PATCH /comment/:commentId
router.patch("/:commentId", validation(validators.updateComment), async (req, res) => {
    const data = await commentService.updateComment(String(req.user._id), req.validate.params.commentId, req.validate.body);
    successResponse({ res, message: "Comment updated", data });
});

// 5. DELETE /comment/:commentId
router.delete("/:commentId", validation(validators.commentIdOnly), async (req, res) => {
    const data = await commentService.deleteComment(String(req.user._id), req.validate.params.commentId);
    successResponse({ res, message: "Comment deleted", data });
});

export default router;
