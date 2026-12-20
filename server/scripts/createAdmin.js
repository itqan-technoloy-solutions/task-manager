// Create (or reset) an admin user.
// Usage: npm run create-admin
// Optional env: ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD (generated if omitted)
import crypto from "crypto";
import dotenv from "dotenv";
import mongoose from "mongoose";
import User from "../models/userModel.js";

dotenv.config();

const name = process.env.ADMIN_NAME || "Admin";
const email = (process.env.ADMIN_EMAIL || "admin@taskmanager.local").toLowerCase();
const password =
  process.env.ADMIN_PASSWORD || crypto.randomBytes(12).toString("base64url");

try {
  await mongoose.connect(process.env.MONGODB_URI);

  let user = await User.findOne({ email });
  const existed = Boolean(user);

  if (user) {
    user.password = password; // re-hashed by the model's pre-save hook
    user.accessRole = "admin";
    user.isActive = true;
  } else {
    user = new User({
      name,
      email,
      password,
      title: "Administrator",
      role: "Admin",
      accessRole: "admin",
    });
  }
  await user.save();

  const saved = await User.findOne({ email });
  if (!(await saved.matchPassword(password))) {
    throw new Error("Saved password does not match; aborting.");
  }

  console.log(existed ? "Admin user updated." : "Admin user created.");
  console.log(`  Email:    ${email}`);
  console.log(`  Password: ${password}`);
} catch (err) {
  console.error("Failed to create admin:", err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
