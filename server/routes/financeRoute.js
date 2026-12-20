import express from "express";
import {
  createFinance,
  deleteFinance,
  getFinances,
  updateFinance,
} from "../controllers/financeController.js";
import { protectRoute, requireRole } from "../middleware/authMiddleware.js";

const router = express.Router();
router.use(protectRoute, requireRole("admin", "finance"));

router.get("/", getFinances);
router.post("/", createFinance);
router.put("/:id", updateFinance);
router.delete("/:id", deleteFinance);

export default router;
