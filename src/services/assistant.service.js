import AppError from "../utils/appError.js";
import { getMonthlySummary } from "./personalExpense.service.js";
import { getUserBalances } from "./balance.service.js";
import { getPortfolio } from "./mutualFund.service.js";

const FETCH_TIMEOUT_MS = 15000;

function formatPaise(paise) {
  if (paise === null || paise === undefined) return "N/A";
  const sign = paise < 0 ? "-" : "";
  const abs = Math.abs(paise);
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;
  return `${sign}₹${rupees.toLocaleString("en-IN")}.${String(rem).padStart(2, "0")}`;
}

function buildFinancialSnapshot({ userName, monthly, balances, portfolio }) {
  const today = new Date().toISOString().slice(0, 10);

  const categoryLines =
    monthly.byCategory.length > 0
      ? monthly.byCategory
          .map((c) => `  - ${c.category}: ${formatPaise(c.total)} (${c.count} items)`)
          .join("\n")
      : "  - No personal expenses logged this month";

  const budgetText =
    monthly.monthlyBudget !== null
      ? `${formatPaise(monthly.monthlyBudget)} (used ${monthly.budgetUsedPercent}%, remaining ${formatPaise(monthly.budgetRemaining)}, status: ${monthly.budgetStatus})`
      : "Not set";

  const groupLines =
    balances.groups.length > 0
      ? balances.groups
          .map((g) => `  - ${g.groupName}: ${formatPaise(g.netBalance)} (${g.status})`)
          .join("\n")
      : "  - Not part of any groups";

  const holdingLines =
    portfolio.holdings.length > 0
      ? portfolio.holdings
          .map((h) => {
            if (h.navUnavailable) {
              return `  - ${h.schemeName} (#${h.schemeCode}): ${h.units} units, invested ${formatPaise(h.investedAmount)}, live NAV unavailable`;
            }
            return `  - ${h.schemeName} (#${h.schemeCode}): ${h.units} units, invested ${formatPaise(h.investedAmount)}, latest NAV ₹${h.latestNav} (as of ${h.navDate}), current value ${formatPaise(h.currentValue)}, P&L ${formatPaise(h.profitLoss)} (${h.returnPercent}%)`;
          })
          .join("\n")
      : "  - No mutual fund holdings added";

  return [
    `Today's date: ${today}`,
    `User name: ${userName}`,
    "",
    `MONTHLY SPENDING (${monthly.month}/${monthly.year}):`,
    `- Personal expenses total: ${formatPaise(monthly.personalTotal)}`,
    `- User's share of group expenses: ${formatPaise(monthly.groupShareTotal)}`,
    `- Combined monthly spend: ${formatPaise(monthly.combinedTotal)}`,
    `- Monthly budget: ${budgetText}`,
    `- Personal spending by category:`,
    categoryLines,
    "",
    `GROUP BALANCES:`,
    `- Total to receive: ${formatPaise(balances.totalToReceive)}`,
    `- Total owed: ${formatPaise(balances.totalOwed)}`,
    `- Overall net balance: ${formatPaise(balances.netBalance)} (${balances.status})`,
    `- Per group:`,
    groupLines,
    "",
    `MUTUAL FUND PORTFOLIO:`,
    `- Total invested: ${formatPaise(portfolio.summary.totalInvested)}`,
    `- Total current value: ${formatPaise(portfolio.summary.totalCurrentValue)}`,
    `- Total P&L: ${formatPaise(portfolio.summary.totalProfitLoss)} (${portfolio.summary.totalReturnPercent ?? "N/A"}%)`,
    `- Holdings:`,
    holdingLines,
  ].join("\n");
}

function buildSystemInstruction(snapshot) {
  return `You are Monetraq AI, a helpful and concise personal finance insights assistant.
Answer the user's question strictly using the financial snapshot below.

Rules:
- Use exact INR (₹) numbers from the snapshot. Never invent figures or transactions.
- Be clear, friendly, and concise (short paragraphs or bullet points).
- If a mutual fund NAV date looks old compared to today's date, point it out clearly (it may be a merged/closed scheme).
- Do NOT give regulated buy/sell/hold investment advice or predict stock/fund returns. Remind the user briefly when relevant that you provide data insights, not financial advice.
- If the data needed to answer is missing, say so plainly.

USER FINANCIAL SNAPSHOT:
${snapshot}`;
}

export async function askAssistant(user, { message, history = [] }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new AppError(
      "AI insights are not configured yet. Add GEMINI_API_KEY to your backend .env file.",
      503
    );
  }

  const now = new Date();
  const month = now.getUTCMonth() + 1;
  const year = now.getUTCFullYear();

  const [monthly, balances, portfolio] = await Promise.all([
    getMonthlySummary(user.id, { month, year }),
    getUserBalances(user.id),
    getPortfolio(user.id),
  ]);

  const snapshot = buildFinancialSnapshot({
    userName: user.name,
    monthly,
    balances,
    portfolio,
  });

  const recentHistory = history.slice(-6).map((turn) => ({
    role: turn.role === "assistant" ? "model" : "user",
    parts: [{ text: turn.text }],
  }));

  const contents = [
    ...recentHistory,
    { role: "user", parts: [{ text: message }] },
  ];

  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: buildSystemInstruction(snapshot) }],
        },
        contents,
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 600,
        },
      }),
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
  } catch {
    throw new AppError("Could not reach the AI service right now. Please try again.", 502);
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const apiMessage = data?.error?.message || `AI service returned ${response.status}`;
    throw new AppError(`AI service error: ${apiMessage}`, 502);
  }

  const reply = data?.candidates?.[0]?.content?.parts
    ?.map((part) => part.text || "")
    .join("")
    .trim();

  if (!reply) {
    throw new AppError("AI service returned an empty response. Please try again.", 502);
  }

  return { reply };
}
