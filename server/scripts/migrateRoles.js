// One-time migration to the role + review workflow. Safe to run again.
// - Users without accessRole get "admin" (if isAdmin) or "staff".
// - Tasks without approval are treated as already approved.
// - Tasks without acceptance: completed ones count as accepted (they were
//   finished before admin acceptance existed); the rest get "none".
import dotenv from "dotenv";
import mongoose from "mongoose";

dotenv.config();

try {
  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db;
  const users = db.collection("users");
  const tasks = db.collection("tasks");
  const noRole = { accessRole: { $exists: false } };

  const admins = await users.updateMany(
    { ...noRole, isAdmin: true },
    { $set: { accessRole: "admin" } }
  );
  const staff = await users.updateMany(
    { ...noRole },
    { $set: { accessRole: "staff", isAdmin: false } }
  );
  const approval = await tasks.updateMany(
    { approval: { $exists: false } },
    { $set: { approval: { status: "approved", by: null, at: null, note: "" } } }
  );
  const accepted = await tasks.updateMany(
    { acceptance: { $exists: false }, stage: "completed" },
    { $set: { acceptance: { status: "accepted", by: null, at: null, note: "" } } }
  );
  const none = await tasks.updateMany(
    { acceptance: { $exists: false } },
    { $set: { acceptance: { status: "none", by: null, at: null, note: "" } } }
  );

  console.log(`Users -> admin: ${admins.modifiedCount}, staff: ${staff.modifiedCount}`);
  console.log(
    `Tasks -> approved: ${approval.modifiedCount}, accepted: ${accepted.modifiedCount}, none: ${none.modifiedCount}`
  );
} catch (err) {
  console.error("Migration failed:", err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
