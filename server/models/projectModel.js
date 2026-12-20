import mongoose, { Schema } from "mongoose";

export const PROJECT_STATUSES = ["planning", "active", "on hold", "completed"];

const projectSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    status: { type: String, enum: PROJECT_STATUSES, default: "planning" },
    budget: { type: Number, default: 0, min: 0 },
    client: { type: Schema.Types.ObjectId, ref: "Client", default: null },
    // Optional: the team mainly responsible. Its manager can see the project.
    team: { type: Schema.Types.ObjectId, ref: "Team", default: null },
    startDate: { type: Date, default: null },
    endDate: { type: Date, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

projectSchema.index({ client: 1 });
projectSchema.index({ status: 1 });

const Project = mongoose.model("Project", projectSchema);

export default Project;
