import asyncHandler from "express-async-handler";
import Client from "../models/clientModel.js";
import Finance from "../models/financeModel.js";
import Project, { PROJECT_STATUSES } from "../models/projectModel.js";
import Task from "../models/taskModel.js";
import Team from "../models/teamModel.js";
import User from "../models/userModel.js";
import {
  isValidId,
  projectFilter,
  visibilityFilter,
  visibleUserIds,
} from "../utils/access.js";
import { progressFor } from "./userController.js";

const fail = (res, code, message) => res.status(code).json({ status: false, message });

const canSeeFinance = (user) => ["admin", "finance"].includes(user.accessRole);
// Admins and managers manage every project (managers without the money).
const canManage = (user) => ["admin", "manager"].includes(user.accessRole);
// Managers see every project, like admins.
const listFilter = async (user) => (canManage(user) ? {} : projectFilter(user));

// Tasks counted in a project's progress. Admin, manager and finance see the
// whole project; staff see the part they have access to.
const taskScope = (user) =>
  user.accessRole === "staff" ? visibilityFilter(user) : {};

const financeTotals = async (projectIds) => {
  const rows = await Finance.aggregate([
    { $match: { project: { $in: projectIds } } },
    { $group: { _id: { project: "$project", type: "$type" }, total: { $sum: "$amount" } } },
  ]);
  const get = (id, type) =>
    rows.find((r) => String(r._id.project) === String(id) && r._id.type === type)?.total || 0;
  return (id) => {
    const income = get(id, "income");
    const expense = get(id, "expense");
    return { income, expense, net: income - expense };
  };
};

const validate = async (body) => {
  const { name, status, budget, client, team } = body;
  if (name !== undefined && !String(name).trim()) return "Project name is required.";
  if (status && !PROJECT_STATUSES.includes(status)) return "Invalid status.";
  if (budget !== undefined && (isNaN(Number(budget)) || Number(budget) < 0))
    return "Budget must be a positive number.";
  if (client && !(isValidId(client) && (await Client.exists({ _id: client }))))
    return "Client not found.";
  if (team && !(isValidId(team) && (await Team.exists({ _id: team }))))
    return "Team not found.";
  return null;
};

const FIELDS = ["name", "description", "status", "budget", "client", "team", "startDate", "endDate"];
// Fields this user may write. Managers never touch the budget.
const writable = (user, body) => {
  const fields = pick(body);
  if (!canSeeFinance(user)) delete fields.budget;
  return fields;
};
const pick = (body) =>
  Object.fromEntries(
    FIELDS.filter((f) => body[f] !== undefined).map((f) => [
      f,
      ["client", "team", "startDate", "endDate"].includes(f) && !body[f] ? null : body[f],
    ])
  );

// GET - projects visible to the user, each with progress (and money for
// admin/finance).
const getProjects = asyncHandler(async (req, res) => {
  const { search, status } = req.query;
  const and = [await listFilter(req.user)];
  if (status) and.push({ status });
  if (search) and.push({ name: { $regex: search, $options: "i" } });

  const projects = await Project.find({ $and: and })
    .populate("client", "name")
    .populate("team", "name")
    .sort({ createdAt: -1 })
    .lean();

  const ids = projects.map((p) => p._id);
  const tasks = await Task.find({
    $and: [{ isTrashed: false, project: { $in: ids } }, taskScope(req.user)],
  })
    .select("project stage approval acceptance")
    .lean();
  const money = canSeeFinance(req.user) ? await financeTotals(ids) : null;

  const result = projects.map((p) => ({
    ...p,
    progress: progressFor(tasks.filter((t) => String(t.project) === String(p._id))),
    ...(money ? { finance: money(p._id) } : { budget: undefined }),
  }));

  res.status(200).json(result);
});

// GET - one project with per-user progress and its tasks.
const getProject = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidId(id)) return fail(res, 404, "Project not found.");

  const project = await Project.findOne({
    $and: [{ _id: id }, await listFilter(req.user)],
  })
    .populate("client", "name email phone")
    .populate("team", "name")
    .lean();
  if (!project) return fail(res, 404, "Project not found.");

  const tasks = await Task.find({
    $and: [{ isTrashed: false, project: id }, taskScope(req.user)],
  })
    .populate("team", "name title accessRole")
    .select("title stage priority approval acceptance team dueDate date")
    .sort({ _id: -1 })
    .lean();

  // Managers see the whole project but can only open their team's tasks.
  const openable =
    req.user.accessRole === "manager"
      ? new Set(
          (await Task.distinct("_id", {
            $and: [{ project: id }, visibilityFilter(req.user)],
          })).map(String)
        )
      : null;
  tasks.forEach((t) => {
    t.canOpen = !openable || openable.has(String(t._id));
  });

  // Per-user progress, limited to the users this viewer may see.
  const allowed = canManage(req.user) ? null : visibleUserIds(req.user);
  const userIds = new Set();
  tasks.forEach((t) => t.team.forEach((m) => userIds.add(String(m._id))));
  const members = await User.find({
    _id: { $in: [...userIds].filter((u) => !allowed || allowed.includes(u)) },
  })
    .select("name title accessRole")
    .sort({ name: 1 })
    .lean();

  const users = members.map((u) => ({
    ...u,
    progress: progressFor(
      tasks.filter((t) => t.team.some((m) => String(m._id) === String(u._id)))
    ),
  }));

  const money = canSeeFinance(req.user) ? (await financeTotals([project._id]))(project._id) : null;

  res.status(200).json({
    ...project,
    ...(money ? { finance: money } : { budget: undefined }),
    progress: progressFor(tasks),
    // Finance sees the project's overall progress, not task or people details.
    users: req.user.accessRole === "finance" ? [] : users,
    tasks: req.user.accessRole === "finance" ? [] : tasks,
  });
});

const createProject = asyncHandler(async (req, res) => {
  if (!req.body.name?.trim()) return fail(res, 400, "Project name is required.");
  const error = await validate(req.body);
  if (error) return fail(res, 400, error);

  const project = await Project.create({ ...writable(req.user, req.body), createdBy: req.user.userId });
  res.status(201).json({ status: true, message: "Project created.", project });
});

const updateProject = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const project = isValidId(id) ? await Project.findById(id) : null;
  if (!project) return fail(res, 404, "Project not found.");

  const error = await validate(req.body);
  if (error) return fail(res, 400, error);

  Object.assign(project, writable(req.user, req.body));
  await project.save();
  res.status(200).json({ status: true, message: "Project updated.", project });
});

// DELETE - tasks and finance records are kept but unlinked.
const deleteProject = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidId(id)) return fail(res, 400, "Invalid project.");
  await Project.findByIdAndDelete(id);
  await Task.updateMany({ project: id }, { $set: { project: null } });
  await Finance.updateMany({ project: id }, { $set: { project: null } });
  res.status(200).json({ status: true, message: "Project deleted." });
});

export { createProject, deleteProject, getProject, getProjects, updateProject };
