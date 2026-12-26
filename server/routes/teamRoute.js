import express from "express";
import {
  createTeam,
  deleteTeam,
  getTeams,
  updateTeam,
} from "../controllers/teamController.js";
import { protectRoute, requireRole } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/", protectRoute, getTeams);
// Admins manage every team. A manager may create one team (which they lead)
// and edit or delete only that team; the controller checks the details.
const canManage = requireRole("admin", "manager");
router.post("/", protectRoute, canManage, createTeam);
router.put("/:id", protectRoute, canManage, updateTeam);
router.delete("/:id", protectRoute, canManage, deleteTeam);

export default router;
