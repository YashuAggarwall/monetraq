import * as balanceService from "../services/balance.service.js";

export async function getGroupBalances(req, res) {
  const result = await balanceService.getGroupBalances(req.groupId);

  return res.status(200).json(result);
}

export async function getMyBalances(req, res) {
  const result = await balanceService.getUserBalances(req.user.id);

  return res.status(200).json(result);
}
