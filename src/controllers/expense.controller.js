import AppError from "../utils/appError.js";
import parseId from "../utils/parseId.js";
import { VALID_SPLIT_TYPES } from "../utils/splitExpense.js";
import * as expenseService from "../services/expense.service.js";

function parseAmount(value) {
  if (!Number.isInteger(value) || value <= 0) {
    throw new AppError("Amount must be a positive integer in paise", 400);
  }
  return value;
}

function parseDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new AppError("Invalid expense date", 400);
  }
  return date;
}

export async function createExpense(req, res) {
  const description =
    typeof req.body?.description === "string" ? req.body.description.trim() : "";
  const amount = req.body?.amount;
  const paidById = req.body?.paidById;
  const splitType = req.body?.splitType || "EQUAL";
  const participantIds = req.body?.participantIds;
  const splits = req.body?.splits;
  const expenseDate =
    req.body?.expenseDate !== undefined ? parseDate(req.body.expenseDate) : new Date();

  if (!description) {
    throw new AppError("Description is required", 400);
  }

  parseAmount(amount);

  if (!Number.isInteger(paidById) || paidById <= 0) {
    throw new AppError("paidById must be a positive integer", 400);
  }

  if (!VALID_SPLIT_TYPES.includes(splitType)) {
    throw new AppError("splitType must be EQUAL, EXACT, or PERCENTAGE", 400);
  }

  const expense = await expenseService.createExpense(req.groupId, {
    description,
    amount,
    paidById,
    splitType,
    expenseDate,
    participantIds,
    splits,
  });

  return res.status(201).json({
    message: "Expense created successfully",
    expense,
  });
}

export async function getGroupExpenses(req, res) {
  const expenses = await expenseService.getGroupExpenses(req.groupId);

  return res.status(200).json({ expenses });
}

export async function getExpenseDetails(req, res) {
  const expenseId = parseId(req.params.expenseId, "expense ID");
  const expense = await expenseService.getExpenseById(req.groupId, expenseId);

  return res.status(200).json({ expense });
}

export async function updateExpense(req, res) {
  const expenseId = parseId(req.params.expenseId, "expense ID");
  const updates = {};

  if (req.body?.description !== undefined) {
    const description =
      typeof req.body.description === "string" ? req.body.description.trim() : "";
    if (!description) {
      throw new AppError("Description cannot be empty", 400);
    }
    updates.description = description;
  }

  if (req.body?.amount !== undefined) {
    updates.amount = parseAmount(req.body.amount);
  }

  if (req.body?.paidById !== undefined) {
    if (!Number.isInteger(req.body.paidById) || req.body.paidById <= 0) {
      throw new AppError("paidById must be a positive integer", 400);
    }
    updates.paidById = req.body.paidById;
  }

  if (req.body?.expenseDate !== undefined) {
    updates.expenseDate = parseDate(req.body.expenseDate);
  }

  if (req.body?.splitType !== undefined) {
    if (!VALID_SPLIT_TYPES.includes(req.body.splitType)) {
      throw new AppError("splitType must be EQUAL, EXACT, or PERCENTAGE", 400);
    }
    updates.splitType = req.body.splitType;
  }

  if (req.body?.participantIds !== undefined) {
    updates.participantIds = req.body.participantIds;
  }

  if (req.body?.splits !== undefined) {
    updates.splits = req.body.splits;
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError("Provide at least one field to update", 400);
  }

  const expense = await expenseService.updateExpense(req.groupId, expenseId, updates);

  return res.status(200).json({
    message: "Expense updated successfully",
    expense,
  });
}

export async function deleteExpense(req, res) {
  const expenseId = parseId(req.params.expenseId, "expense ID");
  await expenseService.deleteExpense(req.groupId, expenseId);

  return res.status(200).json({
    message: "Expense deleted successfully",
  });
}
