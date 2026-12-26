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
  protectRoute,
  requireRole,
} from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/login", loginUser);
router.post("/logout", logoutUser);
// Admins create any account; managers create staff accounts only.
router.post("/register", protectRoute, requireRole("admin", "manager"), registerUser);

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

// Admins: any user. Managers: staff accounts only (checked in the controller).
router
  .route("/:id")
  .put(protectRoute, requireRole("admin", "manager"), activateUserProfile)
  .delete(protectRoute, requireRole("admin", "manager"), deleteUserProfile);

export default router;
