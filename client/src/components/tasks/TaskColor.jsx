import clsx from "clsx";
import React from "react";

const TaskColor = ({ className }) => {
  return <div className={clsx("w-2.5 h-2.5 rounded-full", className)} />;
};

export default TaskColor;
