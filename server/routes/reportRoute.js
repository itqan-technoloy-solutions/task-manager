import express from "express";
import { getSummary } from "../controllers/reportController.js";
import { protectRoute, requireRole } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/summary", protectRoute, requireRole("admin", "manager", "finance"), getSummary);

export default router;
