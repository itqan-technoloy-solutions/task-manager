import asyncHandler from "express-async-handler";
import mongoose from "mongoose";
import Notice from "../models/notis.js";
import PayProfile from "../models/payProfileModel.js";
import Task from "../models/taskModel.js";
import Team from "../models/teamModel.js";
import User, { ACCESS_ROLES } from "../models/userModel.js";
import createJWT, { authCookieOptions } from "../utils/index.js";
import { layout, sendMail } from "../utils/mail.js";

const PUBLIC_FIELDS =
  "name title role accessRole email phone bio team isActive createdAt";

const MIN_PASSWORD = 6;

// Shape returned to the client after login / profile changes.
const toClientUser = async (userDoc) => {
  const user = await User.findById(userDoc._id)
    .select("-password -tasks")
    .populate("team", "name manager")
    .lean();
  user.accessRole = user.accessRole || (user.isAdmin ? "admin" : "staff");
  user.isAdmin = user.accessRole === "admin";
  return user;
};

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const resolveTeam = async (team) => {
  if (!team) return null;
  if (!isValidId(team) || !(await Team.exists({ _id: team }))) {
    throw Object.assign(new Error("Selected team does not exist."), {
      statusCode: 400,
    });
  }
  return team;
};

// POST - login user
const loginUser = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email: String(email || "").toLowerCase() });

  if (!user || !(await user.matchPassword(password || ""))) {
    return res
      .status(401)
      .json({ status: false, message: "Invalid email or password." });
  }

  if (!user.isActive) {
    return res.status(401).json({
      status: false,
      message: "User account has been deactivated, contact the administrator",
    });
  }

  createJWT(res, user._id);
  res.status(200).json(await toClientUser(user));
});

// POST - create a user. Admins: any role. Managers: staff only, placed in
// their own team unless they choose none.
const registerUser = asyncHandler(async (req, res) => {
  const { name, email, password, role, title, phone, bio } = req.body;
  let { accessRole, team } = req.body;
  const byManager = req.user.accessRole === "manager";
  if (byManager) {
    if (accessRole && accessRole !== "staff") {
      return res.status(403).json({
        status: false,
        message: "Managers can only create staff accounts.",
      });
    }
    accessRole = "staff";
    if (team === undefined) team = req.user.managedTeamId || null;
    else if (team && String(team) !== String(req.user.managedTeamId)) {
      return res.status(403).json({
        status: false,
        message: "You can only add people to your own team.",
      });
    }
  }

  if (!name || !email || !title || !role) {
    return res.status(400).json({
      status: false,
      message: "Name, email, title and role are required.",
    });
  }
  if (!password || String(password).length < MIN_PASSWORD) {
    return res.status(400).json({
      status: false,
      message: `Password must be at least ${MIN_PASSWORD} characters.`,
    });
  }
  if (accessRole && !ACCESS_ROLES.includes(accessRole)) {
    return res.status(400).json({ status: false, message: "Invalid role." });
  }

  const normalizedEmail = String(email).toLowerCase().trim();
  if (await User.exists({ email: normalizedEmail })) {
    return res
      .status(400)
      .json({ status: false, message: "Email address already exists" });
  }

  const user = await User.create({
    name,
    email: normalizedEmail,
    password,
    role,
    title,
    accessRole: accessRole || "staff",
    team: await resolveTeam(team),
    phone: phone || "",
    bio: bio || "",
  });

  // Welcome email (the password is never emailed; the admin shares it).
  sendMail({
    to: user.email,
    subject: "Your Itqan TS account",
    html: layout(
      `Welcome, ${user.name}`,
      `An account has been created for you on Itqan TS.\nSign in with this email address (${user.email}) and the password your administrator gives you, then change it from your profile menu.`,
      "/log-in"
    ),
  }).catch(() => {});

  res.status(201).json({
    status: true,
    message: "New user added successfully.",
    user: await toClientUser(user),
  });
});

// POST - logout user / clear cookie
const logoutUser = (req, res) => {
  res.cookie("token", "", {
    ...authCookieOptions(),
    expires: new Date(0),
  });
  res.status(200).json({ message: "Logged out successfully" });
};

// GET - current user
const getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.userId);
  if (!user) return res.status(404).json({ status: false, message: "Not found" });
  res.status(200).json(await toClientUser(user));
});

