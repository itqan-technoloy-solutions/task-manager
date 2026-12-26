// Mirrors the server's permission rules so the UI only offers what will work.
// The server enforces every rule; these helpers only decide what to show.

export const ROLE_LABELS = {
  admin: "Admin",
  manager: "Manager",
  staff: "Staff",
  finance: "Finance",
};

export const ROLE_STYLES = {
  admin: "bg-violet-100 text-violet-700",
  manager: "bg-sky-100 text-sky-700",
  staff: "bg-gray-100 text-gray-700",
  finance: "bg-emerald-100 text-emerald-700",
};

// Users saved before roles existed only have isAdmin.
export const roleOf = (user) =>
  user?.accessRole || (user?.isAdmin ? "admin" : "staff");

export const isAdmin = (user) => roleOf(user) === "admin";
export const isManager = (user) => roleOf(user) === "manager";
export const canCreateTasks = (user) => ["admin", "manager"].includes(roleOf(user));
export const canUseTasks = (user) => roleOf(user) !== "finance";
// Admins and managers create, edit and delete projects (managers without money).
export const canManageProjects = (user) => ["admin", "manager"].includes(roleOf(user));
export const canSeeMoney = (user) => ["admin", "finance"].includes(roleOf(user));
// Admins and managers open the Users page and add people (managers: staff only).
export const canManageUsers = (user) => ["admin", "manager"].includes(roleOf(user));
// Can `viewer` edit, disable or delete `target`? Managers: staff accounts only.
export const canManageUser = (viewer, target) =>
  isAdmin(viewer) || (isManager(viewer) && roleOf(target) === "staff");

const idOf = (x) => String(x?._id ?? x);

export const isAssigned = (user, task) =>
  (task?.team || []).some((m) => idOf(m) === idOf(user));

// Can this user move the task between todo / in progress / completed?
export const canChangeStage = (user, task) => {
  if (!task || task.approval?.status !== "approved") return false;
  if (task.acceptance?.status === "accepted" && !isAdmin(user)) return false;
  return isAdmin(user) || isManager(user) || isAssigned(user, task);
};

// Can this user open the edit form for the task?
export const canEditTask = (user, task) =>
  isAdmin(user) ||
  (isManager(user) && task?.approval?.status !== "approved");

// One label + colour describing where a task is in the review workflow.
export const workflowState = (task) => {
  const approval = task?.approval?.status || "approved";
  const acceptance = task?.acceptance?.status || "none";
  if (approval === "pending")
    return { label: "Pending review", style: "bg-amber-100 text-amber-800" };
  if (approval === "rejected")
    return { label: "Rejected", style: "bg-rose-100 text-rose-700" };
  if (acceptance === "accepted")
    return { label: "Accepted", style: "bg-emerald-100 text-emerald-700" };
  if (acceptance === "awaiting")
    return { label: "Awaiting acceptance", style: "bg-sky-100 text-sky-800" };
  if (acceptance === "returned")
    return { label: "Returned", style: "bg-orange-100 text-orange-700" };
  return null;
};
