import prisma from "../config/prisma.js";
import simplifyDebts from "../utils/debtSimplifier.js";

const userSelect = {
  id: true,
  name: true,
  email: true,
};

function getBalanceStatus(netBalance) {
  if (netBalance > 0) return "RECEIVE";
  if (netBalance < 0) return "OWE";
  return "SETTLED";
}

function addAmount(balanceMap, user, delta) {
  if (!balanceMap.has(user.id)) {
    balanceMap.set(user.id, { user, netBalance: 0 });
  }
  balanceMap.get(user.id).netBalance += delta;
}

export async function getGroupBalances(groupId, db = prisma) {
  const members = await db.groupMember.findMany({
    where: { groupId },
    select: {
      user: { select: userSelect },
    },
  });

  const expenses = await db.expense.findMany({
    where: { groupId },
    select: {
      amount: true,
      paidBy: { select: userSelect },
      participants: {
        select: {
          shareAmount: true,
          user: { select: userSelect },
        },
      },
    },
  });

  const settlements = await db.settlement.findMany({
    where: { groupId },
    select: {
      amount: true,
      fromUser: { select: userSelect },
      toUser: { select: userSelect },
    },
  });

  const balanceMap = new Map();

  for (const member of members) {
    addAmount(balanceMap, member.user, 0);
  }

  for (const expense of expenses) {
    addAmount(balanceMap, expense.paidBy, expense.amount);
    for (const participant of expense.participants) {
      addAmount(balanceMap, participant.user, -participant.shareAmount);
    }
  }

  for (const settlement of settlements) {
    addAmount(balanceMap, settlement.fromUser, settlement.amount);
    addAmount(balanceMap, settlement.toUser, -settlement.amount);
  }

  const balances = Array.from(balanceMap.values())
    .sort((a, b) => a.user.id - b.user.id)
    .map((entry) => ({
      ...entry,
      status: getBalanceStatus(entry.netBalance),
    }));
  const simplifiedDebts = simplifyDebts(balances);

  return {
    groupId,
    balances,
    simplifiedDebts,
  };
}

export async function getUserNetBalanceInGroup(groupId, userId, db = prisma) {
  const paid = await db.expense.aggregate({
    where: { groupId, paidById: userId },
    _sum: { amount: true },
  });

  const owed = await db.expenseParticipant.aggregate({
    where: { userId, expense: { groupId } },
    _sum: { shareAmount: true },
  });

  const sent = await db.settlement.aggregate({
    where: { groupId, fromUserId: userId },
    _sum: { amount: true },
  });

  const received = await db.settlement.aggregate({
    where: { groupId, toUserId: userId },
    _sum: { amount: true },
  });

  const totalPaid = paid._sum.amount || 0;
  const totalOwed = owed._sum.shareAmount || 0;
  const settlementsSent = sent._sum.amount || 0;
  const settlementsReceived = received._sum.amount || 0;

  return totalPaid - totalOwed + settlementsSent - settlementsReceived;
}

export async function getUserBalances(userId) {
  const memberships = await prisma.groupMember.findMany({
    where: { userId },
    select: {
      group: {
        select: {
          id: true,
          name: true,
        },
      },
    },
    orderBy: { joinedAt: "desc" },
  });

  let totalToReceive = 0;
  let totalOwed = 0;
  const groups = [];

  for (const { group } of memberships) {
    const netBalance = await getUserNetBalanceInGroup(group.id, userId);

    if (netBalance > 0) {
      totalToReceive += netBalance;
    } else if (netBalance < 0) {
      totalOwed += -netBalance;
    }

    groups.push({
      groupId: group.id,
      groupName: group.name,
      netBalance,
      status: getBalanceStatus(netBalance),
    });
  }

  const overallNetBalance = totalToReceive - totalOwed;

  return {
    totalToReceive,
    totalOwed,
    netBalance: overallNetBalance,
    status: getBalanceStatus(overallNetBalance),
    groups,
  };
}
