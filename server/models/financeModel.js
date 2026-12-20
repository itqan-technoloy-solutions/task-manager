import mongoose, { Schema } from "mongoose";

export const FINANCE_TYPES = ["income", "expense"];

const financeSchema = new Schema(
  {
    type: { type: String, enum: FINANCE_TYPES, required: true },
    amount: { type: Number, required: true, min: 0 },
    category: { type: String, default: "", trim: true },
    description: { type: String, default: "" },
    date: { type: Date, default: Date.now },
    client: { type: Schema.Types.ObjectId, ref: "Client", default: null },
    project: { type: Schema.Types.ObjectId, ref: "Project", default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

financeSchema.index({ date: -1 });
financeSchema.index({ project: 1 });
financeSchema.index({ client: 1 });
financeSchema.index({ type: 1 });

const Finance = mongoose.model("Finance", financeSchema);

export default Finance;
