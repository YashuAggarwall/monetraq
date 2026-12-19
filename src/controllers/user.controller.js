import { clearAuthCookie } from "../utils/jwt.js";
import * as userService from "../services/user.service.js";

export async function getMe(req, res) {
  const user = await userService.getProfile(req.user.id);

  return res.status(200).json({ user });
}

export async function deactivateMe(req, res) {
  await userService.deactivateAccount(req.user.id);
  clearAuthCookie(res);

  return res.status(200).json({
    message: "Account deactivated successfully",
  });
}
