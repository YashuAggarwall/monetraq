import prisma from "../config/prisma.js";
import AppError from "../utils/appError.js";

export const VALID_CATEGORIES = [
  "FOOD",
  "RENT",
  "TRAVEL",
  "BILLS",
  "SHOPPING",
  "HEALTH",
  "ENTERTAINMENT",
  "OTHER",
];

function getMonthDateRange(month, year) {
  return {
    start: new Date(Date.UTC(year, month - 1, 1)),
    end: new Date(Date.UTC(year, month, 1)),
  };
}

export function createPersonalExpense(userId, data) {
  return prisma.personalExpense.create({
    data: {
      userId,
      ...data,
    },
  });
}

export function getPersonalExpensesByMonth(userId, { month, year, category }) {
  const { start, end } = getMonthDateRange(month, year);

  return prisma.personalExpense.findMany({
    where: {
      userId,
      expenseDate: {
        gte: start,
        lt: end,
      },
      ...(category && { category }),
    },
    orderBy: [{ expenseDate: "desc" }, { id: "desc" }],
  });
}

function getBudgetStatus(combinedTotal, monthlyBudget) {
  if (combinedTotal > monthlyBudget) return "EXCEEDED";
  if (combinedTotal * 100 >= monthlyBudget * 80) return "WARNING";
  return "OK";
}

export async function setMonthlyBudget(userId, monthlyBudget) {
  const user = await prisma.user.update({
    where: { id: userId },
    data: { monthlyBudget },
    select: { monthlyBudget: true },
  });
  return user.monthlyBudget;
}

export async function getMonthlySummary(userId, { month, year }) {
  const { start, end } = getMonthDateRange(month, year);
  const dateFilter = { gte: start, lt: end };

  const [groupedByCategory, personalAgg, groupShareAgg, userRecord] = await Promise.all([
    prisma.personalExpense.groupBy({
      by: ["category"],
      where: {
        userId,
        expenseDate: dateFilter,
      },
      _sum: { amount: true },
      _count: { id: true },
      orderBy: { _sum: { amount: "desc" } },
    }),
    prisma.personalExpense.aggregate({
      where: {
        userId,
        expenseDate: dateFilter,
      },
      _sum: { amount: true },
    }),
    prisma.expenseParticipant.aggregate({
      where: {
        userId,
        expense: {
          expenseDate: dateFilter,
        },
      },
      _sum: { shareAmount: true },
    }),
    prisma.user.findUnique({
      where: { id: userId },
      select: { monthlyBudget: true },
    }),
  ]);

  const personalTotal = personalAgg._sum.amount || 0;
  const groupShareTotal = groupShareAgg._sum.shareAmount || 0;
  const combinedTotal = personalTotal + groupShareTotal;
  const monthlyBudget = userRecord?.monthlyBudget ?? null;

  return {
    month,
    year,
    personalTotal,
    groupShareTotal,
    combinedTotal,
    monthlyBudget,
    budgetRemaining: monthlyBudget !== null ? monthlyBudget - combinedTotal : null,
    budgetUsedPercent:
      monthlyBudget !== null ? Math.floor((combinedTotal * 100) / monthlyBudget) : null,
    budgetStatus:
      monthlyBudget !== null ? getBudgetStatus(combinedTotal, monthlyBudget) : null,
    byCategory: groupedByCategory.map((item) => ({
      category: item.category,
      total: item._sum.amount || 0,
      count: item._count.id,
    })),
  };
}

export async function updatePersonalExpense(userId, expenseId, updates) {
  const existing = await prisma.personalExpense.findFirst({
    where: { id: expenseId, userId },
    select: { id: true },
  });

  if (!existing) {
    throw new AppError("Personal expense not found", 404);
  }

  return prisma.personalExpense.update({
    where: { id: expenseId },
    data: updates,
  });
}

export async function deletePersonalExpense(userId, expenseId) {
  const existing = await prisma.personalExpense.findFirst({
    where: { id: expenseId, userId },
    select: { id: true },
  });

  if (!existing) {
    throw new AppError("Personal expense not found", 404);
  }

  await prisma.personalExpense.delete({
    where: { id: expenseId },
  });
}
