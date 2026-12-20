import clsx from "clsx";
import moment from "moment";
import { useState } from "react";
import { useSelector } from "react-redux";
import { toast } from "sonner";
import { useChangeTaskStageMutation } from "../../redux/slices/api/taskApiSlice";
import { canChangeStage, isAdmin } from "../../utils/roles";
import ReviewDialog from "../ReviewDialog";
import WorkflowBadge from "../WorkflowBadge";

const Review = ({ label, review }) =>
  review?.by ? (
    <div className='text-sm text-gray-600'>
      <span className='font-semibold'>{label}</span> by {review.by.name}{" "}
      {review.at && moment(review.at).fromNow()}
      {review.note && (
        <p className='mt-1 px-3 py-2 rounded bg-gray-50 text-gray-700 italic'>
          “{review.note}”
        </p>
      )}
    </div>
  ) : null;

const btn =
  "px-4 py-1.5 rounded text-sm font-semibold text-white disabled:opacity-50";

// Who created the task, where it is in the review workflow, and the actions
// the current user may take next.
const WorkflowPanel = ({ task }) => {
  const { user } = useSelector((state) => state.auth);
  const [dialog, setDialog] = useState({ open: false, action: null });
  const [changeStage, { isLoading }] = useChangeTaskStageMutation();

  const admin = isAdmin(user);
  const canWork = canChangeStage(user, task);
  const approval = task?.approval?.status || "approved";
  const acceptance = task?.acceptance?.status || "none";

  const openDialog = (action) => setDialog({ open: true, action });
  const move = async (stage) => {
    try {
      const res = await changeStage({ id: task._id, stage }).unwrap();
      toast.success(res?.message);
    } catch (err) {
      toast.error(err?.data?.message || err.error);
    }
  };

  return (
    <div className='p-4 rounded border border-gray-200 space-y-3'>
      <div className='flex items-center gap-3'>
        <p className='text-gray-500 font-semibold text-sm'>WORKFLOW</p>
        <WorkflowBadge task={task} />
      </div>

      {task?.createdBy?.name && (
        <p className='text-sm text-gray-600'>
          <span className='font-semibold'>Created</span> by {task.createdBy.name}
        </p>
      )}
      <Review
        label={approval === "rejected" ? "Rejected" : "Approved"}
        review={task?.approval}
      />
      {["accepted", "returned"].includes(acceptance) && (
        <Review
          label={acceptance === "returned" ? "Returned" : "Accepted"}
          review={task?.acceptance}
        />
      )}

      {approval === "pending" && !admin && (
        <p className='text-sm text-amber-700'>
          Waiting for an admin to approve before work can start.
        </p>
      )}
      {acceptance === "awaiting" && !admin && (
        <p className='text-sm text-sky-700'>
          Completed — waiting for an admin to accept the work.
        </p>
      )}

      <div className='flex flex-wrap gap-2'>
        {admin && approval === "pending" && (
          <>
            <button className={clsx(btn, "bg-emerald-600")} onClick={() => openDialog("approve")}>
              Approve
            </button>
            <button className={clsx(btn, "bg-rose-600")} onClick={() => openDialog("reject")}>
              Reject
            </button>
          </>
        )}
        {admin && acceptance === "awaiting" && (
          <>
            <button className={clsx(btn, "bg-emerald-600")} onClick={() => openDialog("accept")}>
              Accept work
            </button>
            <button className={clsx(btn, "bg-orange-600")} onClick={() => openDialog("return")}>
              Return work
            </button>
          </>
        )}
        {canWork && task.stage === "todo" && (
          <button disabled={isLoading} className={clsx(btn, "bg-yellow-600")} onClick={() => move("in progress")}>
            Start work
          </button>
        )}
        {canWork && task.stage === "in progress" && (
          <button disabled={isLoading} className={clsx(btn, "bg-green-600")} onClick={() => move("completed")}>
            Mark completed
          </button>
        )}
      </div>

      <ReviewDialog
        open={dialog.open}
        setOpen={(v) => setDialog((d) => ({ ...d, open: v }))}
        task={task}
        action={dialog.action}
      />
    </div>
  );
};

export default WorkflowPanel;
