import { Router } from "express";
import {
  recordSettlement,
  getGroupSettlements,
} from "../controllers/settlement.controller.js";

const router = Router({ mergeParams: true });

router.post("/", recordSettlement);
router.get("/", getGroupSettlements);

export default router;
