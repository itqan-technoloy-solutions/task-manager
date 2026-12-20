import asyncHandler from "express-async-handler";
import Finance from "../models/financeModel.js";
import Project from "../models/projectModel.js";
import Task from "../models/taskModel.js";
import User from "../models/userModel.js";
import { projectFilter, visibilityFilter, visibleUserIds } from "../utils/access.js";
import { buildQuery } from "./financeController.js";
import { progressFor } from "./userController.js";

const countBy = (items, key) =>
  items.reduce((acc, item) => {
    const k = item[key] || "none";
    acc[k] = (acc[k] || 0) + 1;
    return acc;
  }, {});

const dateRange = ({ dateFrom, dateTo }, field) => {
  if (!dateFrom && !dateTo) return {};
  const range = {};
  if (dateFrom) range.$gte = new Date(dateFrom);
  if (dateTo) {
    const end = new Date(dateTo);
    end.setHours(23, 59, 59, 999);
    range.$lte = end;
  }
  return { [field]: range };
};

const taskSection = async (user, q) => {
  const tasks = await Task.find({
    $and: [{ isTrashed: false, ...dateRange(q, "date") }, visibilityFilter(user)],
  })
    .select("title stage priority approval acceptance team project dueDate")
    .lean();

  // Per user
  const allowed = visibleUserIds(user);
  const userQuery = { accessRole: { $in: ["staff", "manager"] } };
  if (allowed) userQuery._id = { $in: allowed };
  const users = await User.find(userQuery).select("name title accessRole").sort({ name: 1 }).lean();
  const byUser = users
    .map((u) => ({
      _id: u._id,
      name: u.name,
      title: u.title,
      progress: progressFor(tasks.filter((t) => t.team.some((m) => String(m) === String(u._id)))),
    }))
    .filter((u) => u.progress.total > 0);

  // Per project
  const projects = await Project.find(await projectFilter(user)).select("name status").lean();
  const byProject = projects
    .map((p) => ({
      _id: p._id,
      name: p.name,
      status: p.status,
      progress: progressFor(tasks.filter((t) => String(t.project) === String(p._id))),
    }))
    .filter((p) => p.progress.total > 0);

  const now = Date.now();
  const overdue = tasks.filter(
    (t) => t.dueDate && new Date(t.dueDate) < now && t.acceptance?.status !== "accepted"
  ).length;

  return {
    total: tasks.length,
    overall: progressFor(tasks),
    byStage: countBy(tasks, "stage"),
    byPriority: countBy(tasks, "priority"),
    overdue,
    byUser,
    byProject,
  };
};

const financeSection = async (q) => {
  const match = buildQuery({ dateFrom: q.dateFrom, dateTo: q.dateTo });

  const [byType, byMonth, byProject, byCategory] = await Promise.all([
    Finance.aggregate([{ $match: match }, { $group: { _id: "$type", total: { $sum: "$amount" } } }]),
    Finance.aggregate([
      { $match: match },
      {
        $group: {
          _id: { month: { $dateToString: { format: "%Y-%m", date: "$date" } }, type: "$type" },
          total: { $sum: "$amount" },
        },
      },
      { $sort: { "_id.month": 1 } },
    ]),
    Finance.aggregate([
      { $match: match },
      { $group: { _id: { project: "$project", type: "$type" }, total: { $sum: "$amount" } } },
      { $lookup: { from: "projects", localField: "_id.project", foreignField: "_id", as: "p" } },
    ]),
    Finance.aggregate([
      { $match: match },
      { $group: { _id: { category: "$category", type: "$type" }, total: { $sum: "$amount" } } },
    ]),
  ]);

  const income = byType.find((t) => t._id === "income")?.total || 0;
  const expense = byType.find((t) => t._id === "expense")?.total || 0;

  const pivot = (rows, keyOf, nameOf) => {
    const map = new Map();
    for (const r of rows) {
      const key = keyOf(r);
      const entry = map.get(key) || { name: nameOf(r), income: 0, expense: 0 };
      entry[r._id.type] += r.total;
      map.set(key, entry);
    }
    return [...map.values()].map((e) => ({ ...e, net: e.income - e.expense }));
  };

  return {
    income,
    expense,
    net: income - expense,
    byMonth: pivot(byMonth, (r) => r._id.month, (r) => r._id.month),
    byProject: pivot(
      byProject,
      (r) => String(r._id.project),
      (r) => r.p[0]?.name || "No project"
    ).sort((a, b) => b.income + b.expense - (a.income + a.expense)),
    byCategory: pivot(
      byCategory,
      (r) => r._id.category || "",
      (r) => r._id.category || "Uncategorised"
    ).sort((a, b) => b.income + b.expense - (a.income + a.expense)),
  };
};

// GET - report data. Admin: tasks + finance. Manager: own team's tasks.
// Finance: finance only.
const getSummary = asyncHandler(async (req, res) => {
  const role = req.user.accessRole;
  const result = { generatedAt: new Date(), range: req.query };

  if (role === "admin" || role === "manager") {
    result.tasks = await taskSection(req.user, req.query);
  }
  if (role === "admin" || role === "finance") {
    result.finance = await financeSection(req.query);
  }

  res.status(200).json(result);
});

export { getSummary };
