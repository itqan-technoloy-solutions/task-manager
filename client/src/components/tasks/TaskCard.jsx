import clsx from "clsx";
import React, { useState } from "react";
import { IoMdAdd } from "react-icons/io";
import {
  MdKeyboardArrowDown,
  MdKeyboardArrowUp,
  MdKeyboardDoubleArrowUp,
} from "react-icons/md";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";

import {
  BGS,
  PRIOTITYSTYELS,
  TASK_TYPE,
  formatDate,
} from "../../utils/index.js";
import UserInfo from "../UserInfo.jsx";
import WorkflowBadge from "../WorkflowBadge.jsx";
import { isAdmin, isManager } from "../../utils/roles.js";
import { AddSubTask, TaskAssets, TaskColor, TaskDialog } from "./index";

const ICONS = {
  critical: <MdKeyboardDoubleArrowUp />,
  high: <MdKeyboardDoubleArrowUp />,
  medium: <MdKeyboardArrowUp />,
  low: <MdKeyboardArrowDown />,
};

const TaskCard = ({ task }) => {
  const { user } = useSelector((state) => state.auth);
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className='card card-hover group w-full h-fit p-4 flex flex-col gap-3'>
        <div className='w-full flex items-center justify-between'>
          <span
            className={clsx(
              "chip bg-slate-100 dark:bg-white/5 capitalize",
              PRIOTITYSTYELS[task?.priority]
            )}
          >
            <span className='text-sm'>{ICONS[task?.priority]}</span>
            {task?.priority}
          </span>
          <TaskDialog task={task} />
        </div>

        <div>
          <Link to={`/task/${task._id}`} className='flex items-start gap-2'>
            <TaskColor className={clsx("mt-1.5 shrink-0", TASK_TYPE[task.stage])} />
            <h4 className='font-semibold leading-snug line-clamp-2 text-slate-900 dark:text-white group-hover:text-blue-600 transition'>
              {task?.title}
            </h4>
          </Link>
          <div className='flex flex-wrap items-center gap-x-2 gap-y-1 mt-2 text-xs text-slate-500'>
            <span>{formatDate(new Date(task?.date))}</span>
            {task?.dueDate && (
              <>
                <span className='text-slate-300'>•</span>
                <span>Due {formatDate(new Date(task.dueDate))}</span>
              </>
            )}
            <WorkflowBadge task={task} />
          </div>
        </div>

        {task?.subTasks?.length > 0 && (
          <div className='rounded-xl bg-slate-50 dark:bg-white/[0.03] px-3 py-2 flex items-center justify-between gap-2'>
            <span className='text-sm text-slate-700 line-clamp-1'>{task?.subTasks[0].title}</span>
            {task?.subTasks[0]?.tag && (
              <span className='chip bg-blue-500/10 text-blue-600 shrink-0'>{task?.subTasks[0]?.tag}</span>
            )}
          </div>
        )}

        <div className='flex items-center justify-between pt-3 border-t border-line'>
          <TaskAssets
            activities={task?.activities?.length}
            subTasks={task?.subTasks}
            assets={task?.assets?.length}
          />

          <div className='flex items-center gap-2'>
            {(isAdmin(user) || isManager(user)) && (
              <button
                onClick={() => setOpen(true)}
                title='Add sub-task'
                aria-label='Add sub-task'
                className='grid place-items-center w-7 h-7 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-500/10 opacity-0 group-hover:opacity-100 focus:opacity-100 transition'
              >
                <IoMdAdd />
              </button>
            )}
            <div className='flex -space-x-2'>
              {task?.team?.length > 0 &&
                task?.team?.map((m, index) => (
                  <div
                    key={index}
                    className={clsx(
                      "w-7 h-7 rounded-full ring-2 ring-white dark:ring-[#111625] text-white flex items-center justify-center text-[11px] font-semibold",
                      BGS[index % BGS?.length]
                    )}
                  >
                    <UserInfo user={m} />
                  </div>
                ))}
            </div>
          </div>
        </div>
      </div>

      <AddSubTask open={open} setOpen={setOpen} id={task._id} />
    </>
  );
};

export default TaskCard;
