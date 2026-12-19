import { Router } from "express";
import {
  createExpense,
  getGroupExpenses,
  getExpenseDetails,
  updateExpense,
  deleteExpense,
} from "../controllers/expense.controller.js";

const router = Router({ mergeParams: true });

router.post("/", createExpense);
router.get("/", getGroupExpenses);
router.get("/:expenseId", getExpenseDetails);
router.patch("/:expenseId", updateExpense);
router.delete("/:expenseId", deleteExpense);

export default router;
