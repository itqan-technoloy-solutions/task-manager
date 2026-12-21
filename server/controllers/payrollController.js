import asyncHandler from "express-async-handler";
import Finance from "../models/financeModel.js";
import Notice from "../models/notis.js";
import PayProfile, { PAYMENT_METHODS } from "../models/payProfileModel.js";
import Payroll from "../models/payrollModel.js";
import User from "../models/userModel.js";
import { isValidId } from "../utils/access.js";
import { layout, mailEnabled, sendMail } from "../utils/mail.js";

const fail = (res, code, message) => res.status(code).json({ status: false, message });

const PERIOD_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const periodLabel = (p) =>
  new Date(`${p}-01T00:00:00Z`).toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

// In-app notice, plus an email when email is set up. `link` is an app path.
const notifyUsers = async (userIds, text, link = "/payslips") => {
  const team = [...new Set(userIds.map(String))];
  if (!team.length) return;
  await Notice.create({ team, text, notiType: "alert" });
  if (mailEnabled()) {
    User.find({ _id: { $in: team }, isActive: true })
      .select("email")
      .then((users) => sendMail({ to: users.map((u) => u.email), subject: text, html: layout("Payroll", text, link) }))
      .catch((err) => console.error("Payroll email failed:", err.message));
  }
};
const adminIds = async () =>
  (await User.find({ accessRole: "admin", isActive: true }).select("_id")).map((u) => u._id);
const financeIds = async () =>
  (await User.find({ accessRole: "finance", isActive: true }).select("_id")).map((u) => u._id);

const cleanLines = (lines) => {
  if (lines === undefined) return undefined;
  if (!Array.isArray(lines)) throw Object.assign(new Error("Invalid list."), { statusCode: 400 });
  return lines
    .filter((l) => l && String(l.name || "").trim())
    .map((l) => {
      const amount = Number(l.amount);
      if (isNaN(amount) || amount < 0) {
        throw Object.assign(new Error(`Invalid amount for "${l.name}".`), { statusCode: 400 });
      }
      return { name: String(l.name).trim(), amount };
    });
};

const itemFromProfile = (user, profile) => ({
  user: user._id,
  name: user.name,
  title: user.title,
  paymentMethod: profile.paymentMethod,
  accountNumber: profile.accountNumber,
  baseSalary: profile.baseSalary,
  allowances: profile.allowances,
  deductions: profile.deductions,
  bonus: 0,
  extraDeduction: 0,
});

const buildItems = async () => {
  const profiles = await PayProfile.find({ active: true, baseSalary: { $gt: 0 } }).lean();
  const users = await User.find({ _id: { $in: profiles.map((p) => p.user) }, isActive: true })
    .select("name title")
    .sort({ name: 1 })
    .lean();
  return users.map((u) => itemFromProfile(u, profiles.find((p) => String(p.user) === String(u._id))));
};

const loadRun = async (req, res) => {
  const { id } = req.params;
  const run = isValidId(id) ? await Payroll.findById(id) : null;
  if (!run) fail(res, 404, "Payroll run not found.");
  return run;
};

/* ------------------------------------------------------------------ */
/* Pay profiles                                                       */
/* ------------------------------------------------------------------ */

// GET - every active user with their pay profile (or null).
const getProfiles = asyncHandler(async (req, res) => {
  const users = await User.find({ isActive: true }).select("name title accessRole team").populate("team", "name").sort({ name: 1 }).lean();
  const profiles = await PayProfile.find({ user: { $in: users.map((u) => u._id) } }).lean();
  res.status(200).json(
    users.map((u) => ({ ...u, profile: profiles.find((p) => String(p.user) === String(u._id)) || null }))
  );
});

// PUT - create or update one user's pay profile.
const saveProfile = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  if (!isValidId(userId) || !(await User.exists({ _id: userId }))) return fail(res, 404, "User not found.");

  const { baseSalary, allowances, deductions, paymentMethod, accountNumber, active } = req.body;
  const update = {};
  if (baseSalary !== undefined) {
    const n = Number(baseSalary);
    if (isNaN(n) || n < 0) return fail(res, 400, "Base salary must be zero or more.");
    update.baseSalary = n;
  }
  if (paymentMethod !== undefined) {
    if (!PAYMENT_METHODS.includes(paymentMethod)) return fail(res, 400, "Invalid payment method.");
    update.paymentMethod = paymentMethod;
  }
  if (accountNumber !== undefined) update.accountNumber = String(accountNumber).trim();
  if (active !== undefined) update.active = Boolean(active);
  const a = cleanLines(allowances);
  const d = cleanLines(deductions);
  if (a) update.allowances = a;
  if (d) update.deductions = d;

  const profile = await PayProfile.findOneAndUpdate(
    { user: userId },
    { $set: update, $setOnInsert: { user: userId } },
    { new: true, upsert: true, runValidators: true }
  );
  res.status(200).json({ status: true, message: "Pay settings saved.", profile });
});

