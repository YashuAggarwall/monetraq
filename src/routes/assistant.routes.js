import { Router } from "express";
import authMiddleware from "../middlewares/auth.middleware.js";
import { chat } from "../controllers/assistant.controller.js";

const router = Router();

router.use(authMiddleware);
router.post("/chat", chat);

export default router;
