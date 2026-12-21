import asyncHandler from "express-async-handler";
import mongoose from "mongoose";
import Notice from "../models/notis.js";
import Project from "../models/projectModel.js";
import Task, { PRIORITIES, STAGES } from "../models/taskModel.js";
import User from "../models/userModel.js";
import { visibilityFilter } from "../utils/access.js";
import { layout, mailEnabled, sendMail } from "../utils/mail.js";
import { progressFor } from "./userController.js";

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);
const ids = (list) => (list || []).map((x) => String(x?._id ?? x));

const fail = (res, code, message) =>
  res.status(code).json({ status: false, message });

const TEAM_FIELDS = "name title role email accessRole";

const canSee = (user, task) => {
  const team = ids(task.team);
  switch (user.accessRole) {
    case "admin":
      return true;
    case "manager":
      return (
        String(task.createdBy?._id ?? task.createdBy) === user.userId ||
        team.includes(user.userId) ||
        team.some((m) => user.managedMemberIds.includes(m))
      );
    case "staff":
      return team.includes(user.userId);
    default:
      return false;
  }
};

// Admin, or a manager whose team covers every assignee.
const managesAssignees = (user, team) =>
  user.isAdmin ||
  (user.accessRole === "manager" &&
    ids(team).every(
      (m) => user.managedMemberIds.includes(m) || m === user.userId
    ));

// Who can move a task between todo / in progress / completed.
const canWork = (user, task) =>
  user.isAdmin ||
  (user.accessRole === "manager" && canSee(user, task)) ||
  (user.accessRole === "staff" && ids(task.team).includes(user.userId));

const adminIds = async () =>
  (await User.find({ accessRole: "admin", isActive: true }).select("_id")).map(
    (u) => u._id
  );

// In-app notification, plus an email when SMTP is configured. The email is
// sent in the background so a slow mail server never delays the request.
const notify = async (team, text, task, notiType = "alert") => {
  const recipients = [...new Set(ids(team))];
  if (!recipients.length) return;
  await Notice.create({ team: recipients, text, task: task._id, notiType });

  if (mailEnabled()) {
    User.find({ _id: { $in: recipients }, isActive: true })
      .select("email")
      .then((users) =>
        sendMail({
          to: users.map((u) => u.email),
          subject: text.length > 90 ? text.slice(0, 87) + "..." : text,
          html: layout(task.title, text, `/task/${task._id}`),
        })
      )
      .catch((err) => console.error("Notification email failed:", err.message));
  }
};

const linkUsersToTask = async (team, taskId) => {
  if (team?.length) {
    await User.updateMany({ _id: { $in: team } }, { $addToSet: { tasks: taskId } });
  }
};

const parseLinks = (links) =>
  Array.isArray(links)
    ? links
    : links
    ? String(links)
        .split(",")
        .map((l) => l.trim())
        .filter(Boolean)
    : [];

const validateTaskInput = ({ title, team, priority, stage }) => {
  if (title !== undefined && !String(title).trim()) return "Title is required.";
  if (team !== undefined) {
    if (!Array.isArray(team) || team.length === 0)
      return "Assign the task to at least one person.";
    if (!team.every(isValidId)) return "Invalid assignee.";
  }
  if (priority && !PRIORITIES.includes(String(priority).toLowerCase()))
    return "Invalid priority.";
  if (stage && !STAGES.includes(String(stage).toLowerCase()))
    return "Invalid stage.";
  return null;
};

const projectExists = async (project) =>
  !project || (isValidId(project) && Boolean(await Project.exists({ _id: project })));

const loadTask = async (req, res) => {
  const { id } = req.params;
  const task = isValidId(id) ? await Task.findById(id) : null;
  if (!task) {
    fail(res, 404, "Task not found.");
    return null;
  }
  if (!canSee(req.user, task)) {
    fail(res, 403, "You do not have access to this task.");
    return null;
  }
  return task;
};

/* ------------------------------------------------------------------ */
/* Create / edit                                                      */
/* ------------------------------------------------------------------ */

