import prisma from "../config/prisma.js";
import AppError from "../utils/appError.js";
import { getUserNetBalanceInGroup } from "./balance.service.js";

const memberSelect = {
  id: true,
  joinedAt: true,
  user: {
    select: {
      id: true,
      name: true,
      email: true,
      isActive: true,
    },
  },
};

export function createGroup(userId, { name, description }) {
  return prisma.group.create({
    data: {
      name,
      description,
      createdById: userId,
      members: {
        create: { userId },
      },
    },
    include: {
      members: {
        select: memberSelect,
        orderBy: { joinedAt: "asc" },
      },
    },
  });
}

export function getUserGroups(userId) {
  return prisma.group.findMany({
    where: {
      members: {
        some: { userId },
      },
    },
    orderBy: { createdAt: "desc" },
    include: {
      _count: {
        select: { members: true },
      },
    },
  });
}

export function getGroupById(groupId) {
  return prisma.group.findUnique({
    where: { id: groupId },
    include: {
      members: {
        select: memberSelect,
        orderBy: { joinedAt: "asc" },
      },
    },
  });
}

export function updateGroup(groupId, data) {
  return prisma.group.update({
    where: { id: groupId },
    data,
  });
}

export async function addMember(groupId, email) {
  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      isActive: true,
    },
  });

  if (!user || !user.isActive) {
    throw new AppError("User not found", 404);
  }

  const existingMember = await prisma.groupMember.findUnique({
    where: {
      groupId_userId: { groupId, userId: user.id },
    },
  });

  if (existingMember) {
    throw new AppError("User is already a member of this group", 409);
  }

  return prisma.groupMember.create({
    data: {
      groupId,
      userId: user.id,
    },
    select: memberSelect,
  });
}

export async function removeMember(groupId, userId) {
  const existingMember = await prisma.groupMember.findUnique({
    where: {
      groupId_userId: { groupId, userId },
    },
  });

  if (!existingMember) {
    throw new AppError("Member not found in this group", 404);
  }

  const netBalance = await getUserNetBalanceInGroup(groupId, userId);

  if (netBalance !== 0) {
    throw new AppError("Cannot remove member with unsettled balance in this group", 400);
  }

  await prisma.groupMember.delete({
    where: {
      groupId_userId: { groupId, userId },
    },
  });
}
