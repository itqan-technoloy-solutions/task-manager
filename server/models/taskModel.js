import mongoose, { Schema } from "mongoose";

export const STAGES = ["todo", "in progress", "completed"];
export const PRIORITIES = ["critical", "high", "medium", "normal", "low"];

// Review before work starts: a manager's task waits for an admin.
export const APPROVAL = ["pending", "approved", "rejected"];
// Review after work ends: the admin accepts finished work or returns it.
export const ACCEPTANCE = ["none", "awaiting", "accepted", "returned"];

const reviewSchema = (values, def) =>
  new Schema(
    {
      status: { type: String, enum: values, default: def },
      by: { type: Schema.Types.ObjectId, ref: "User", default: null },
      at: { type: Date, default: null },
      note: { type: String, default: "" },
    },
    { _id: false }
  );

const taskSchema = new Schema(
  {
    title: { type: String, required: true },
    date: { type: Date, default: Date.now },
    dueDate: { type: Date, default: null },
    priority: { type: String, default: "normal", enum: PRIORITIES },
    stage: { type: String, default: "todo", enum: STAGES },
    // Defaults describe tasks created before the review workflow existed.
    approval: {
      type: reviewSchema(APPROVAL, "approved"),
      default: () => ({ status: "approved" }),
    },
    acceptance: {
      type: reviewSchema(ACCEPTANCE, "none"),
      default: () => ({ status: "none" }),
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    project: { type: Schema.Types.ObjectId, ref: "Project", default: null },
    activities: [
      {
        type: {
          type: String,
          default: "assigned",
          enum: [
            "assigned",
            "started",
            "in progress",
            "bug",
            "completed",
            "commented",
            "approved",
            "rejected",
            "accepted",
            "returned",
          ],
        },
        activity: String,
        date: { type: Date, default: Date.now },
        by: { type: Schema.Types.ObjectId, ref: "User" },
      },
    ],
    subTasks: [
      {
        title: String,
        date: Date,
        tag: String,
        isCompleted: Boolean,
      },
    ],
    description: String,
    assets: [String],
    links: [String],
    team: [{ type: Schema.Types.ObjectId, ref: "User" }],
    isTrashed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

taskSchema.index({ team: 1 });
taskSchema.index({ project: 1 });
taskSchema.index({ "approval.status": 1 });
taskSchema.index({ "acceptance.status": 1 });

const Task = mongoose.model("Task", taskSchema);

export default Task;
