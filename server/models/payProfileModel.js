import mongoose, { Schema } from "mongoose";

export const PAYMENT_METHODS = ["bank", "mobile money", "cash"];

const lineSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

// An employee's standing pay settings, used to build each monthly run.
// Kept apart from User so salaries never leave the payroll endpoints.
const payProfileSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    baseSalary: { type: Number, default: 0, min: 0 },
    allowances: { type: [lineSchema], default: [] },
    deductions: { type: [lineSchema], default: [] },
    paymentMethod: { type: String, enum: PAYMENT_METHODS, default: "bank" },
    accountNumber: { type: String, default: "", trim: true },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const PayProfile = mongoose.model("PayProfile", payProfileSchema);

export default PayProfile;
