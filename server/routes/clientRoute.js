import express from "express";
import {
  createClient,
  deleteClient,
  getClients,
  updateClient,
} from "../controllers/clientController.js";
import { protectRoute, requireRole } from "../middleware/authMiddleware.js";

const router = express.Router();
router.use(protectRoute, requireRole("admin", "finance"));

router.get("/", getClients);
router.post("/", createClient);
router.put("/:id", updateClient);
router.delete("/:id", deleteClient);

export default router;
