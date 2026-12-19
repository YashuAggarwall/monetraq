import AppError from "../utils/appError.js";
import parseId from "../utils/parseId.js";
import * as groupService from "../services/group.service.js";

export async function createGroup(req, res) {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const description =
    typeof req.body?.description === "string" ? req.body.description.trim() || null : null;

  if (!name) {
    throw new AppError("Group name is required", 400);
  }

  const group = await groupService.createGroup(req.user.id, { name, description });

  return res.status(201).json({
    message: "Group created successfully",
    group,
  });
}

export async function getMyGroups(req, res) {
  const groups = await groupService.getUserGroups(req.user.id);

  return res.status(200).json({ groups });
}

export async function getGroupDetails(req, res) {
  const group = await groupService.getGroupById(req.groupId);

  return res.status(200).json({ group });
}

export async function updateGroup(req, res) {
  const data = {};

  if (req.body?.name !== undefined) {
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    if (!name) {
      throw new AppError("Group name cannot be empty", 400);
    }
    data.name = name;
  }

  if (req.body?.description !== undefined) {
    data.description =
      typeof req.body.description === "string" ? req.body.description.trim() || null : null;
  }

  if (Object.keys(data).length === 0) {
    throw new AppError("Provide at least name or description to update", 400);
  }

  const group = await groupService.updateGroup(req.groupId, data);

  return res.status(200).json({
    message: "Group updated successfully",
    group,
  });
}

export async function addMember(req, res) {
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";

  if (!email) {
    throw new AppError("Member email is required", 400);
  }

  const member = await groupService.addMember(req.groupId, email);

  return res.status(201).json({
    message: "Member added successfully",
    member,
  });
}

export async function removeMember(req, res) {
  const userId = parseId(req.params.userId, "user ID");

  await groupService.removeMember(req.groupId, userId);

  return res.status(200).json({
    message: "Member removed successfully",
  });
}
