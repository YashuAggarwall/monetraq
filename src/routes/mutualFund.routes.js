import { Router } from "express";
import authMiddleware from "../middlewares/auth.middleware.js";
import {
  searchSchemes,
  getPortfolio,
  addHolding,
  updateHolding,
  deleteHolding,
} from "../controllers/mutualFund.controller.js";

const router = Router();

router.use(authMiddleware);

router.get("/search", searchSchemes);
router.get("/", getPortfolio);
router.post("/", addHolding);
router.patch("/:holdingId", updateHolding);
router.delete("/:holdingId", deleteHolding);

export default router;
