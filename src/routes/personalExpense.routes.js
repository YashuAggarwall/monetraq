import { Router } from "express";
import authMiddleware from "../middlewares/auth.middleware.js";
import {
  createPersonalExpense,
  getPersonalExpenses,
  getMonthlySummary,
  getMonthlyAnalytics,
  updateMonthlyBudget,
  updatePersonalExpense,
  deletePersonalExpense,
} from "../controllers/personalExpense.controller.js";

const router = Router();

router.use(authMiddleware);

router.get("/summary", getMonthlySummary);
router.get("/analytics", getMonthlyAnalytics);
router.put("/budget", updateMonthlyBudget);
router.post("/", createPersonalExpense);
router.get("/", getPersonalExpenses);
router.patch("/:expenseId", updatePersonalExpense);
router.delete("/:expenseId", deletePersonalExpense);

export default router;