// POST - admin or manager. Admin tasks are approved at once; a manager's
// task waits in "pending" until an admin reviews it.
const createTask = asyncHandler(async (req, res) => {
  const { userId, isAdmin } = req.user;
  const {
    title,
    team,
    stage,
    date,
    dueDate,
    priority,
    assets,
    links,
    description,
    project,
  } = req.body;

  const error = validateTaskInput({ title, team, priority, stage });
  if (error) return fail(res, 400, error);
  if (!managesAssignees(req.user, team)) {
    return fail(res, 403, "You can only assign tasks to members of your team.");
  }
  if (!(await projectExists(project))) return fail(res, 400, "Project not found.");

  const prio = (priority || "normal").toLowerCase();
  const text = isAdmin
    ? `New task "${title}" has been assigned to you. Priority: ${prio}.`
    : `New task "${title}" is waiting for your review.`;

  const task = await Task.create({
    title: String(title).trim(),
    team,
    // Managers' tasks always start at todo once approved.
    stage: isAdmin && stage ? stage.toLowerCase() : "todo",
    date: date || Date.now(),
    dueDate: dueDate || null,
    priority: prio,
    assets: assets || [],
    links: parseLinks(links),
    description,
    project: project || null,
    createdBy: userId,
    approval: isAdmin
      ? { status: "approved", by: userId, at: new Date() }
      : { status: "pending" },
    activities: [{ type: "assigned", activity: text, by: userId }],
  });

  await linkUsersToTask(team, task._id);

  if (isAdmin) {
    await notify(team, text, task);
  } else {
    await notify(await adminIds(), text, task);
    // Tell the assignees straight away; they can start once it is approved.
    await notify(
      team,
      `${req.user.name || "Your manager"} assigned you a new task "${task.title}". It is waiting for admin approval - you can start as soon as it is approved.`,
      task
    );
  }

  res.status(200).json({
    status: true,
    task,
    message: isAdmin
      ? "Task created successfully."
      : "Task created and sent to the admin for review.",
  });
});

// PUT - admin can edit any task. A manager can edit their own team's tasks
// only while they are pending or rejected; saving resubmits them for review.
const updateTask = asyncHandler(async (req, res) => {
  const task = await loadTask(req, res);
  if (!task) return;

  const { isAdmin, userId } = req.user;
  const {
    title,
    date,
    dueDate,
    team,
    stage,
    priority,
    assets,
    links,
    description,
    project,
  } = req.body;

  if (!isAdmin) {
    if (req.user.accessRole !== "manager" || !managesAssignees(req.user, task.team)) {
      return fail(res, 403, "You do not have permission to edit this task.");
    }
    if (task.approval?.status === "approved") {
      return fail(
        res,
        400,
        "This task is already approved. Ask an admin to change it."
      );
    }
  }

  const error = validateTaskInput({ title, team, priority, stage });
  if (error) return fail(res, 400, error);
  if (team && !managesAssignees(req.user, team)) {
    return fail(res, 403, "You can only assign tasks to members of your team.");
  }
  if (!(await projectExists(project))) return fail(res, 400, "Project not found.");

  if (title !== undefined) task.title = String(title).trim();
  if (date) task.date = date;
  if (dueDate !== undefined) task.dueDate = dueDate || null;
  if (priority) task.priority = priority.toLowerCase();
  if (assets) task.assets = assets;
  if (links !== undefined) task.links = parseLinks(links);
  if (description !== undefined) task.description = description;
  if (project !== undefined)
    task.project = project || null;
  if (team) {
    task.team = team;
    await linkUsersToTask(team, task._id);
  }
  if (isAdmin && stage) task.stage = stage.toLowerCase();

  let message = "Task updated successfully.";
  if (!isAdmin) {
    task.approval = { status: "pending" };
    task.activities.push({
      type: "assigned",
      activity: "Task edited and resubmitted for review.",
      by: userId,
    });
    await notify(await adminIds(), `Task "${task.title}" was resubmitted for review.`, task);
    message = "Task updated and resubmitted for review.";
  }

  await task.save();
  res.status(200).json({ status: true, message });
});

/* ------------------------------------------------------------------ */
/* Review workflow                                                    */
/* ------------------------------------------------------------------ */

