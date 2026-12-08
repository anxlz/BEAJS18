import { Router } from "express";
import { cloudFileUpload, fileValidation, successResponse } from "../../common/utils/index.js";
import { authentication, validation } from "../../middleware/index.js";
import { chatService } from "./chat.service.js";
import * as validators from "./chat.validation.js";

const router = Router();

// One Group Image
const uploadGroupImage = cloudFileUpload({ validation: fileValidation.image, maxSize: 2 }).array("image", 1);

router.use(authentication());

// 1. GET /chat?friendId=
router.get("/", validation(validators.ovoChat), async (req, res) => {
    const data = await chatService.getOvoChat(String(req.user._id), req.validate.query);
    successResponse({ res, message: "Chat fetched", data });
});

// 2. GET /chat/groups
router.get("/groups", async (req, res) => {
    const data = await chatService.getMyGroups(String(req.user._id));
    successResponse({ res, message: "Groups fetched", data });
});

// 3. GET /chat/group?groupId=
router.get("/group", validation(validators.ovmChat), async (req, res) => {
    const data = await chatService.getOvmChat(String(req.user._id), req.validate.query);
    successResponse({ res, message: "Group messages fetched", data });
});

// 4. POST /chat/group
router.post("/group", uploadGroupImage, validation(validators.createGroup), async (req, res) => {
    const [image] = (req.files as Express.Multer.File[] | undefined) ?? [];
    const data = await chatService.createChattingGroup(String(req.user._id), req.validate.body, image);
    successResponse({ res, status: 201, message: "Group created", data });
});

export default router;