/* ------------------------------------------------------------------ */
/* Runs                                                               */
/* ------------------------------------------------------------------ */

const getRuns = asyncHandler(async (req, res) => {
  const runs = await Payroll.find()
    .select("-items")
    .populate("createdBy", "name")
    .sort({ period: -1 })
    .lean();
  const counts = await Payroll.aggregate([{ $project: { n: { $size: "$items" } } }]);
  res.status(200).json(
    runs.map((r) => ({ ...r, employees: counts.find((c) => String(c._id) === String(r._id))?.n || 0 }))
  );
});

const getRun = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const run = isValidId(id)
    ? await Payroll.findById(id)
        .populate("createdBy", "name")
        .populate("submitted.by", "name")
        .populate("approved.by", "name")
        .populate("returned.by", "name")
        .populate("paid.by", "name")
        .lean()
    : null;
  if (!run) return fail(res, 404, "Payroll run not found.");
  res.status(200).json(run);
});

// POST - new draft run for a month, built from active pay profiles.
const createRun = asyncHandler(async (req, res) => {
  const { period } = req.body;
  if (!PERIOD_RE.test(period || "")) return fail(res, 400, "Choose a month (YYYY-MM).");
  if (await Payroll.exists({ period })) return fail(res, 400, `There is already a payroll for ${periodLabel(period)}.`);

  const items = await buildItems();
  if (!items.length) {
    return fail(res, 400, "No one has a salary yet. Set salaries under Pay settings first.");
  }

  const run = new Payroll({ period, items, createdBy: req.user.userId });
  run.recalculate();
  await run.save();
  res.status(201).json({ status: true, message: `Payroll for ${periodLabel(period)} created as a draft.`, run });
});

// POST - rebuild a draft's items from the current profiles (keeps bonuses,
// extra deductions and notes for people still on the list).
const refreshRun = asyncHandler(async (req, res) => {
  const run = await loadRun(req, res);
  if (!run) return;
  if (run.status !== "draft") return fail(res, 400, "Only a draft can be recalculated.");

  const previous = new Map(run.items.map((i) => [String(i.user), i]));
  run.items = (await buildItems()).map((item) => {
    const old = previous.get(String(item.user));
    return old ? { ...item, bonus: old.bonus, extraDeduction: old.extraDeduction, note: old.note } : item;
  });
  run.recalculate();
  await run.save();
  res.status(200).json({ status: true, message: "Recalculated from current pay settings." });
});

// PUT - adjust one employee's bonus / extra deduction / note on a draft.
const updateItem = asyncHandler(async (req, res) => {
  const run = await loadRun(req, res);
  if (!run) return;
  if (run.status !== "draft") return fail(res, 400, "Only a draft can be changed.");

  const item = run.items.id(req.params.itemId);
  if (!item) return fail(res, 404, "Employee not found in this payroll.");

  for (const key of ["bonus", "extraDeduction"]) {
    if (req.body[key] !== undefined) {
      const n = Number(req.body[key]);
      if (isNaN(n) || n < 0) return fail(res, 400, "Amounts must be zero or more.");
      item[key] = n;
    }
  }
  if (req.body.note !== undefined) item.note = String(req.body.note).slice(0, 300);
  run.recalculate();
  await run.save();
  res.status(200).json({ status: true, message: "Updated.", item });
});

// DELETE - remove one employee from a draft.
const removeItem = asyncHandler(async (req, res) => {
  const run = await loadRun(req, res);
  if (!run) return;
  if (run.status !== "draft") return fail(res, 400, "Only a draft can be changed.");
  run.items.pull({ _id: req.params.itemId });
  run.recalculate();
  await run.save();
  res.status(200).json({ status: true, message: "Removed from this payroll." });
});

