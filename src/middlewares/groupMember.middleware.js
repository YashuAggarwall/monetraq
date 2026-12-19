import prisma from "../config/prisma.js";
import AppError from "../utils/appError.js";
import parseId from "../utils/parseId.js";

export default async function groupMemberMiddleware(req, res, next) {
  const groupId = parseId(req.params.groupId, "group ID");

  const group = await prisma.group.findUnique({
    where: { id: groupId },
    select: {
      id: true,
      members: {
        where: { userId: req.user.id },
        select: { id: true },
      },
    },
  });

  if (!group) {
    return next(new AppError("Group not found", 404));
  }

  if (group.members.length === 0) {
    return next(new AppError("You are not a member of this group", 403));
  }

  req.groupId = groupId;
  next();
}
