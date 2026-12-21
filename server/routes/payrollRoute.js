import express from "express";
import {
  createRun,
  deleteRun,
  getMyPayslips,
  getProfiles,
  getRun,
  getRuns,
  payRun,
  refreshRun,
  removeItem,
  reviewRun,
  saveProfile,
  submitRun,
  updateItem,
} from "../controllers/payrollController.js";
import { isAdminRoute, protectRoute, requireRole } from "../middleware/authMiddleware.js";

const router = express.Router();
router.use(protectRoute);

// Own payslips: everyone except managers, who see no pay information.
router.get("/my-payslips", requireRole("admin", "staff", "finance"), getMyPayslips);

// Admin and finance manage payroll; only an admin approves.
const payroll = requireRole("admin", "finance");
router.get("/profiles", payroll, getProfiles);
router.put("/profiles/:userId", payroll, saveProfile);

router.get("/runs", payroll, getRuns);
router.get("/runs/:id", payroll, getRun);
router.post("/runs", payroll, createRun);
router.post("/runs/:id/refresh", payroll, refreshRun);
router.put("/runs/:id/items/:itemId", payroll, updateItem);
router.delete("/runs/:id/items/:itemId", payroll, removeItem);
router.put("/runs/:id/submit", payroll, submitRun);
router.put("/runs/:id/review", isAdminRoute, reviewRun);
router.put("/runs/:id/pay", payroll, payRun);
router.delete("/runs/:id", payroll, deleteRun);

export default router;
