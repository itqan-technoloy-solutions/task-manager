import { Dialog } from "@headlessui/react";
import clsx from "clsx";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  useAcceptTaskMutation,
  useReviewTaskMutation,
} from "../redux/slices/api/taskApiSlice";
import Button from "./Button";
import ModalWrapper from "./ModalWrapper";

// action: "approve" | "reject" (before work) or "accept" | "return" (after work)
const COPY = {
  approve: {
    title: "Approve task",
    help: "The assignees will be notified and can start working.",
    button: "Approve",
    color: "bg-emerald-600 hover:bg-emerald-700",
    noteRequired: false,
  },
  reject: {
    title: "Reject task",
    help: "Tell the manager what to change. They can edit the task and resubmit it.",
    button: "Reject",
    color: "bg-rose-600 hover:bg-rose-700",
    noteRequired: true,
  },
  accept: {
    title: "Accept work",
    help: "The task is closed and counts as done in progress reports.",
    button: "Accept",
    color: "bg-emerald-600 hover:bg-emerald-700",
    noteRequired: false,
  },
  return: {
    title: "Return work",
    help: "The task goes back to In Progress. Explain what needs fixing.",
    button: "Return",
    color: "bg-orange-600 hover:bg-orange-700",
    noteRequired: true,
  },
};

const ReviewDialog = ({ open, setOpen, task, action, onDone = () => {} }) => {
  const [note, setNote] = useState("");
  const [review, { isLoading: reviewing }] = useReviewTaskMutation();
  const [accept, { isLoading: accepting }] = useAcceptTaskMutation();
  const copy = COPY[action] || COPY.approve;
  const busy = reviewing || accepting;

  useEffect(() => {
    if (open) setNote("");
  }, [open]);

  const submit = async () => {
    if (copy.noteRequired && !note.trim()) {
      toast.error("Please write a note.");
      return;
    }
    try {
      const call = action === "approve" || action === "reject" ? review : accept;
      const res = await call({ id: task._id, decision: action, note }).unwrap();
      toast.success(res?.message);
      setOpen(false);
      onDone();
    } catch (err) {
      toast.error(err?.data?.message || err.error || "Something went wrong.");
    }
  };

  return (
    <ModalWrapper open={open} setOpen={setOpen}>
      <Dialog.Title as='h2' className='text-lg font-semibold text-slate-900 mb-1'>
        {copy.title}
      </Dialog.Title>
      <p className='text-sm text-gray-600 mb-1 line-clamp-2'>{task?.title}</p>
      <p className='text-sm text-gray-500 mb-4'>{copy.help}</p>

      <label className='text-sm text-gray-700'>
        Note {copy.noteRequired ? "(required)" : "(optional)"}
      </label>
      <textarea
        rows={4}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        className='w-full mt-1 border border-gray-300 rounded p-2 outline-none focus:ring-2 ring-blue-300'
      />

      <div className='mt-4 flex flex-row-reverse gap-3'>
        <Button
          label={busy ? "Saving..." : copy.button}
          disabled={busy}
          onClick={submit}
          className={clsx("px-6 text-sm font-semibold text-white", copy.color)}
        />
        <Button
          label='Cancel'
          onClick={() => setOpen(false)}
          className='px-5 text-sm font-semibold text-gray-900 border'
        />
      </div>
    </ModalWrapper>
  );
};

export default ReviewDialog;