// PUT - admin approves or rejects a pending task.
const reviewTask = asyncHandler(async (req, res) => {
  const task = await loadTask(req, res);
  if (!task) return;

  const { decision, note = "" } = req.body;
  const { userId } = req.user;

  if (!["approve", "reject"].includes(decision)) {
    return fail(res, 400, "Decision must be approve or reject.");
  }
  if (task.approval?.status !== "pending") {
    return fail(res, 400, "This task is not waiting for review.");
  }
  if (decision === "reject" && !note.trim()) {
    return fail(res, 400, "Please give a reason for rejecting the task.");
  }

  const approved = decision === "approve";
  task.approval = {
    status: approved ? "approved" : "rejected",
    by: userId,
    at: new Date(),
    note: note.trim(),
  };
  task.activities.push({
    type: approved ? "approved" : "rejected",
    activity: approved
      ? `Task approved.${note ? " " + note : ""}`
      : `Task rejected: ${note.trim()}`,
    by: userId,
  });
  await task.save();

  if (approved) {
    await notify(
      task.team,
      `Task "${task.title}" has been approved and assigned to you. You can start now.`,
      task
    );
  }
  if (task.createdBy && String(task.createdBy) !== userId) {
    await notify(
      [task.createdBy],
      approved
        ? `Your task "${task.title}" was approved.`
        : `Your task "${task.title}" was rejected: ${note.trim()}`,
      task
    );
  }

  res.status(200).json({
    status: true,
    message: approved ? "Task approved." : "Task rejected.",
  });
});

// PUT - admin accepts finished work or returns it to the assignees.
const acceptTask = asyncHandler(async (req, res) => {
  const task = await loadTask(req, res);
  if (!task) return;

  const { decision, note = "" } = req.body;
  const { userId } = req.user;

  if (!["accept", "return"].includes(decision)) {
    return fail(res, 400, "Decision must be accept or return.");
  }
  if (task.stage !== "completed" || task.acceptance?.status !== "awaiting") {
    return fail(res, 400, "This task is not waiting for acceptance.");
  }
  if (decision === "return" && !note.trim()) {
    return fail(res, 400, "Please explain what needs to be fixed.");
  }

  const accepted = decision === "accept";
  task.acceptance = {
    status: accepted ? "accepted" : "returned",
    by: userId,
    at: new Date(),
    note: note.trim(),
  };
  if (!accepted) task.stage = "in progress";
  task.activities.push({
    type: accepted ? "accepted" : "returned",
    activity: accepted
      ? `Work accepted.${note ? " " + note : ""}`
      : `Work returned: ${note.trim()}`,
    by: userId,
  });
  await task.save();

  await notify(
    task.team,
    accepted
      ? `Your work on "${task.title}" was accepted.`
      : `Your work on "${task.title}" was returned: ${note.trim()}`,
    task
  );

  res.status(200).json({
    status: true,
    message: accepted ? "Work accepted." : "Work returned to the assignees.",
  });
});

// PUT - move a task between todo / in progress / completed.
const updateTaskStage = asyncHandler(async (req, res) => {
  const task = await loadTask(req, res);
  if (!task) return;

  const { userId, isAdmin } = req.user;
  const stage = String(req.body.stage || "").toLowerCase();

  if (!STAGES.includes(stage)) return fail(res, 400, "Invalid stage.");
  if (!canWork(req.user, task)) {
    return fail(res, 403, "You are not assigned to this task.");
  }
  if (task.approval?.status !== "approved") {
    return fail(
      res,
      400,
      "This task has not been approved by an admin yet, so work cannot start."
    );
  }
  if (task.acceptance?.status === "accepted" && !isAdmin) {
    return fail(res, 400, "This task has already been accepted and is closed.");
  }
  if (task.stage === stage) {
    return res.status(200).json({ status: true, message: "No change." });
  }

  task.stage = stage;
  if (stage === "completed") {
    task.acceptance = { status: "awaiting" };
  } else if (task.acceptance?.status !== "returned") {
    task.acceptance = { status: "none" };
  }
  task.activities.push({
    type: stage === "todo" ? "assigned" : stage,
    activity: `Status changed to ${stage}.`,
    by: userId,
  });
  await task.save();

  if (stage === "completed") {
    await notify(
      await adminIds(),
      `Task "${task.title}" is completed and waiting for your acceptance.`,
      task
    );
  }

  res.status(200).json({
    status: true,
    message:
      stage === "completed"
        ? "Task marked completed and sent to the admin for acceptance."
        : "Task stage changed successfully.",
  });
});