// GET - users list. Admin and manager: everyone. With scope=assignable a
// manager gets only their own team (the people they may assign tasks to).
const getTeamList = asyncHandler(async (req, res) => {
  const { search, accessRole, scope } = req.query;
  const query = {};

  if (req.user.accessRole === "manager" && scope === "assignable") {
    query._id = { $in: req.user.managedMemberIds };
  }
  if (accessRole) query.accessRole = accessRole;

  if (search) {
    const re = { $regex: search, $options: "i" };
    query.$or = [{ title: re }, { name: re }, { role: re }, { email: re }];
  }

  const users = await User.find(query)
    .select(PUBLIC_FIELDS)
    .populate("team", "name")
    .sort({ name: 1 });

  res.status(200).json(users);
});

// GET - user notifications
const getNotificationsList = asyncHandler(async (req, res) => {
  const { userId } = req.user;

  const notice = await Notice.find({
    team: userId,
    isRead: { $nin: [userId] },
  })
    .populate("task", "title")
    .sort({ _id: -1 });

  res.status(200).json(notice);
});

// Progress = accepted tasks / assigned tasks (trashed tasks excluded).
export const progressFor = (tasks) => {
  const counts = {
    total: tasks.length,
    pendingReview: 0,
    todo: 0,
    inProgress: 0,
    awaitingAcceptance: 0,
    accepted: 0,
  };
  for (const t of tasks) {
    if (t.approval?.status && t.approval.status !== "approved") {
      counts.pendingReview++;
    } else if (t.acceptance?.status === "accepted") {
      counts.accepted++;
    } else if (t.stage === "completed") {
      counts.awaitingAcceptance++;
    } else if (t.stage === "in progress") {
      counts.inProgress++;
    } else {
      counts.todo++;
    }
  }
  counts.percent = counts.total
    ? Math.round((counts.accepted / counts.total) * 1000) / 10
    : 0;
  return counts;
};

// GET - per-user task progress. Admin: everyone; manager: own team.
const getUserTaskStatus = asyncHandler(async (req, res) => {
  const userQuery = { accessRole: { $in: ["staff", "manager"] } };
  if (req.user.accessRole === "manager") {
    userQuery._id = { $in: req.user.managedMemberIds };
  }

  const users = await User.find(userQuery)
    .select("name title role accessRole isActive")
    .sort({ name: 1 })
    .lean();

  const tasks = await Task.find({
    isTrashed: false,
    team: { $in: users.map((u) => u._id) },
  })
    .select("team stage approval acceptance")
    .lean();

  const result = users.map((u) => {
    const mine = tasks.filter((t) => t.team.some((m) => String(m) === String(u._id)));
    return { ...u, progress: progressFor(mine) };
  });

  res.status(200).json(result);
});

// PUT - mark notifications read
const markNotificationRead = asyncHandler(async (req, res) => {
  const { userId } = req.user;
  const { isReadType, id } = req.query;

  if (isReadType === "all") {
    await Notice.updateMany(
      { team: userId, isRead: { $nin: [userId] } },
      { $push: { isRead: userId } }
    );
  } else if (isValidId(id)) {
    await Notice.findOneAndUpdate(
      { _id: id, team: userId, isRead: { $nin: [userId] } },
      { $push: { isRead: userId } }
    );
  }
  res.status(200).json({ status: true, message: "Done" });
});

