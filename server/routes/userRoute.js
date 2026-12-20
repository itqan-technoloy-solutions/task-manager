import express from "express";
import {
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
} from "../controllers/userController.js";
import {
  isAdminRoute,
  protectRoute,
  requireRole,
} from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/login", loginUser);
router.post("/logout", logoutUser);
// Only an admin can create accounts (this used to be public).
router.post("/register", protectRoute, isAdminRoute, registerUser);

router.get("/me", protectRoute, getMe);
router.get(
  "/get-team",
  protectRoute,
  requireRole("admin", "manager"),
  getTeamList
);
router.get("/notifications", protectRoute, getNotificationsList);
router.get(
  "/get-status",
  protectRoute,
  requireRole("admin", "manager"),
  getUserTaskStatus
);

router.put("/profile", protectRoute, updateUserProfile);
router.put("/read-noti", protectRoute, markNotificationRead);
router.put("/change-password", protectRoute, changeUserPassword);

// ADMIN ONLY
router
  .route("/:id")
  .put(protectRoute, isAdminRoute, activateUserProfile)
  .delete(protectRoute, isAdminRoute, deleteUserProfile);

export default router;
