import asyncHandler from "express-async-handler";
import Message from "../models/messageModel.js";
import User from "../models/userModel.js";
import { isValidId } from "../utils/access.js";
import { layout, mailEnabled, sendMail } from "../utils/mail.js";

const fail = (res, code, message) => res.status(code).json({ status: false, message });
const MAX_LENGTH = 5000;

const checkBody = ({ content, subject }) => {
  if (!content?.trim()) return "Message cannot be empty.";
  if (content.length > MAX_LENGTH) return `Message is too long (max ${MAX_LENGTH} characters).`;
  if (subject && subject.length > 200) return "Subject is too long.";
  return null;
};

const emailMessage = async (sender, recipients, subject, content) =>
  sendMail({
    to: recipients.map((r) => r.email),
    subject: subject || `New message from ${sender.name}`,
    html: layout(`Message from ${sender.name}`, content, "/messages"),
  });

// GET - inbox or sent box
const getMessages = asyncHandler(async (req, res) => {
  const box = req.query.box === "sent" ? "sent" : "inbox";
  const query = box === "sent" ? { sender: req.user.userId } : { receiver: req.user.userId };

  const messages = await Message.find(query)
    .populate("sender", "name title")
    .populate("receiver", "name title")
    .sort({ createdAt: -1 })
    .limit(200)
    .lean();

  res.status(200).json({ messages, mailEnabled: mailEnabled() });
});

// GET - number of unread messages
const getUnreadCount = asyncHandler(async (req, res) => {
  const count = await Message.countDocuments({ receiver: req.user.userId, readAt: null });
  res.status(200).json({ count });
});

// GET - people the user can message: any other active user.
const getContacts = asyncHandler(async (req, res) => {
  const users = await User.find({ isActive: true, _id: { $ne: req.user.userId } })
    .select("name title accessRole")
    .sort({ name: 1 })
    .lean();
  res.status(200).json(users);
});

// POST - direct message
const sendMessage = asyncHandler(async (req, res) => {
  const { receiver, subject = "", content, sendEmail } = req.body;
  const error = checkBody(req.body);
  if (error) return fail(res, 400, error);
  if (!isValidId(receiver) || receiver === req.user.userId) return fail(res, 400, "Choose a recipient.");

  const to = await User.findOne({ _id: receiver, isActive: true }).select("name email");
  if (!to) return fail(res, 404, "Recipient not found.");
  const sender = await User.findById(req.user.userId).select("name");

  let emailed = false;
  if (sendEmail) emailed = (await emailMessage(sender, [to], subject, content)).sent;

  await Message.create({ sender: req.user.userId, receiver, subject, content, emailed });

  res.status(201).json({
    status: true,
    message: sendEmail && !emailed ? "Message sent (email could not be sent)." : "Message sent.",
  });
});

// POST - message to many. Admin: everyone or one role. Manager: own team.
const broadcast = asyncHandler(async (req, res) => {
  const { subject = "", content, sendEmail, accessRole } = req.body;
  const error = checkBody(req.body);
  if (error) return fail(res, 400, error);

  const query = { isActive: true, _id: { $ne: req.user.userId } };
  if (req.user.accessRole === "manager") {
    query._id = { $in: req.user.managedMemberIds.filter((id) => id !== req.user.userId) };
  } else if (accessRole) {
    query.accessRole = accessRole;
  }

  const recipients = await User.find(query).select("name email");
  if (!recipients.length) return fail(res, 400, "There is no one to send this to.");
  const sender = await User.findById(req.user.userId).select("name");

  let emailed = false;
  if (sendEmail) emailed = (await emailMessage(sender, recipients, subject, content)).sent;

  await Message.insertMany(
    recipients.map((r) => ({
      sender: req.user.userId,
      receiver: r._id,
      subject,
      content,
      isBroadcast: true,
      emailed,
    }))
  );

  res.status(201).json({
    status: true,
    message: `Sent to ${recipients.length} ${recipients.length === 1 ? "person" : "people"}${
      sendEmail && !emailed ? " (email could not be sent)" : ""
    }.`,
  });
});

// PUT - mark one (or all, id = "all") as read
const markRead = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const query = { receiver: req.user.userId, readAt: null };
  if (id !== "all") {
    if (!isValidId(id)) return fail(res, 400, "Invalid message.");
    query._id = id;
  }
  await Message.updateMany(query, { $set: { readAt: new Date() } });
  res.status(200).json({ status: true });
});

// DELETE - the receiver or sender can delete a message
const deleteMessage = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidId(id)) return fail(res, 400, "Invalid message.");
  const result = await Message.deleteOne({
    _id: id,
    $or: [{ receiver: req.user.userId }, { sender: req.user.userId }],
  });
  if (!result.deletedCount) return fail(res, 404, "Message not found.");
  res.status(200).json({ status: true, message: "Message deleted." });
});

export {
  broadcast,
  deleteMessage,
  getContacts,
  getMessages,
  getUnreadCount,
  markRead,
  sendMessage,
};
