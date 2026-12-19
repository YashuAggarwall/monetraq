import prisma from "../config/prisma.js";
import AppError from "../utils/appError.js";
import { getUserBalances } from "./balance.service.js";

const userSelect = {
  id: true,
  name: true,
  email: true,
  createdAt: true,
  updatedAt: true,
};

export function getProfile(userId) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: userSelect,
  });
}

export async function deactivateAccount(userId) {
  const { groups } = await getUserBalances(userId);
  const hasUnsettledGroup = groups.some((group) => group.netBalance !== 0);

  if (hasUnsettledGroup) {
    throw new AppError("Settle all group balances before deactivating your account", 400);
  }

  return prisma.user.update({
    where: { id: userId },
    data: { isActive: false },
    select: userSelect,
  });
}
