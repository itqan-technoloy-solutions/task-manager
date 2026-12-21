import React from "react";
import clsx from "clsx";

const Textbox = React.forwardRef(
  (
    { type, placeholder, label, className, labelClass, register, name, error },
    ref
  ) => {
    return (
      <div className='w-full flex flex-col gap-1'>
        {label && (
          <span
            htmlFor={name}
            className={clsx("text-[13px] font-medium text-slate-700 dark:text-slate-300", labelClass)}
          >
            {label}
          </span>
        )}

        <div>
          <input
            type={type || "text"}
            name={name}
            placeholder={placeholder}
            ref={ref}
            className={clsx(
              "bg-card px-3.5 py-2.5 border border-line rounded-xl placeholder-slate-400 text-slate-900 dark:text-white outline-none text-sm transition focus:border-blue-400 focus:ring-4 focus:ring-blue-500/10",
              className
            )}
            {...register}
            aria-invalid={error ? "true" : "false"}
          />
        </div>
        {error && (
          <span className='text-xs text-rose-500 mt-0.5'>{error}</span>
        )}
      </div>
    );
  }
);

export default Textbox;
