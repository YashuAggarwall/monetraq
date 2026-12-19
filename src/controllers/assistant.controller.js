import AppError from "../utils/appError.js";
import { askAssistant } from "../services/assistant.service.js";

export async function chat(req, res) {
  const message =
    typeof req.body?.message === "string" ? req.body.message.trim() : "";

  if (!message) {
    throw new AppError("Message is required", 400);
  }

  if (message.length > 1000) {
    throw new AppError("Message must be 1000 characters or fewer", 400);
  }

  const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
  const history = rawHistory
    .filter(
      (item) =>
        item &&
        (item.role === "user" || item.role === "assistant") &&
        typeof item.text === "string" &&
        item.text.trim().length > 0
    )
    .slice(-6)
    .map((item) => ({
      role: item.role,
      text: item.text.trim().slice(0, 1500),
    }));

  const result = await askAssistant(req.user, { message, history });

  return res.status(200).json(result);
}
