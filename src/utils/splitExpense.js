import AppError from "./appError.js";

const VALID_SPLIT_TYPES = ["EQUAL", "EXACT", "PERCENTAGE"];
const FULL_PERCENTAGE_BPS = 10000; // 100.00% = 10000 basis points

function validateUniqueUserIds(userIds) {
  const seen = new Set();

  for (const id of userIds) {
    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError("All participant user IDs must be positive integers", 400);
    }
    if (seen.has(id)) {
      throw new AppError("Duplicate participant IDs are not allowed", 400);
    }
    seen.add(id);
  }
}

function calculateEqualSplit(amount, participantIds) {
  if (!Array.isArray(participantIds) || participantIds.length === 0) {
    throw new AppError("At least one participant is required for EQUAL split", 400);
  }

  validateUniqueUserIds(participantIds);

  const count = participantIds.length;
  const baseShare = Math.floor(amount / count);
  const remainder = amount % count;

  return participantIds.map((userId, index) => ({
    userId,
    shareAmount: baseShare + (index < remainder ? 1 : 0),
    percentage: null,
  }));
}

function calculateExactSplit(amount, splits) {
  if (!Array.isArray(splits) || splits.length === 0) {
    throw new AppError("splits must be a non-empty array for EXACT split", 400);
  }

  validateUniqueUserIds(splits.map((s) => s?.userId));

  let total = 0;
  const result = splits.map((s) => {
    if (!Number.isInteger(s.shareAmount) || s.shareAmount <= 0) {
      throw new AppError("Each shareAmount must be a positive integer in paise", 400);
    }
    total += s.shareAmount;
    return {
      userId: s.userId,
      shareAmount: s.shareAmount,
      percentage: null,
    };
  });

  if (total !== amount) {
    throw new AppError(
      `Exact split total (${total}) must match expense amount (${amount})`,
      400
    );
  }

  return result;
}

function calculatePercentageSplit(amount, splits) {
  if (!Array.isArray(splits) || splits.length === 0) {
    throw new AppError("splits must be a non-empty array for PERCENTAGE split", 400);
  }

  validateUniqueUserIds(splits.map((s) => s?.userId));

  let totalPercentage = 0;
  for (const s of splits) {
    if (!Number.isInteger(s.percentage) || s.percentage <= 0) {
      throw new AppError(
        "Each percentage must be a positive integer in basis points (10000 = 100.00%)",
        400
      );
    }
    totalPercentage += s.percentage;
  }

  if (totalPercentage !== FULL_PERCENTAGE_BPS) {
    throw new AppError(
      `Percentages must total ${FULL_PERCENTAGE_BPS} basis points (100.00%)`,
      400
    );
  }

  let totalAssigned = 0;
  const result = splits.map((s) => {
    const shareAmount = Math.floor((amount * s.percentage) / FULL_PERCENTAGE_BPS);
    totalAssigned += shareAmount;
    return {
      userId: s.userId,
      shareAmount,
      percentage: s.percentage,
    };
  });

  const remainder = amount - totalAssigned;
  for (let i = 0; i < remainder; i++) {
    result[i].shareAmount += 1;
  }

  return result;
}

export function calculateSplits({ splitType, amount, participantIds, splits }) {
  if (!VALID_SPLIT_TYPES.includes(splitType)) {
    throw new AppError("splitType must be EQUAL, EXACT, or PERCENTAGE", 400);
  }

  if (splitType === "EQUAL") {
    return calculateEqualSplit(amount, participantIds);
  }

  if (splitType === "EXACT") {
    return calculateExactSplit(amount, splits);
  }

  return calculatePercentageSplit(amount, splits);
}

export { VALID_SPLIT_TYPES };