/* ------------------------------------------------------------------ */
/* Sub-tasks and activity                                             */
/* ------------------------------------------------------------------ */

const createSubTask = asyncHandler(async (req, res) => {
  const task = await loadTask(req, res);
  if (!task) return;

  if (!managesAssignees(req.user, task.team)) {
    return fail(res, 403, "Only an admin or the team manager can add sub-tasks.");
  }

  const { title, tag, date } = req.body;
  if (!title?.trim()) return fail(res, 400, "Sub-task title is required.");

  task.subTasks.push({ title: title.trim(), date, tag, isCompleted: false });
  await task.save();

  res.status(200).json({ status: true, message: "SubTask added successfully." });
});

const updateSubTaskStage = asyncHandler(async (req, res) => {
  const { taskId, subTaskId } = req.params;
  const { status } = req.body;

  const task = isValidId(taskId) ? await Task.findById(taskId) : null;
  if (!task) return fail(res, 404, "Task not found.");
  if (!canSee(req.user, task) || !canWork(req.user, task)) {
    return fail(res, 403, "You are not assigned to this task.");
  }
  if (task.approval?.status !== "approved") {
    return fail(res, 400, "This task has not been approved yet.");
  }

  const sub = task.subTasks.id(subTaskId);
  if (!sub) return fail(res, 404, "Sub-task not found.");
  sub.isCompleted = Boolean(status);
  await task.save();

  res.status(200).json({
    status: true,
    message: status
      ? "Task has been marked completed"
      : "Task has been marked uncompleted",
  });
});

const ACTIVITY_TYPES = ["started", "in progress", "bug", "completed", "commented"];

const postTaskActivity = asyncHandler(async (req, res) => {
  const task = await loadTask(req, res);
  if (!task) return;

  const { type, activity } = req.body;
  if (!ACTIVITY_TYPES.includes(type)) return fail(res, 400, "Invalid activity type.");
  if (!activity?.trim()) return fail(res, 400, "Activity text is required.");

  task.activities.push({ type, activity: activity.trim(), by: req.user.userId });
  await task.save();

  res.status(200).json({ status: true, message: "Activity posted successfully." });
});

/* ------------------------------------------------------------------ */
/* Read                                                               */
/* ------------------------------------------------------------------ */

const getTasks = asyncHandler(async (req, res) => {
  const { stage, isTrashed, search, review, project } = req.query;
  const trashed = isTrashed === "true" || isTrashed === "trash";

  if (trashed && !req.user.isAdmin) return fail(res, 403, "Admins only.");

  const and = [{ isTrashed: trashed }, visibilityFilter(req.user)];

  if (stage) and.push({ stage });
  if (project && isValidId(project)) and.push({ project });

  // Review queues
  if (review === "pending") and.push({ "approval.status": "pending" });
  if (review === "rejected") and.push({ "approval.status": "rejected" });
  if (review === "awaiting") and.push({ "acceptance.status": "awaiting" });

  if (search) {
    const re = { $regex: search, $options: "i" };
    and.push({ $or: [{ title: re }, { stage: re }, { priority: re }] });
  }

  const tasks = await Task.find({ $and: and })
    .populate("team", TEAM_FIELDS)
    .populate("createdBy", "name")
    .populate("project", "name")
    .sort({ _id: -1 });

  res.status(200).json({ status: true, tasks });
});

const getTask = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const task = isValidId(id)
    ? await Task.findById(id)
        .populate("team", TEAM_FIELDS)
        .populate("activities.by", "name")
        .populate("createdBy", "name")
        .populate("approval.by", "name")
        .populate("acceptance.by", "name")
        .populate("project", "name")
    : null;

  if (!task) return fail(res, 404, "Task not found.");
  if (!canSee(req.user, task)) return fail(res, 403, "You do not have access to this task.");

  res.status(200).json({ status: true, task });
});

/* ------------------------------------------------------------------ */
/* Admin: duplicate, trash, delete                                    */
/* ------------------------------------------------------------------ */

