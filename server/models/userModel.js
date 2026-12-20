import bcrypt from "bcryptjs";
import mongoose, { Schema } from "mongoose";

export const ACCESS_ROLES = ["admin", "manager", "staff", "finance"];

const userSchema = new Schema(
  {
    name: { type: String, required: true },
    title: { type: String, required: true },
    // Free-text job role shown in the UI (e.g. "Developer"). Permissions come
    // from accessRole, not from this field.
    role: { type: String, required: true },
    accessRole: { type: String, enum: ACCESS_ROLES, default: "staff" },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    // Kept in sync with accessRole for older code paths and the client.
    isAdmin: { type: Boolean, default: false },
    phone: { type: String, default: "" },
    bio: { type: String, default: "" },
    team: { type: Schema.Types.ObjectId, ref: "Team", default: null },
    tasks: [{ type: Schema.Types.ObjectId, ref: "Task" }],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

userSchema.pre("save", async function () {
  this.isAdmin = this.accessRole === "admin";

  if (!this.isModified("password")) return;

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

const User = mongoose.model("User", userSchema);

export default User;
