import prisma from "../config/prisma.js";
import AppError from "../utils/appError.js";
import { getUserNetBalanceInGroup } from "./balance.service.js";

const userSelect = {
  id: true,
  name: true,
  email: true,
};

const settlementInclude = {
  fromUser: { select: userSelect },
  toUser: { select: userSelect },
};

export async function recordSettlement(groupId, data) {
  const { fromUserId, toUserId, amount, idempotencyKey, note } = data;

  try {
    return await prisma.$transaction(async (tx) => {
      // Lock the group row so concurrent settlements in this group run sequentially
      await tx.$queryRaw`SELECT id FROM groups WHERE id = ${groupId} FOR UPDATE`;

      const duplicate = await tx.settlement.findUnique({
        where: { idempotencyKey },
        select: { id: true },
      });

      if (duplicate) {
        throw new AppError("Duplicate settlement request", 409);
      }

      const members = await tx.groupMember.findMany({
        where: {
          groupId,
          userId: { in: [fromUserId, toUserId] },
        },
        select: { userId: true },
      });

      if (members.length !== 2) {
        throw new AppError("Both users must be members of this group", 400);
      }

      const fromBalance = await getUserNetBalanceInGroup(groupId, fromUserId, tx);
      if (fromBalance >= 0) {
        throw new AppError("Payer does not owe money in this group", 400);
      }
      if (amount > -fromBalance) {
        throw new AppError(
          `Settlement amount (${amount}) exceeds what payer owes (${-fromBalance})`,
          400
        );
      }

      const toBalance = await getUserNetBalanceInGroup(groupId, toUserId, tx);
      if (toBalance <= 0) {
        throw new AppError("Receiver is not owed money in this group", 400);
      }
      if (amount > toBalance) {
        throw new AppError(
          `Settlement amount (${amount}) exceeds what receiver is owed (${toBalance})`,
          400
        );
      }

      return tx.settlement.create({
        data: {
          groupId,
          fromUserId,
          toUserId,
          amount,
          idempotencyKey,
          note,
        },
        include: settlementInclude,
      });
    });
  } catch (err) {
    if (err.code === "P2002") {
      throw new AppError("Duplicate settlement request", 409);
    }
    throw err;
  }
}

export function getGroupSettlements(groupId) {
  return prisma.settlement.findMany({
    where: { groupId },
    orderBy: [{ settledAt: "desc" }, { id: "desc" }],
    include: settlementInclude,
  });
}

export function getUserSettlements(userId) {
  return prisma.settlement.findMany({
    where: {
      OR: [{ fromUserId: userId }, { toUserId: userId }],
    },
    orderBy: [{ settledAt: "desc" }, { id: "desc" }],
    include: {
      ...settlementInclude,
      group: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });
}
