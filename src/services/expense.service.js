import prisma from "../config/prisma.js";
import AppError from "../utils/appError.js";
import { calculateSplits } from "../utils/splitExpense.js";

const userSelect = {
  id: true,
  name: true,
  email: true,
};

const expenseInclude = {
  paidBy: { select: userSelect },
  participants: {
    select: {
      id: true,
      userId: true,
      shareAmount: true,
      percentage: true,
      user: { select: userSelect },
    },
    orderBy: { userId: "asc" },
  },
};

async function ensureGroupMembers(groupId, userIds) {
  const uniqueIds = [...new Set(userIds)];

  const members = await prisma.groupMember.findMany({
    where: {
      groupId,
      userId: { in: uniqueIds },
    },
    select: { userId: true },
  });

  if (members.length !== uniqueIds.length) {
    throw new AppError("Payer and all participants must be members of this group", 400);
  }
}

export async function createExpense(groupId, data) {
  const { description, amount, paidById, splitType, expenseDate, participantIds, splits } = data;

  const participantShares = calculateSplits({ splitType, amount, participantIds, splits });
  await ensureGroupMembers(groupId, [paidById, ...participantShares.map((p) => p.userId)]);

  return prisma.expense.create({
    data: {
      groupId,
      paidById,
      description,
      amount,
      splitType,
      expenseDate,
      participants: {
        create: participantShares,
      },
    },
    include: expenseInclude,
  });
}

export function getGroupExpenses(groupId) {
  return prisma.expense.findMany({
    where: { groupId },
    orderBy: [{ expenseDate: "desc" }, { id: "desc" }],
    include: expenseInclude,
  });
}

export async function getExpenseById(groupId, expenseId) {
  const expense = await prisma.expense.findFirst({
    where: { id: expenseId, groupId },
    include: expenseInclude,
  });

  if (!expense) {
    throw new AppError("Expense not found", 404);
  }

  return expense;
}

export async function updateExpense(groupId, expenseId, updates) {
  const existingExpense = await prisma.expense.findFirst({
    where: { id: expenseId, groupId },
    include: {
      participants: {
        select: {
          userId: true,
          shareAmount: true,
          percentage: true,
        },
      },
    },
  });

  if (!existingExpense) {
    throw new AppError("Expense not found", 404);
  }

  const finalAmount = updates.amount ?? existingExpense.amount;
  const finalPaidById = updates.paidById ?? existingExpense.paidById;
  const finalSplitType = updates.splitType ?? existingExpense.splitType;

  const splitInputChanged =
    updates.splitType !== undefined ||
    updates.participantIds !== undefined ||
    updates.splits !== undefined;
  const shouldRecalculate = updates.amount !== undefined || splitInputChanged;

  let participantShares = null;

  if (shouldRecalculate) {
    if (finalSplitType === "EXACT" && updates.splits === undefined) {
      throw new AppError(
        "Provide updated splits when changing amount or splitType to EXACT",
        400
      );
    }

    const participantIds =
      updates.participantIds ?? existingExpense.participants.map((p) => p.userId);
    const splits =
      updates.splits ??
      (finalSplitType === "PERCENTAGE" && updates.splitType === undefined
        ? existingExpense.participants.map((p) => ({
          userId: p.userId,
          percentage: p.percentage,
        }))
        : undefined);

    participantShares = calculateSplits({
      splitType: finalSplitType,
      amount: finalAmount,
      participantIds,
      splits,
    });
  }

  if (updates.paidById !== undefined || shouldRecalculate) {
    const memberIds = participantShares
      ? participantShares.map((p) => p.userId)
      : existingExpense.participants.map((p) => p.userId);
    await ensureGroupMembers(groupId, [finalPaidById, ...memberIds]);
  }

  return prisma.$transaction(async (tx) => {
    if (shouldRecalculate) {
      await tx.expenseParticipant.deleteMany({
        where: { expenseId },
      });
    }

    return tx.expense.update({
      where: { id: expenseId },
      data: {
        description: updates.description ?? existingExpense.description,
        amount: finalAmount,
        paidById: finalPaidById,
        splitType: finalSplitType,
        expenseDate: updates.expenseDate ?? existingExpense.expenseDate,
        ...(shouldRecalculate && {
          participants: {
            create: participantShares,
          },
        }),
      },
      include: expenseInclude,
    });
  });
}

export async function deleteExpense(groupId, expenseId) {
  const existingExpense = await prisma.expense.findFirst({
    where: { id: expenseId, groupId },
    select: { id: true },
  });

  if (!existingExpense) {
    throw new AppError("Expense not found", 404);
  }

  await prisma.expense.delete({
    where: { id: expenseId },
  });
}