const duplicateTask = asyncHandler(async (req, res) => {
  const task = await loadTask(req, res);
  if (!task) return;

  const { userId } = req.user;
  const text = `New task "Duplicate - ${task.title}" has been assigned to you. Priority: ${task.priority}.`;

  const newTask = await Task.create({
    title: "Duplicate - " + task.title,
    team: task.team,
    subTasks: task.subTasks.map((s) => ({
      title: s.title,
      date: s.date,
      tag: s.tag,
      isCompleted: false,
    })),
    assets: task.assets,
    links: task.links,
    priority: task.priority,
    stage: "todo",
    date: Date.now(),
    dueDate: task.dueDate,
    project: task.project,
    description: task.description,
    createdBy: userId,
    approval: { status: "approved", by: userId, at: new Date() },
    activities: [{ type: "assigned", activity: text, by: userId }],
  });

  await linkUsersToTask(newTask.team, newTask._id);
  await notify(newTask.team, text, newTask);

  res.status(200).json({ status: true, message: "Task duplicated successfully." });
});

const trashTask = asyncHandler(async (req, res) => {
  const task = await loadTask(req, res);
  if (!task) return;

  task.isTrashed = true;
  await task.save();

  res.status(200).json({ status: true, message: "Task trashed successfully." });
});

const deleteRestoreTask = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { actionType } = req.query;

  if (actionType === "delete" || actionType === "restore") {
    if (!isValidId(id)) return fail(res, 400, "Invalid task.");
  }

  if (actionType === "delete") {
    await Task.deleteOne({ _id: id, isTrashed: true });
    await User.updateMany({ tasks: id }, { $pull: { tasks: id } });
  } else if (actionType === "deleteAll") {
    const trashed = await Task.find({ isTrashed: true }).select("_id");
    const trashedIds = trashed.map((t) => t._id);
    await Task.deleteMany({ _id: { $in: trashedIds } });
    await User.updateMany({}, { $pull: { tasks: { $in: trashedIds } } });
  } else if (actionType === "restore") {
    await Task.updateOne({ _id: id }, { $set: { isTrashed: false } });
  } else if (actionType === "restoreAll") {
    await Task.updateMany({ isTrashed: true }, { $set: { isTrashed: false } });
  } else {
    return fail(res, 400, "Unknown action.");
  }

  res.status(200).json({ status: true, message: "Operation performed successfully." });
});

/* ------------------------------------------------------------------ */
/* Dashboard                                                          */
/* ------------------------------------------------------------------ */

const dashboardStatistics = asyncHandler(async (req, res) => {
  const { isAdmin } = req.user;

  const allTasks = await Task.find({
    $and: [{ isTrashed: false }, visibilityFilter(req.user)],
  })
    .populate("team", TEAM_FIELDS)
    .sort({ _id: -1 });

  const users = isAdmin
    ? await User.find({ isActive: true })
        .select("name title role accessRole isActive createdAt")
        .limit(10)
        .sort({ _id: -1 })
    : [];

  const groupedTasks = allTasks.reduce((result, task) => {
    result[task.stage] = (result[task.stage] || 0) + 1;
    return result;
  }, {});

  const graphData = Object.entries(
    allTasks.reduce((result, task) => {
      result[task.priority] = (result[task.priority] || 0) + 1;
      return result;
    }, {})
  ).map(([name, total]) => ({ name, total }));

  const progress = progressFor(allTasks);

  res.status(200).json({
    status: true,
    totalTasks: allTasks.length,
    last10Task: allTasks.slice(0, 10),
    users,
    tasks: groupedTasks,
    graphData,
    review: {
      pending: allTasks.filter((t) => t.approval?.status === "pending").length,
      rejected: allTasks.filter((t) => t.approval?.status === "rejected").length,
      awaiting: progress.awaitingAcceptance,
      accepted: progress.accepted,
    },
    percent: progress.percent,
    message: "Successfully.",
  });
});

export {
  acceptTask,
  createSubTask,
  createTask,
  dashboardStatistics,
  deleteRestoreTask,
  duplicateTask,
  getTask,
  getTasks,
  postTaskActivity,
  reviewTask,
  trashTask,
  updateSubTaskStage,
  updateTask,
  updateTaskStage,
};
