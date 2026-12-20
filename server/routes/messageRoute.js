import express from "express";
import {
  broadcast,
  deleteMessage,
  getContacts,
  getMessages,
  getUnreadCount,
  markRead,
  sendMessage,
} from "../controllers/messageController.js";
import { protectRoute, requireRole } from "../middleware/authMiddleware.js";

const router = express.Router();
router.use(protectRoute);

router.get("/", getMessages);
router.get("/unread-count", getUnreadCount);
router.get("/contacts", getContacts);
router.post("/", sendMessage);
router.post("/broadcast", requireRole("admin", "manager"), broadcast);
router.put("/:id/read", markRead);
router.delete("/:id", deleteMessage);

export default router;
