import express from "express";
import {
  createTeam,
  deleteTeam,
  getTeams,
  updateTeam,
} from "../controllers/teamController.js";
import { isAdminRoute, protectRoute } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/", protectRoute, getTeams);
router.post("/", protectRoute, isAdminRoute, createTeam);
router.put("/:id", protectRoute, isAdminRoute, updateTeam);
router.delete("/:id", protectRoute, isAdminRoute, deleteTeam);

export default router;
