import clsx from "clsx";
import moment from "moment";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Button, Loading, Title, UserInfo } from "../components";
import ReviewDialog from "../components/ReviewDialog";
import { useGetAllTaskQuery } from "../redux/slices/api/taskApiSlice";
import { BGS, PRIOTITYSTYELS } from "../utils";

const QUEUES = [
  {
    key: "pending",
    title: "Waiting for approval",
    help: "Tasks created by managers. Staff cannot start them until you approve.",
    actions: [
      { action: "approve", label: "Approve", className: "text-emerald-700" },
      { action: "reject", label: "Reject", className: "text-rose-700" },
    ],
  },
  {
    key: "awaiting",
    title: "Waiting for acceptance",
    help: "Work marked completed by staff. It counts as done once you accept it.",
    actions: [
      { action: "accept", label: "Accept", className: "text-emerald-700" },
      { action: "return", label: "Return", className: "text-orange-700" },
    ],
  },
];

const Queue = ({ queue, onAction }) => {
  const { data, isLoading } = useGetAllTaskQuery({ review: queue.key });
  const tasks = data?.tasks || [];

  return (
    <section className='bg-white dark:bg-[#1f1f1f] px-2 md:px-4 py-4 shadow-md rounded'>
      <div className='flex items-baseline gap-3'>
        <h3 className='text-lg font-semibold text-gray-800'>{queue.title}</h3>
        <span className='px-2 rounded-full bg-gray-100 text-sm text-gray-700'>
          {tasks.length}
        </span>
      </div>
      <p className='text-sm text-gray-500 mb-3'>{queue.help}</p>

      {isLoading ? (
        <Loading />
      ) : tasks.length === 0 ? (
        <p className='py-6 text-center text-gray-400'>Nothing waiting.</p>
      ) : (
        <div className='overflow-x-auto'>
          <table className='w-full'>
            <thead className='border-b border-gray-300 text-left text-black'>
              <tr>
                <th className='py-2'>Task</th>
                <th className='py-2'>Priority</th>
                <th className='py-2'>Created by</th>
                <th className='py-2'>Assigned to</th>
                <th className='py-2'>Updated</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {tasks.map((task) => (
                <tr
                  key={task._id}
                  className='border-b border-gray-200 text-gray-600 hover:bg-gray-300/10'
                >
                  <td className='py-2 pr-2'>
                    <Link
                      to={`/task/${task._id}`}
                      className='text-black hover:underline line-clamp-2'
                    >
                      {task.title}
                    </Link>
                  </td>
                  <td className={clsx("py-2 capitalize", PRIOTITYSTYELS[task.priority])}>
                    {task.priority}
                  </td>
                  <td className='py-2'>{task.createdBy?.name || "—"}</td>
                  <td className='py-2'>
                    <div className='flex'>
                      {task.team?.map((m, i) => (
                        <div
                          key={m._id}
                          className={clsx(
                            "w-7 h-7 rounded-full text-white flex items-center justify-center text-sm -mr-1",
                            BGS[i % BGS.length]
                          )}
                        >
                          <UserInfo user={m} />
                        </div>
                      ))}
                    </div>
                  </td>
                  <td className='py-2 text-sm'>{moment(task.updatedAt).fromNow()}</td>
                  <td className='py-2'>
                    <div className='flex gap-3 justify-end'>
                      {queue.actions.map((a) => (
                        <Button
                          key={a.action}
                          label={a.label}
                          onClick={() => onAction(task, a.action)}
                          className={clsx("font-semibold sm:px-0", a.className)}
                        />
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};

const Reviews = () => {
  const [selected, setSelected] = useState({ task: null, action: null });
  const [open, setOpen] = useState(false);

  const onAction = (task, action) => {
    setSelected({ task, action });
    setOpen(true);
  };

  return (
    <div className='w-full flex flex-col gap-6'>
      <Title title='Reviews' />
      {QUEUES.map((q) => (
        <Queue key={q.key} queue={q} onAction={onAction} />
      ))}
      <ReviewDialog
        open={open}
        setOpen={setOpen}
        task={selected.task}
        action={selected.action}
      />
    </div>
  );
};

export default Reviews;
