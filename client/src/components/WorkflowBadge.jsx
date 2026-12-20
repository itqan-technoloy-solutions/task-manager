import clsx from "clsx";
import { workflowState } from "../utils/roles";

const WorkflowBadge = ({ task, className }) => {
  const state = workflowState(task);
  if (!state) return null;
  return (
    <span
      className={clsx(
        "px-2 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap",
        state.style,
        className
      )}
    >
      {state.label}
    </span>
  );
};

export default WorkflowBadge;
