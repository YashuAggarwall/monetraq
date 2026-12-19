import AppError from "../utils/appError.js";
import * as settlementService from "../services/settlement.service.js";

export async function recordSettlement(req, res) {
  const fromUserId = req.body?.fromUserId;
  const toUserId = req.body?.toUserId;
  const amount = req.body?.amount;
  const idempotencyKey =
    typeof req.body?.idempotencyKey === "string"
      ? req.body.idempotencyKey.trim()
      : "";
  const note =
    typeof req.body?.note === "string" ? req.body.note.trim() || null : null;

  if (!Number.isInteger(fromUserId) || fromUserId <= 0) {
    throw new AppError("fromUserId must be a positive integer", 400);
  }

  if (!Number.isInteger(toUserId) || toUserId <= 0) {
    throw new AppError("toUserId must be a positive integer", 400);
  }

  if (fromUserId === toUserId) {
    throw new AppError("fromUserId and toUserId cannot be the same user", 400);
  }

  if (!Number.isInteger(amount) || amount <= 0) {
    throw new AppError("Amount must be a positive integer in paise", 400);
  }

  if (!idempotencyKey) {
    throw new AppError("idempotencyKey is required", 400);
  }

  if (idempotencyKey.length > 128) {
    throw new AppError("idempotencyKey must be 128 characters or fewer", 400);
  }

  const settlement = await settlementService.recordSettlement(req.groupId, {
    fromUserId,
    toUserId,
    amount,
    idempotencyKey,
    note,
  });

  return res.status(201).json({
    message: "Settlement recorded successfully",
    settlement,
  });
}

export async function getGroupSettlements(req, res) {
  const settlements = await settlementService.getGroupSettlements(req.groupId);

  return res.status(200).json({ settlements });
}

export async function getMySettlements(req, res) {
  const settlements = await settlementService.getUserSettlements(req.user.id);

  return res.status(200).json({ settlements });
}
