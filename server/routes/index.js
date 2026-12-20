import express from "express";
import clientRoutes from "./clientRoute.js";
import financeRoutes from "./financeRoute.js";
import messageRoutes from "./messageRoute.js";
import payrollRoutes from "./payrollRoute.js";
import projectRoutes from "./projectRoute.js";
import reportRoutes from "./reportRoute.js";
import taskRoutes from "./taskRoute.js";
import teamRoutes from "./teamRoute.js";
import userRoutes from "./userRoute.js";

const router = express.Router();

router.use("/user", userRoutes);
router.use("/task", taskRoutes);
router.use("/team", teamRoutes);
router.use("/client", clientRoutes);
router.use("/project", projectRoutes);
router.use("/finance", financeRoutes);
router.use("/report", reportRoutes);
router.use("/message", messageRoutes);
router.use("/payroll", payrollRoutes);

export default router;
