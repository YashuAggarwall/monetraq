import AppError from "../utils/appError.js";
import parseId from "../utils/parseId.js";
import * as personalExpenseService from "../services/personalExpense.service.js";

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

function parseCategory(value) {
  if (typeof value !== "string" || !personalExpenseService.VALID_CATEGORIES.includes(value)) {
    throw new AppError(
      `category must be one of: ${personalExpenseService.VALID_CATEGORIES.join(", ")}`,
      400
    );
  }
  return value;
}

function parseMonthYear(query) {
  const now = new Date();
  const month = query?.month !== undefined ? Number(query.month) : now.getUTCMonth() + 1;
  const year = query?.year !== undefined ? Number(query.year) : now.getUTCFullYear();

  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new AppError("month must be an integer between 1 and 12", 400);
  }

  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    throw new AppError("year must be an integer between 2000 and 2100", 400);
  }

  return { month, year };
}

export async function createPersonalExpense(req, res) {
  const description =
    typeof req.body?.description === "string" ? req.body.description.trim() : "";
  const amount = req.body?.amount;
  const category =
    req.body?.category !== undefined ? parseCategory(req.body.category) : "OTHER";
  const expenseDate =
    req.body?.expenseDate !== undefined ? parseDate(req.body.expenseDate) : new Date();

  if (!description) {
    throw new AppError("Description is required", 400);
  }

  parseAmount(amount);

  const expense = await personalExpenseService.createPersonalExpense(req.user.id, {
    description,
    amount,
    category,
    expenseDate,
  });

  return res.status(201).json({
    message: "Personal expense created successfully",
    expense,
  });
}

export async function getPersonalExpenses(req, res) {
  const { month, year } = parseMonthYear(req.query);
  const category =
    req.query?.category !== undefined ? parseCategory(req.query.category) : undefined;

  const expenses = await personalExpenseService.getPersonalExpensesByMonth(req.user.id, {
    month,
    year,
    category,
  });

  return res.status(200).json({
    month,
    year,
    expenses,
  });
}

export async function updateMonthlyBudget(req, res) {
  const value = req.body?.monthlyBudget;

  if (value !== null) {
    parseAmount(value);
  }

  const monthlyBudget = await personalExpenseService.setMonthlyBudget(req.user.id, value);

  return res.status(200).json({
    message:
      monthlyBudget === null
        ? "Monthly budget cleared"
        : "Monthly budget updated successfully",
    monthlyBudget,
  });
}

export async function getMonthlyAnalytics(req, res) {
  const monthsCount = req.query?.months !== undefined ? Number(req.query.months) : 6;

  if (![3, 6, 12].includes(monthsCount)) {
    throw new AppError("months must be 3, 6, or 12", 400);
  }

  const analytics = await personalExpenseService.getMonthlyAnalytics(
    req.user.id,
    monthsCount
  );

  return res.status(200).json(analytics);
}

export async function getMonthlySummary(req, res) {
  const { month, year } = parseMonthYear(req.query);
  const summary = await personalExpenseService.getMonthlySummary(req.user.id, {
    month,
    year,
  });

  return res.status(200).json(summary);
}

export async function updatePersonalExpense(req, res) {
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

  if (req.body?.category !== undefined) {
    updates.category = parseCategory(req.body.category);
  }

  if (req.body?.expenseDate !== undefined) {
    updates.expenseDate = parseDate(req.body.expenseDate);
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError("Provide at least one field to update", 400);
  }

  const expense = await personalExpenseService.updatePersonalExpense(
    req.user.id,
    expenseId,
    updates
  );

  return res.status(200).json({
    message: "Personal expense updated successfully",
    expense,
  });
}

export async function deletePersonalExpense(req, res) {
  const expenseId = parseId(req.params.expenseId, "expense ID");
  await personalExpenseService.deletePersonalExpense(req.user.id, expenseId);

  return res.status(200).json({
    message: "Personal expense deleted successfully",
  });
}
