import asyncHandler from "express-async-handler";
import mongoose from "mongoose";
import Team from "../models/teamModel.js";
import User from "../models/userModel.js";

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const badRequest = (res, message) =>
  res.status(400).json({ status: false, message });

// Checks the proposed manager and member list. Returns an error message or null.
const validateTeamInput = async ({ manager, members = [] }, teamId = null) => {
  if (manager) {
    if (!isValidId(manager)) return "Invalid manager.";
    const m = await User.findById(manager).select("accessRole");
    if (!m) return "Manager not found.";
    if (m.accessRole !== "manager") {
      return "The team manager must have the Manager role.";
    }
    const other = await Team.findOne({
      manager,
      ...(teamId ? { _id: { $ne: teamId } } : {}),
    }).select("name");
    if (other) return `That manager already manages "${other.name}".`;
  }
  if (!Array.isArray(members) || !members.every(isValidId)) {
    return "Invalid member list.";
  }
  return null;
};

const withMembers = async (teams) => {
  const ids = teams.map((t) => t._id);
  const members = await User.find({ team: { $in: ids } })
    .select("name title accessRole email isActive team")
    .sort({ name: 1 })
    .lean();
  return teams.map((t) => ({
    ...t,
    members: members.filter((m) => String(m.team) === String(t._id)),
  }));
};

// Members sent by the client replace the team's current members.
const setMembers = async (teamId, members) => {
  await User.updateMany(
    { team: teamId, _id: { $nin: members } },
    { $set: { team: null } }
  );
  if (members.length) {
    await User.updateMany({ _id: { $in: members } }, { $set: { team: teamId } });
  }
};

// GET - admin: all teams; manager: own team; others: their own team.
const getTeams = asyncHandler(async (req, res) => {
  const { accessRole, userId, team } = req.user;
  let query = {};
  if (accessRole === "manager") query = { manager: userId };
  else if (accessRole !== "admin") query = { _id: team };

  const teams = await Team.find(query)
    .populate("manager", "name title email")
    .sort({ name: 1 })
    .lean();

  res.status(200).json(await withMembers(teams));
});

// POST - create team (admin)
const createTeam = asyncHandler(async (req, res) => {
  const { name, description, manager, members = [] } = req.body;
  if (!name?.trim()) return badRequest(res, "Team name is required.");

  const error = await validateTeamInput({ manager, members });
  if (error) return badRequest(res, error);

  const team = await Team.create({
    name: name.trim(),
    description: description || "",
    manager: manager || null,
  });
  await setMembers(team._id, members);

  res
    .status(201)
    .json({ status: true, message: "Team created successfully.", team });
});

// PUT - update team (admin)
const updateTeam = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const team = isValidId(id) ? await Team.findById(id) : null;
  if (!team) {
    return res.status(404).json({ status: false, message: "Team not found." });
  }

  const { name, description, manager, members } = req.body;
  const error = await validateTeamInput(
    { manager, members: members ?? [] },
    team._id
  );
  if (error) return badRequest(res, error);

  if (name !== undefined) {
    if (!name.trim()) return badRequest(res, "Team name is required.");
    team.name = name.trim();
  }
  if (description !== undefined) team.description = description;
  if (manager !== undefined) team.manager = manager || null;
  await team.save();

  if (Array.isArray(members)) await setMembers(team._id, members);

  res
    .status(200)
    .json({ status: true, message: "Team updated successfully.", team });
});

// DELETE - delete team (admin). Members become unassigned.
const deleteTeam = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidId(id)) return badRequest(res, "Invalid team.");

  await Team.findByIdAndDelete(id);
  await User.updateMany({ team: id }, { $set: { team: null } });

  res.status(200).json({ status: true, message: "Team deleted successfully." });
});

export { createTeam, deleteTeam, getTeams, updateTeam };