// PUT - update a profile. Anyone may edit their own name/title/phone/bio.
// An admin may edit anyone and change email, job role, access role and team.
// A manager may do the same for staff accounts, but keeps them staff and can
// only move them into their own team or out of a team.
const updateUserProfile = asyncHandler(async (req, res) => {
  const { userId, isAdmin } = req.user;
  const isManager = req.user.accessRole === "manager";
  const targetId = (isAdmin || isManager) && req.body._id ? req.body._id : userId;

  if (!isValidId(targetId)) {
    return res.status(400).json({ status: false, message: "Invalid user." });
  }

  const user = await User.findById(targetId);
  if (!user) {
    return res.status(404).json({ status: false, message: "User not found" });
  }

  const editingOther = String(user._id) !== userId;
  if (isManager && editingOther && user.accessRole !== "staff") {
    return res.status(403).json({
      status: false,
      message: "Managers can only edit staff accounts.",
    });
  }
  // Admins edit everything; managers edit the staff they manage here.
  const fullEdit = isAdmin || (isManager && editingOther);

  const { name, title, phone, bio, role, accessRole, team } = req.body;
  if (name) user.name = name;
  if (title) user.title = title;
  if (phone !== undefined) user.phone = phone;
  if (bio !== undefined) user.bio = bio;

  if (fullEdit) {
    // Only an admin (or a manager, for staff) can change an email address,
    // which is also the login.
    if (req.body.email !== undefined) {
      const email = String(req.body.email).toLowerCase().trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ status: false, message: "Enter a valid email address." });
      }
      if (email !== user.email) {
        if (await User.exists({ email, _id: { $ne: user._id } })) {
          return res.status(400).json({ status: false, message: "Another user already has this email address." });
        }
        user.email = email;
      }
    }
    if (role) user.role = role;
    if (accessRole && !isAdmin && accessRole !== "staff") {
      return res.status(403).json({
        status: false,
        message: "Managers can only keep users as staff.",
      });
    }
    if (accessRole) {
      if (!ACCESS_ROLES.includes(accessRole)) {
        return res.status(400).json({ status: false, message: "Invalid role." });
      }
      if (String(user._id) === userId && accessRole !== "admin") {
        return res.status(400).json({
          status: false,
          message: "You cannot remove your own admin role.",
        });
      }
      user.accessRole = accessRole;
    }
    if (team !== undefined) {
      const same = String(team || "") === String(user.team || "");
      const own = !team || String(team) === String(req.user.managedTeamId);
      if (!isAdmin && !same && !own) {
        return res.status(403).json({
          status: false,
          message: "You can only move people into your own team.",
        });
      }
      user.team = await resolveTeam(team);
    }
  }

  await user.save();

  // A user who is no longer a manager cannot keep managing a team.
  if (user.accessRole !== "manager") {
    await Team.updateMany({ manager: user._id }, { $set: { manager: null } });
  }

  res.status(200).json({
    status: true,
    message: "Profile updated successfully.",
    user: await toClientUser(user),
  });
});

// PUT - activate/deactivate user (admin; manager for staff)
const activateUserProfile = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (id === req.user.userId) {
    return res.status(400).json({
      status: false,
      message: "You cannot deactivate your own account.",
    });
  }

  const user = isValidId(id) ? await User.findById(id) : null;
  if (!user) {
    return res.status(404).json({ status: false, message: "User not found" });
  }

  if (req.user.accessRole === "manager" && user.accessRole !== "staff") {
    return res.status(403).json({
      status: false,
      message: "Managers can only enable or disable staff accounts.",
    });
  }

  user.isActive = Boolean(req.body.isActive);
  await user.save();

  res.status(200).json({
    status: true,
    message: `User account has been ${user.isActive ? "activated" : "disabled"}`,
  });
});

// PUT - change own password
const changeUserPassword = asyncHandler(async (req, res) => {
  const { password } = req.body;

  if (!password || String(password).length < MIN_PASSWORD) {
    return res.status(400).json({
      status: false,
      message: `Password must be at least ${MIN_PASSWORD} characters.`,
    });
  }

  const user = await User.findById(req.user.userId);
  if (!user) {
    return res.status(404).json({ status: false, message: "User not found" });
  }

  user.password = password;
  await user.save();

  res.status(200).json({ status: true, message: "Password changed successfully." });
});

// DELETE - delete user account (admin; manager for staff)
const deleteUserProfile = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (id === req.user.userId) {
    return res.status(400).json({
      status: false,
      message: "You cannot delete your own account.",
    });
  }
  if (!isValidId(id)) {
    return res.status(400).json({ status: false, message: "Invalid user." });
  }

  const target = await User.findById(id).select("accessRole");
  if (!target) {
    return res.status(404).json({ status: false, message: "User not found" });
  }
  if (req.user.accessRole === "manager" && target.accessRole !== "staff") {
    return res.status(403).json({
      status: false,
      message: "Managers can only delete staff accounts.",
    });
  }

  await User.findByIdAndDelete(id);
  await Team.updateMany({ manager: id }, { $set: { manager: null } });
  await Task.updateMany({ team: id }, { $pull: { team: id } });
  // Payslips in past runs keep their copy of the name; the profile goes.
  await PayProfile.deleteOne({ user: id });

  res.status(200).json({ status: true, message: "User deleted successfully" });
});

export {
  activateUserProfile,
  changeUserPassword,
  deleteUserProfile,
  getMe,
  getNotificationsList,
  getTeamList,
  getUserTaskStatus,
  loginUser,
  logoutUser,
  markNotificationRead,
  registerUser,
  updateUserProfile,
};
