export async function apiRequest(path, options = {}) {
  const config = {
    credentials: "include",
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
    ...options,
  };

  if (config.body && typeof config.body !== "string") {
    config.body = JSON.stringify(config.body);
  }

  const response = await fetch(path, config);
  let data = null;

  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const error = new Error(data?.message || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }

  return data;
}

export function formatPaise(paise) {
  const safe = Number.isInteger(paise) ? paise : 0;
  const sign = safe < 0 ? "-" : "";
  const abs = Math.abs(safe);
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;
  return `${sign}₹${rupees.toLocaleString("en-IN")}.${String(rem).padStart(2, "0")}`;
}

export function paiseToInput(paise) {
  if (!Number.isInteger(paise)) return "";
  const rupees = Math.floor(paise / 100);
  const rem = paise % 100;
  return `${rupees}.${String(rem).padStart(2, "0")}`;
}

export function rupeesToPaise(value) {
  const str = String(value ?? "").trim();
  if (!/^\d+(\.\d{1,2})?$/.test(str)) {
    return null;
  }
  const [rupees, decimals = ""] = str.split(".");
  const paise = Number(rupees) * 100 + Number(decimals.padEnd(2, "0"));
  return paise > 0 ? paise : null;
}

export function percentToBasisPoints(value) {
  const str = String(value ?? "").trim();
  if (!/^\d+(\.\d{1,2})?$/.test(str)) {
    return null;
  }
  const [whole, decimals = ""] = str.split(".");
  const bps = Number(whole) * 100 + Number(decimals.padEnd(2, "0"));
  return bps > 0 ? bps : null;
}

export function formatDate(dateString) {
  if (!dateString) return "";
  return new Date(dateString).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function toDateInputValue(dateString) {
  if (!dateString) return new Date().toISOString().slice(0, 10);
  return new Date(dateString).toISOString().slice(0, 10);
}

export const CATEGORIES = [
  "FOOD",
  "RENT",
  "TRAVEL",
  "BILLS",
  "SHOPPING",
  "HEALTH",
  "ENTERTAINMENT",
  "OTHER",
];

export const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
