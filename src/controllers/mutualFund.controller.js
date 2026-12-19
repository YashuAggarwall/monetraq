import AppError from "../utils/appError.js";
import parseId from "../utils/parseId.js";
import * as mutualFundService from "../services/mutualFund.service.js";

function parseUnits(value) {
  const str = String(value ?? "").trim();
  if (!/^\d+(\.\d{1,4})?$/.test(str) || Number(str) <= 0) {
    throw new AppError("units must be a positive number (up to 4 decimal places)", 400);
  }
  return str;
}

function parseAmount(value) {
  if (!Number.isInteger(value) || value <= 0) {
    throw new AppError("investedAmount must be a positive integer in paise", 400);
  }
  return value;
}

export async function searchSchemes(req, res) {
  const query = typeof req.query?.q === "string" ? req.query.q.trim() : "";

  if (query.length < 2) {
    throw new AppError("Search query must be at least 2 characters", 400);
  }

  const schemes = await mutualFundService.searchSchemes(query);
  return res.status(200).json({ schemes });
}

export async function getPortfolio(req, res) {
  const portfolio = await mutualFundService.getPortfolio(req.user.id);
  return res.status(200).json(portfolio);
}

export async function addHolding(req, res) {
  const schemeCode = req.body?.schemeCode;
  const units = parseUnits(req.body?.units);
  const investedAmount = parseAmount(req.body?.investedAmount);

  if (!Number.isInteger(schemeCode) || schemeCode <= 0) {
    throw new AppError("schemeCode must be a positive integer", 400);
  }

  const holding = await mutualFundService.addHolding(req.user.id, {
    schemeCode,
    units,
    investedAmount,
  });

  return res.status(201).json({
    message: "Mutual fund holding added successfully",
    holding,
  });
}

export async function updateHolding(req, res) {
  const holdingId = parseId(req.params.holdingId, "holding ID");
  const updates = {};

  if (req.body?.units !== undefined) {
    updates.units = parseUnits(req.body.units);
  }

  if (req.body?.investedAmount !== undefined) {
    updates.investedAmount = parseAmount(req.body.investedAmount);
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError("Provide units or investedAmount to update", 400);
  }

  const holding = await mutualFundService.updateHolding(req.user.id, holdingId, updates);

  return res.status(200).json({
    message: "Holding updated successfully",
    holding,
  });
}

export async function deleteHolding(req, res) {
  const holdingId = parseId(req.params.holdingId, "holding ID");
  await mutualFundService.deleteHolding(req.user.id, holdingId);

  return res.status(200).json({
    message: "Holding deleted successfully",
  });
}
