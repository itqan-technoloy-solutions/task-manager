import express from "express";
import {
  createProject,
  deleteProject,
  getProject,
  getProjects,
  updateProject,
} from "../controllers/projectController.js";
import { protectRoute, requireRole } from "../middleware/authMiddleware.js";

const router = express.Router();
router.use(protectRoute);

// Everyone may list the projects they can see; admins and managers change them.
router.get("/", getProjects);
router.get("/:id", getProject);
const canManage = requireRole("admin", "manager");
router.post("/", canManage, createProject);
router.put("/:id", canManage, updateProject);
router.delete("/:id", canManage, deleteProject);

export default router;
