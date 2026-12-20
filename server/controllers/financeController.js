import asyncHandler from "express-async-handler";
import mongoose from "mongoose";
import Client from "../models/clientModel.js";
import Finance, { FINANCE_TYPES } from "../models/financeModel.js";
import Project from "../models/projectModel.js";
import { isValidId } from "../utils/access.js";

const fail = (res, code, message) => res.status(code).json({ status: false, message });

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Builds the Mongo query from the list filters. "none" means unlinked.
const buildQuery = (q) => {
  const query = {};
  if (FINANCE_TYPES.includes(q.type)) query.type = q.type;
  for (const key of ["project", "client"]) {
    if (q[key] === "none") query[key] = null;
    else if (q[key] && isValidId(q[key])) query[key] = new mongoose.Types.ObjectId(q[key]);
  }
  if (q.dateFrom || q.dateTo) {
    query.date = {};
    if (q.dateFrom) query.date.$gte = new Date(q.dateFrom);
    if (q.dateTo) {
      const end = new Date(q.dateTo);
      end.setHours(23, 59, 59, 999);
      query.date.$lte = end;
    }
  }
  if (q.search) {
    const re = { $regex: escapeRegex(String(q.search)), $options: "i" };
    query.$or = [{ description: re }, { category: re }];
  }
  return query;
};

// GET - paged records plus totals for the same filters.
const getFinances = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const pageSize = Math.min(100, Math.max(1, parseInt(req.query.pageSize) || 10));
  const query = buildQuery(req.query);

  const [records, total, sums] = await Promise.all([
    Finance.find(query)
      .populate("project", "name")
      .populate("client", "name")
      .populate("createdBy", "name")
      .sort({ date: -1, _id: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean(),
    Finance.countDocuments(query),
    Finance.aggregate([{ $match: query }, { $group: { _id: "$type", total: { $sum: "$amount" } } }]),
  ]);

  const income = sums.find((s) => s._id === "income")?.total || 0;
  const expense = sums.find((s) => s._id === "expense")?.total || 0;

  res.status(200).json({
    data: records,
    summary: { income, expense, net: income - expense },
    pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
  });
});

const validate = async (body, partial = false) => {
  const { type, amount, project, client, date } = body;
  if (!partial || type !== undefined) {
    if (!FINANCE_TYPES.includes(type)) return "Type must be income or expense.";
  }
  if (!partial || amount !== undefined) {
    const n = Number(amount);
    if (!amount && amount !== 0) return "Amount is required.";
    if (isNaN(n) || n <= 0) return "Amount must be greater than zero.";
  }
  if (date && isNaN(new Date(date))) return "Invalid date.";
  if (project && !(isValidId(project) && (await Project.exists({ _id: project }))))
    return "Project not found.";
  if (client && !(isValidId(client) && (await Client.exists({ _id: client }))))
    return "Client not found.";
  return null;
};

const FIELDS = ["type", "amount", "category", "description", "date", "project", "client"];
const pick = (body) =>
  Object.fromEntries(
    FIELDS.filter((f) => body[f] !== undefined).map((f) => [
      f,
      ["project", "client"].includes(f) && !body[f] ? null : body[f],
    ])
  );

const createFinance = asyncHandler(async (req, res) => {
  const error = await validate(req.body);
  if (error) return fail(res, 400, error);
  const record = await Finance.create({ ...pick(req.body), createdBy: req.user.userId });
  res.status(201).json({ status: true, message: "Record added.", record });
});

const updateFinance = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const record = isValidId(id) ? await Finance.findById(id) : null;
  if (!record) return fail(res, 404, "Record not found.");
  const error = await validate(req.body, true);
  if (error) return fail(res, 400, error);
  Object.assign(record, pick(req.body));
  await record.save();
  res.status(200).json({ status: true, message: "Record updated.", record });
});

const deleteFinance = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidId(id)) return fail(res, 400, "Invalid record.");
  await Finance.findByIdAndDelete(id);
  res.status(200).json({ status: true, message: "Record deleted." });
});

export { buildQuery, createFinance, deleteFinance, getFinances, updateFinance };
