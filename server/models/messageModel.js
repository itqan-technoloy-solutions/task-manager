import mongoose, { Schema } from "mongoose";

// A broadcast is stored as one message per recipient (isBroadcast: true),
// so read state is per person.
const messageSchema = new Schema(
  {
    sender: { type: Schema.Types.ObjectId, ref: "User", required: true },
    receiver: { type: Schema.Types.ObjectId, ref: "User", required: true },
    subject: { type: String, default: "", trim: true },
    content: { type: String, required: true },
    isBroadcast: { type: Boolean, default: false },
    readAt: { type: Date, default: null },
    emailed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

messageSchema.index({ receiver: 1, createdAt: -1 });
messageSchema.index({ sender: 1, createdAt: -1 });

const Message = mongoose.model("Message", messageSchema);

export default Message;
