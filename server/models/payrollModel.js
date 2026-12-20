import mongoose, { Schema } from "mongoose";

// draft -> submitted (waiting for admin) -> approved -> paid.
// An admin can send a submitted run back to draft with a note.
export const PAYROLL_STATUSES = ["draft", "submitted", "approved", "paid"];

const lineSchema = new Schema(
  { name: { type: String, required: true }, amount: { type: Number, required: true, min: 0 } },
  { _id: false }
);

// One employee's pay for the period. Name/title/salary are copied in so a
// payslip stays the same even if the profile changes later.
const itemSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true },
  name: String,
  title: String,
  paymentMethod: String,
  accountNumber: String,
  baseSalary: { type: Number, default: 0 },
  allowances: { type: [lineSchema], default: [] },
  deductions: { type: [lineSchema], default: [] },
  bonus: { type: Number, default: 0, min: 0 },
  extraDeduction: { type: Number, default: 0, min: 0 },
  note: { type: String, default: "" },
  gross: { type: Number, default: 0 },
  totalDeductions: { type: Number, default: 0 },
  net: { type: Number, default: 0 },
});

const stepSchema = new Schema(
  {
    by: { type: Schema.Types.ObjectId, ref: "User", default: null },
    at: { type: Date, default: null },
    note: { type: String, default: "" },
  },
  { _id: false }
);

const payrollSchema = new Schema(
  {
    period: { type: String, required: true, unique: true, match: /^\d{4}-(0[1-9]|1[0-2])$/ }, // YYYY-MM
    status: { type: String, enum: PAYROLL_STATUSES, default: "draft" },
    items: { type: [itemSchema], default: [] },
    totals: {
      gross: { type: Number, default: 0 },
      deductions: { type: Number, default: 0 },
      net: { type: Number, default: 0 },
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    submitted: { type: stepSchema, default: () => ({}) },
    approved: { type: stepSchema, default: () => ({}) },
    returned: { type: stepSchema, default: () => ({}) },
    paid: { type: stepSchema, default: () => ({}) },
    // The expense booked in Finance when the run is paid.
    financeRecord: { type: Schema.Types.ObjectId, ref: "Finance", default: null },
  },
  { timestamps: true }
);

const sum = (lines) => lines.reduce((s, l) => s + (Number(l.amount) || 0), 0);
const round2 = (n) => Math.round(n * 100) / 100;

// Recompute every item's gross/deductions/net and the run totals.
payrollSchema.methods.recalculate = function () {
  const totals = { gross: 0, deductions: 0, net: 0 };
  for (const item of this.items) {
    item.gross = round2(item.baseSalary + sum(item.allowances) + item.bonus);
    item.totalDeductions = round2(sum(item.deductions) + item.extraDeduction);
    item.net = round2(Math.max(0, item.gross - item.totalDeductions));
    totals.gross += item.gross;
    totals.deductions += item.totalDeductions;
    totals.net += item.net;
  }
  this.totals = { gross: round2(totals.gross), deductions: round2(totals.deductions), net: round2(totals.net) };
};

const Payroll = mongoose.model("Payroll", payrollSchema);

export default Payroll;
