import asyncHandler from "express-async-handler";
import Client from "../models/clientModel.js";
import Finance from "../models/financeModel.js";
import Project from "../models/projectModel.js";
import { isValidId } from "../utils/access.js";

const FIELDS = ["name", "email", "phone", "company", "address", "notes"];
const pick = (body) =>
  Object.fromEntries(FIELDS.filter((f) => body[f] !== undefined).map((f) => [f, body[f]]));

// GET - list clients with project count and finance totals.
const getClients = asyncHandler(async (req, res) => {
  const { search } = req.query;
  const query = {};
  if (search) {
    const re = { $regex: search, $options: "i" };
    query.$or = [{ name: re }, { email: re }, { company: re }, { phone: re }];
  }

  const clients = await Client.find(query).sort({ name: 1 }).lean();
  const ids = clients.map((c) => c._id);

  const [projectCounts, totals] = await Promise.all([
    Project.aggregate([
      { $match: { client: { $in: ids } } },
      { $group: { _id: "$client", count: { $sum: 1 } } },
    ]),
    Finance.aggregate([
      { $match: { client: { $in: ids } } },
      { $group: { _id: { client: "$client", type: "$type" }, total: { $sum: "$amount" } } },
    ]),
  ]);

  const result = clients.map((c) => {
    const id = String(c._id);
    const income = totals.find((t) => String(t._id.client) === id && t._id.type === "income")?.total || 0;
    const expense = totals.find((t) => String(t._id.client) === id && t._id.type === "expense")?.total || 0;
    return {
      ...c,
      projectCount: projectCounts.find((p) => String(p._id) === id)?.count || 0,
      income,
      expense,
    };
  });

  res.status(200).json(result);
});

const createClient = asyncHandler(async (req, res) => {
  if (!req.body.name?.trim()) {
    return res.status(400).json({ status: false, message: "Client name is required." });
  }
  const client = await Client.create(pick(req.body));
  res.status(201).json({ status: true, message: "Client added.", client });
});

const updateClient = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const client = isValidId(id) ? await Client.findById(id) : null;
  if (!client) return res.status(404).json({ status: false, message: "Client not found." });
  if (req.body.name !== undefined && !req.body.name.trim()) {
    return res.status(400).json({ status: false, message: "Client name is required." });
  }
  Object.assign(client, pick(req.body));
  await client.save();
  res.status(200).json({ status: true, message: "Client updated.", client });
});

// DELETE - linked projects and finance records are kept, just unlinked.
const deleteClient = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidId(id)) return res.status(400).json({ status: false, message: "Invalid client." });
  await Client.findByIdAndDelete(id);
  await Project.updateMany({ client: id }, { $set: { client: null } });
  await Finance.updateMany({ client: id }, { $set: { client: null } });
  res.status(200).json({ status: true, message: "Client deleted." });
});

export { createClient, deleteClient, getClients, updateClient };
