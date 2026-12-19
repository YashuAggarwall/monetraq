import prisma from "../config/prisma.js";
import AppError from "../utils/appError.js";
import { COOKIE_NAME, verifyToken } from "../utils/jwt.js";

export default async function authMiddleware(req, res, next) {
  const token = req.cookies?.[COOKIE_NAME];

  if (!token) {
    return next(new AppError("Authentication required", 401));
  }

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    return next(new AppError("Invalid or expired token", 401));
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: {
      id: true,
      name: true,
      email: true,
      isActive: true,
    },
  });

  if (!user || !user.isActive) {
    return next(new AppError("User account not found or deactivated", 401));
  }

  req.user = user;
  next();
}
