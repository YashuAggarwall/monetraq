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

const SHORT_MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export async function getMonthlyAnalytics(userId, monthsCount = 6) {
  const now = new Date();
  const currentYear = now.getUTCFullYear();
  const currentMonth = now.getUTCMonth(); // 0-indexed

  const windowStart = new Date(Date.UTC(currentYear, currentMonth - (monthsCount - 1), 1));
  const windowEnd = new Date(Date.UTC(currentYear, currentMonth + 1, 1));
  const dateFilter = { gte: windowStart, lt: windowEnd };

  const [personalExpenses, groupShares, userRecord] = await Promise.all([
    prisma.personalExpense.findMany({
      where: {
        userId,
        expenseDate: dateFilter,
      },
      select: {
        amount: true,
        category: true,
        expenseDate: true,
      },
    }),
    prisma.expenseParticipant.findMany({
      where: {
        userId,
        expense: {
          expenseDate: dateFilter,
        },
      },
      select: {
        shareAmount: true,
        expense: {
          select: {
            expenseDate: true,
          },
        },
      },
    }),
    prisma.user.findUnique({
      where: { id: userId },
      select: { monthlyBudget: true },
    }),
  ]);

  const monthBuckets = [];
  const bucketMap = new Map();

  for (let offset = monthsCount - 1; offset >= 0; offset -= 1) {
    const d = new Date(Date.UTC(currentYear, currentMonth - offset, 1));
    const year = d.getUTCFullYear();
    const month = d.getUTCMonth() + 1;
    const key = `${year}-${String(month).padStart(2, "0")}`;
    const bucket = {
      key,
      month,
      year,
      label: `${SHORT_MONTHS[month - 1]} ${year}`,
      personalTotal: 0,
      groupShareTotal: 0,
      combinedTotal: 0,
      byCategory: {},
    };
    monthBuckets.push(bucket);
    bucketMap.set(key, bucket);
  }

  const categoryTotals = new Map();

  for (const item of personalExpenses) {
    const d = item.expenseDate;
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    const bucket = bucketMap.get(key);
    if (!bucket) continue;

    bucket.personalTotal += item.amount;
    bucket.combinedTotal += item.amount;
    bucket.byCategory[item.category] = (bucket.byCategory[item.category] || 0) + item.amount;
    categoryTotals.set(item.category, (categoryTotals.get(item.category) || 0) + item.amount);
  }

  for (const share of groupShares) {
    const d = share.expense.expenseDate;
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    const bucket = bucketMap.get(key);
    if (!bucket) continue;

    bucket.groupShareTotal += share.shareAmount;
    bucket.combinedTotal += share.shareAmount;
  }

  let totalWindowSpend = 0;
  let highestMonth = null;

  for (const bucket of monthBuckets) {
    totalWindowSpend += bucket.combinedTotal;
    if (!highestMonth || bucket.combinedTotal > highestMonth.combinedTotal) {
      highestMonth = {
        key: bucket.key,
        label: bucket.label,
        combinedTotal: bucket.combinedTotal,
      };
    }
  }

  let topCategory = null;
  for (const [category, total] of categoryTotals.entries()) {
    if (!topCategory || total > topCategory.total) {
      topCategory = { category, total };
    }
  }

  return {
    monthsCount,
    monthlyBudget: userRecord?.monthlyBudget ?? null,
    totalWindowSpend,
    averageMonthlySpend: Math.round(totalWindowSpend / monthsCount),
    highestMonth: highestMonth && highestMonth.combinedTotal > 0 ? highestMonth : null,
    topCategory,
    months: monthBuckets,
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
