import asyncHandler from "express-async-handler";
import jwt from "jsonwebtoken";
import Team from "../models/teamModel.js";
import User from "../models/userModel.js";

const unauthorized = (res) =>
  res
    .status(401)
    .json({ status: false, message: "Not authorized. Try login again." });

const protectRoute = asyncHandler(async (req, res, next) => {
  const token = req.cookies.token;
  if (!token) return unauthorized(res);

  let decodedToken;
  try {
    decodedToken = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return unauthorized(res);
  }

  const user = await User.findById(decodedToken.userId).select(
    "name email accessRole isAdmin isActive team"
  );
  if (!user || !user.isActive) return unauthorized(res);

  // Users created before roles existed only have isAdmin.
  const accessRole = user.accessRole || (user.isAdmin ? "admin" : "staff");

  req.user = {
    userId: String(user._id),
    name: user.name,
    email: user.email,
    accessRole,
    isAdmin: accessRole === "admin",
    team: user.team ? String(user.team) : null,
  };

  if (accessRole === "manager") {
    const managed = await Team.findOne({ manager: user._id }).select("_id");
    req.user.managedTeamId = managed ? String(managed._id) : null;
    req.user.managedMemberIds = managed
      ? (await User.find({ team: managed._id }).select("_id")).map((u) =>
          String(u._id)
        )
      : [];
  }

  next();
});

// requireRole("admin", "manager") lets either role through.
const requireRole =
  (...roles) =>
  (req, res, next) => {
    if (req.user && roles.includes(req.user.accessRole)) return next();
    return res.status(403).json({
      status: false,
      message: "You do not have permission to do this.",
    });
  };

const isAdminRoute = requireRole("admin");

export { isAdminRoute, protectRoute, requireRole };
