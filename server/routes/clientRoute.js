import express from "express";
import {
  createClient,
  deleteClient,
  getClients,
  updateClient,
} from "../controllers/clientController.js";
import { protectRoute, requireRole } from "../middleware/authMiddleware.js";

const router = express.Router();
// Managers may read the client list (to link projects); only admin and
// finance change clients.
router.use(protectRoute);
router.get("/", requireRole("admin", "finance", "manager"), getClients);
router.use(requireRole("admin", "finance"));

router.post("/", createClient);
router.put("/:id", updateClient);
router.delete("/:id", deleteClient);

export default router;
