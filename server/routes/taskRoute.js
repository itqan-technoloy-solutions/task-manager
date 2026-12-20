import express from "express";
import {
  acceptTask,
  createSubTask,
  createTask,
  dashboardStatistics,
  deleteRestoreTask,
  duplicateTask,
  getTask,
  getTasks,
  postTaskActivity,
  reviewTask,
  trashTask,
  updateSubTaskStage,
  updateTask,
  updateTaskStage,
} from "../controllers/taskController.js";
import {
  isAdminRoute,
  protectRoute,
  requireRole,
} from "../middleware/authMiddleware.js";

const router = express.Router();

// Finance users have no access to tasks.
const taskUsers = requireRole("admin", "manager", "staff");
const creators = requireRole("admin", "manager");

router.use(protectRoute);

router.post("/create", creators, createTask);
router.post("/duplicate/:id", isAdminRoute, duplicateTask);
router.post("/activity/:id", taskUsers, postTaskActivity);

router.get("/dashboard", dashboardStatistics);
router.get("/", taskUsers, getTasks);
router.get("/:id", taskUsers, getTask);

router.put("/create-subtask/:id", creators, createSubTask);
router.put("/update/:id", creators, updateTask);
router.put("/review/:id", isAdminRoute, reviewTask);
router.put("/accept/:id", isAdminRoute, acceptTask);
router.put("/change-stage/:id", taskUsers, updateTaskStage);
router.put("/change-status/:taskId/:subTaskId", taskUsers, updateSubTaskStage);
router.put("/:id", isAdminRoute, trashTask);

router.delete("/delete-restore/:id?", isAdminRoute, deleteRestoreTask);

export default router;
