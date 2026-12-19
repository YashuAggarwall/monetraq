import { Router } from "express";
import authMiddleware from "../middlewares/auth.middleware.js";
import groupMemberMiddleware from "../middlewares/groupMember.middleware.js";
import {
  createGroup,
  getMyGroups,
  getGroupDetails,
  updateGroup,
  addMember,
  removeMember,
} from "../controllers/group.controller.js";
import { getGroupBalances } from "../controllers/balance.controller.js";
import expenseRoutes from "./expense.routes.js";
import settlementRoutes from "./settlement.routes.js";

const router = Router();

router.use(authMiddleware);

router.post("/", createGroup);
router.get("/", getMyGroups);

router.get("/:groupId", groupMemberMiddleware, getGroupDetails);
router.patch("/:groupId", groupMemberMiddleware, updateGroup);
router.post("/:groupId/members", groupMemberMiddleware, addMember);
router.delete("/:groupId/members/:userId", groupMemberMiddleware, removeMember);

router.use("/:groupId/expenses", groupMemberMiddleware, expenseRoutes);
router.use("/:groupId/settlements", groupMemberMiddleware, settlementRoutes);
router.get("/:groupId/balances", groupMemberMiddleware, getGroupBalances);

export default router;
