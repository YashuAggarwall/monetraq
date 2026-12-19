import AppError from "../utils/appError.js";
import { createToken, setAuthCookie, clearAuthCookie } from "../utils/jwt.js";
import * as authService from "../services/auth.service.js";

export async function register(req, res) {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";

  if (!name || !email || !password) {
    throw new AppError("Name, email, and password are required", 400);
  }

  if (!email.includes("@")) {
    throw new AppError("Please provide a valid email address", 400);
  }

  if (password.length < 6) {
    throw new AppError("Password must be at least 6 characters long", 400);
  }

  const user = await authService.registerUser({ name, email, password });
  const token = createToken(user.id);
  setAuthCookie(res, token);

  return res.status(201).json({
    message: "User registered successfully",
    user,
  });
}

export async function login(req, res) {
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";

  if (!email || !password) {
    throw new AppError("Email and password are required", 400);
  }

  const user = await authService.loginUser({ email, password });
  const token = createToken(user.id);
  setAuthCookie(res, token);

  return res.status(200).json({
    message: "Login successful",
    user,
  });
}

export function logout(req, res) {
  clearAuthCookie(res);

  return res.status(200).json({
    message: "Logout successful",
  });
}
