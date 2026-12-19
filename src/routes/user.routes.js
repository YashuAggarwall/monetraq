import { Router } from "express";
import { getMe, deactivateMe } from "../controllers/user.controller.js";
import { getMyBalances } from "../controllers/balance.controller.js";
import { getMySettlements } from "../controllers/settlement.controller.js";
import authMiddleware from "../middlewares/auth.middleware.js";

const router = Router();

router.use(authMiddleware);

router.get("/me", getMe);
router.get("/me/balances", getMyBalances);
router.get("/me/settlements", getMySettlements);
router.delete("/me", deactivateMe);

export default router;
