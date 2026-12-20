import express from "express";
import {
  createProject,
  deleteProject,
  getProject,
  getProjects,
  updateProject,
} from "../controllers/projectController.js";
import { isAdminRoute, protectRoute } from "../middleware/authMiddleware.js";

const router = express.Router();
router.use(protectRoute);

// Everyone may list the projects they can see; only an admin changes them.
router.get("/", getProjects);
router.get("/:id", getProject);
router.post("/", isAdminRoute, createProject);
router.put("/:id", isAdminRoute, updateProject);
router.delete("/:id", isAdminRoute, deleteProject);

export default router;
