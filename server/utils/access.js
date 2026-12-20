// Shared rules for which tasks and projects a user may see.
import mongoose from "mongoose";
import Task from "../models/taskModel.js";

export const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

// Mongo filter for the tasks a user may see.
export const visibilityFilter = (user) => {
  switch (user.accessRole) {
    case "admin":
      return {};
    case "manager":
      return {
        $or: [
          { createdBy: user.userId },
          { team: { $in: [...user.managedMemberIds, user.userId] } },
        ],
      };
    case "staff":
      return { team: user.userId };
    default:
      return { _id: null }; // finance: no task access
  }
};

// Mongo filter for the projects a user may see.
export const projectFilter = async (user) => {
  if (user.accessRole === "admin" || user.accessRole === "finance") return {};
  const projectIds = await Task.distinct("project", {
    $and: [{ isTrashed: false, project: { $ne: null } }, visibilityFilter(user)],
  });
  const or = [{ _id: { $in: projectIds } }];
  if (user.accessRole === "manager" && user.managedTeamId) {
    or.push({ team: user.managedTeamId });
  }
  return { $or: or };
};

// Users whose per-user progress this viewer may see (null = everyone).
export const visibleUserIds = (user) => {
  if (user.accessRole === "admin" || user.accessRole === "finance") return null;
  if (user.accessRole === "manager") return [...user.managedMemberIds, user.userId];
  return [user.userId];
};
