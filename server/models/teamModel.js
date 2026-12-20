import mongoose, { Schema } from "mongoose";

const teamSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    // A user can manage at most one team (enforced in the controller, since a
    // unique index on a nullable field would block several unmanaged teams).
    manager: { type: Schema.Types.ObjectId, ref: "User", default: null },
    // Members are the users whose `team` field points here (single source of
    // truth, so membership cannot drift between two collections).
  },
  { timestamps: true }
);

const Team = mongoose.model("Team", teamSchema);

export default Team;
