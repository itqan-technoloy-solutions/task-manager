import { DragDropContext, Draggable, Droppable } from "@hello-pangea/dnd";
import clsx from "clsx";
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { toast } from "sonner";
import { useChangeTaskStageMutation } from "../../redux/slices/api/taskApiSlice";
import { TASK_TYPE } from "../../utils";
import { useT } from "../../utils/i18n";
import { canChangeStage } from "../../utils/roles";
import TaskCard from "./TaskCard";

const COLUMNS = [
  { stage: "todo", key: "todo" },
  { stage: "in progress", key: "in_progress" },
  { stage: "completed", key: "completed" },
];

// Kanban board: drag a card to another column to change its stage. Cards the
// user may not move (not approved yet, accepted, not assigned) stay put.
const BoardView = ({ tasks = [] }) => {
  const t = useT();
  const { user } = useSelector((state) => state.auth);
  const [changeStage] = useChangeTaskStageMutation();
  // Local copy so a dropped card moves at once, before the server replies.
  const [items, setItems] = useState(tasks);
  useEffect(() => setItems(tasks), [tasks]);

  const onDragEnd = async ({ draggableId, source, destination }) => {
    if (!destination || destination.droppableId === source.droppableId) return;
    const stage = destination.droppableId;
    const before = items;
    setItems((list) => list.map((x) => (x._id === draggableId ? { ...x, stage } : x)));
    try {
      const res = await changeStage({ id: draggableId, stage }).unwrap();
      toast.success(res?.message);
    } catch (err) {
      setItems(before);
      toast.error(err?.data?.message || err.error || "Could not move the task.");
    }
  };

  return (
    <DragDropContext onDragEnd={onDragEnd}>
      <div className='w-full py-4 grid grid-cols-1 md:grid-cols-3 gap-4 2xl:gap-8'>
        {COLUMNS.map((col) => {
          const columnTasks = items.filter((x) => x.stage === col.stage);
          return (
            <Droppable droppableId={col.stage} key={col.stage}>
              {(provided, snapshot) => (
                <div
                  ref={provided.innerRef}
                  {...provided.droppableProps}
                  className={clsx(
                    "rounded-lg p-2 min-h-[12rem] transition-colors",
                    snapshot.isDraggingOver ? "bg-blue-100/60" : "bg-gray-200/40"
                  )}
                >
                  <div className='flex items-center gap-2 px-2 pb-3'>
                    <span className={clsx("w-3 h-3 rounded-full", TASK_TYPE[col.stage])} />
                    <span className='font-semibold text-gray-700'>{t(col.key)}</span>
                    <span className='text-sm text-gray-500'>{columnTasks.length}</span>
                  </div>
                  <div className='flex flex-col gap-3'>
                    {columnTasks.map((task, index) => (
                      <Draggable
                        key={task._id}
                        draggableId={task._id}
                        index={index}
                        isDragDisabled={!canChangeStage(user, task)}
                      >
                        {(drag, dragSnapshot) => (
                          <div
                            ref={drag.innerRef}
                            {...drag.draggableProps}
                            {...drag.dragHandleProps}
                            className={clsx(dragSnapshot.isDragging && "rotate-1 opacity-90")}
                          >
                            <TaskCard task={task} />
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>
                </div>
              )}
            </Droppable>
          );
        })}
      </div>
    </DragDropContext>
  );
};

export default BoardView;
