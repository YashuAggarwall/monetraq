import prisma from "../config/prisma.js";
import AppError from "../utils/appError.js";

const MFAPI_BASE = "https://api.mfapi.in/mf";
const FETCH_TIMEOUT_MS = 8000;

function navAndUnitsToPaise(unitsStr, navStr) {
  const toScaled = (val) => {
    const clean = String(val).trim();
    if (!/^\d+(\.\d+)?$/.test(clean)) return 0n;
    const [whole, frac = ""] = clean.split(".");
    return BigInt(whole) * 10000n + BigInt(frac.padEnd(4, "0").slice(0, 4));
  };

  const unitsScaled = toScaled(unitsStr);
  const navScaled = toScaled(navStr);
  return Number((unitsScaled * navScaled + 500000n) / 1000000n);
}

function calcReturnPercent(profitLoss, investedAmount) {
  if (investedAmount <= 0) return 0;
  return Number(((profitLoss / investedAmount) * 100).toFixed(2));
}

async function fetchJson(url) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`mfapi.in returned ${response.status}`);
  }

  return response.json();
}

export async function searchSchemes(query) {
  try {
    const data = await fetchJson(`${MFAPI_BASE}/search?q=${encodeURIComponent(query)}`);
    if (!Array.isArray(data)) return [];
    return data.slice(0, 15).map((item) => ({
      schemeCode: Number(item.schemeCode),
      schemeName: item.schemeName,
    }));
  } catch {
    throw new AppError("Could not search mutual funds right now. Please try again.", 502);
  }
}

async function fetchLatestNav(schemeCode) {
  const data = await fetchJson(`${MFAPI_BASE}/${schemeCode}/latest`);
  const latest = data?.data?.[0];

  if (!latest || !latest.nav || !data?.meta?.scheme_name) {
    throw new Error("Invalid scheme data from mfapi.in");
  }

  return {
    schemeCode: Number(data.meta.scheme_code || schemeCode),
    schemeName: data.meta.scheme_name,
    fundHouse: data.meta.fund_house || null,
    schemeCategory: data.meta.scheme_category || null,
    nav: latest.nav,
    navDate: latest.date,
  };
}

export async function addHolding(userId, { schemeCode, units, investedAmount }) {
  const existing = await prisma.mutualFundHolding.findUnique({
    where: {
      userId_schemeCode: { userId, schemeCode },
    },
    select: { id: true },
  });

  if (existing) {
    throw new AppError(
      "You already have a holding for this fund. Edit the existing entry instead.",
      409
    );
  }

  let schemeInfo;
  try {
    schemeInfo = await fetchLatestNav(schemeCode);
  } catch {
    throw new AppError("Invalid mutual fund scheme code or NAV service unavailable", 400);
  }

  const holding = await prisma.mutualFundHolding.create({
    data: {
      userId,
      schemeCode: schemeInfo.schemeCode,
      schemeName: schemeInfo.schemeName,
      units,
      investedAmount,
    },
  });

  const unitsStr = holding.units.toString();
  const currentValue = navAndUnitsToPaise(unitsStr, schemeInfo.nav);
  const profitLoss = currentValue - holding.investedAmount;

  return {
    ...holding,
    units: unitsStr,
    latestNav: schemeInfo.nav,
    navDate: schemeInfo.navDate,
    fundHouse: schemeInfo.fundHouse,
    schemeCategory: schemeInfo.schemeCategory,
    currentValue,
    profitLoss,
    returnPercent: calcReturnPercent(profitLoss, holding.investedAmount),
    navUnavailable: false,
  };
}

export async function getPortfolio(userId) {
  const holdings = await prisma.mutualFundHolding.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });

  const navResults = await Promise.allSettled(
    holdings.map((h) => fetchLatestNav(h.schemeCode))
  );

  let totalInvested = 0;
  let totalCurrentValue = 0;
  let navUnavailableCount = 0;

  const enrichedHoldings = holdings.map((holding, idx) => {
    const unitsStr = holding.units.toString();
    totalInvested += holding.investedAmount;

    const result = navResults[idx];
    if (result.status !== "fulfilled") {
      navUnavailableCount += 1;
      return {
        ...holding,
        units: unitsStr,
        latestNav: null,
        navDate: null,
        fundHouse: null,
        schemeCategory: null,
        currentValue: null,
        profitLoss: null,
        returnPercent: null,
        navUnavailable: true,
      };
    }

    const navInfo = result.value;
    const currentValue = navAndUnitsToPaise(unitsStr, navInfo.nav);
    const profitLoss = currentValue - holding.investedAmount;
    totalCurrentValue += currentValue;

    return {
      ...holding,
      units: unitsStr,
      latestNav: navInfo.nav,
      navDate: navInfo.navDate,
      fundHouse: navInfo.fundHouse,
      schemeCategory: navInfo.schemeCategory,
      currentValue,
      profitLoss,
      returnPercent: calcReturnPercent(profitLoss, holding.investedAmount),
      navUnavailable: false,
    };
  });

  const allNavsAvailable = navUnavailableCount === 0;
  const totalProfitLoss = allNavsAvailable ? totalCurrentValue - totalInvested : null;
  const totalReturnPercent =
    allNavsAvailable && totalInvested > 0
      ? calcReturnPercent(totalProfitLoss, totalInvested)
      : allNavsAvailable
      ? 0
      : null;

  return {
    summary: {
      totalInvested,
      totalCurrentValue: allNavsAvailable ? totalCurrentValue : null,
      totalProfitLoss,
      totalReturnPercent,
      navUnavailableCount,
    },
    holdings: enrichedHoldings,
  };
}

export async function updateHolding(userId, holdingId, updates) {
  const existing = await prisma.mutualFundHolding.findFirst({
    where: { id: holdingId, userId },
    select: { id: true },
  });

  if (!existing) {
    throw new AppError("Mutual fund holding not found", 404);
  }

  const updated = await prisma.mutualFundHolding.update({
    where: { id: holdingId },
    data: updates,
  });

  return {
    ...updated,
    units: updated.units.toString(),
  };
}

export async function deleteHolding(userId, holdingId) {
  const existing = await prisma.mutualFundHolding.findFirst({
    where: { id: holdingId, userId },
    select: { id: true },
  });

  if (!existing) {
    throw new AppError("Mutual fund holding not found", 404);
  }

  await prisma.mutualFundHolding.delete({
    where: { id: holdingId },
  });
}