// PUT - finance sends a draft to the admin. An admin's own submit approves it.
const submitRun = asyncHandler(async (req, res) => {
  const run = await loadRun(req, res);
  if (!run) return;
  if (run.status !== "draft") return fail(res, 400, "Only a draft can be submitted.");
  if (!run.items.length) return fail(res, 400, "This payroll has no employees.");

  const step = { by: req.user.userId, at: new Date(), note: "" };
  run.submitted = step;
  if (req.user.isAdmin) {
    run.status = "approved";
    run.approved = step;
  } else {
    run.status = "submitted";
    await notifyUsers(
      await adminIds(),
      `Payroll for ${periodLabel(run.period)} (${run.items.length} employees, net ${run.totals.net.toFixed(2)} USD) is waiting for your approval.`,
      `/payroll/${run._id}`
    );
  }
  await run.save();
  res.status(200).json({
    status: true,
    message: req.user.isAdmin ? "Payroll approved." : "Payroll sent to an admin for approval.",
  });
});

// PUT - admin approves a submitted run or returns it to draft with a note.
const reviewRun = asyncHandler(async (req, res) => {
  const run = await loadRun(req, res);
  if (!run) return;
  const { decision, note = "" } = req.body;
  if (!["approve", "return"].includes(decision)) return fail(res, 400, "Decision must be approve or return.");
  if (run.status !== "submitted") return fail(res, 400, "This payroll is not waiting for approval.");
  if (decision === "return" && !note.trim()) return fail(res, 400, "Explain what needs to change.");

  const step = { by: req.user.userId, at: new Date(), note: note.trim() };
  if (decision === "approve") {
    run.status = "approved";
    run.approved = step;
  } else {
    run.status = "draft";
    run.returned = step;
  }
  await run.save();

  const label = periodLabel(run.period);
  await notifyUsers(
    [run.submitted?.by, ...(await financeIds())].filter(Boolean),
    decision === "approve"
      ? `Payroll for ${label} was approved and can be paid.`
      : `Payroll for ${label} was returned: ${note.trim()}`,
    `/payroll/${run._id}`
  );
  res.status(200).json({ status: true, message: decision === "approve" ? "Payroll approved." : "Payroll returned to draft." });
});

// PUT - mark an approved run as paid and book the expense in Finance.
const payRun = asyncHandler(async (req, res) => {
  const run = await loadRun(req, res);
  if (!run) return;
  if (run.status !== "approved") return fail(res, 400, "Only an approved payroll can be paid.");

  const paidAt = req.body.date ? new Date(req.body.date) : new Date();
  if (isNaN(paidAt)) return fail(res, 400, "Invalid payment date.");

  const label = periodLabel(run.period);
  const record = await Finance.create({
    type: "expense",
    amount: run.totals.net,
    category: "Salaries",
    description: `Payroll - ${label} (${run.items.length} employees)`,
    date: paidAt,
    createdBy: req.user.userId,
  });

  run.status = "paid";
  run.paid = { by: req.user.userId, at: paidAt, note: "" };
  run.financeRecord = record._id;
  await run.save();

  // Managers have no payslip page, so their notice has no link to one.
  const paidIds = run.items.map((i) => i.user);
  const managers = new Set(
    (await User.find({ _id: { $in: paidIds }, accessRole: "manager" }).select("_id")).map((u) => String(u._id))
  );
  await notifyUsers(
    paidIds.filter((id) => !managers.has(String(id))),
    `Your salary for ${label} has been paid. Your payslip is under My Payslips.`
  );
  await notifyUsers(
    paidIds.filter((id) => managers.has(String(id))),
    `Your salary for ${label} has been paid.`,
    "/dashboard"
  );
  res.status(200).json({ status: true, message: `Payroll paid. ${record.amount} booked as a Salaries expense.` });
});

// DELETE - only drafts can be deleted.
const deleteRun = asyncHandler(async (req, res) => {
  const run = await loadRun(req, res);
  if (!run) return;
  if (run.status !== "draft") return fail(res, 400, "Only a draft payroll can be deleted.");
  await run.deleteOne();
  res.status(200).json({ status: true, message: "Payroll deleted." });
});

// GET - the signed-in user's payslips from paid runs.
const getMyPayslips = asyncHandler(async (req, res) => {
  const runs = await Payroll.find({ status: "paid", "items.user": req.user.userId })
    .select("period paid items.$")
    .sort({ period: -1 })
    .lean();
  res.status(200).json(
    runs.map((r) => ({ runId: r._id, period: r.period, paidAt: r.paid?.at, ...r.items[0] }))
  );
});

export {
  createRun,
  deleteRun,
  getMyPayslips,
  getProfiles,
  getRun,
  getRuns,
  payRun,
  refreshRun,
  removeItem,
  reviewRun,
  saveProfile,
  submitRun,
  updateItem,
};
