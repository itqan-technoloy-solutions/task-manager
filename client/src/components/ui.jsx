// Small building blocks shared by the projects, clients, finance, reports and
// messages pages.
import clsx from "clsx";
import Button from "./Button";

export const inputClass =
  "w-full bg-transparent border border-gray-300 rounded px-3 py-2 outline-none focus:ring-2 ring-blue-300";

export const Field = ({ label, children, hint, className }) => (
  <label className={clsx("flex flex-col gap-1 w-full", className)}>
    <span className='text-sm text-gray-700'>{label}</span>
    {children}
    {hint && <span className='text-xs text-gray-500'>{hint}</span>}
  </label>
);

export const FormButtons = ({ onCancel, busy, submitLabel = "Save" }) => (
  <div className='flex flex-row-reverse gap-3 pt-2'>
    <Button
      type='submit'
      label={busy ? "Saving..." : submitLabel}
      disabled={busy}
      className='bg-blue-600 px-8 text-sm font-semibold text-white hover:bg-blue-700'
    />
    <Button
      label='Cancel'
      onClick={onCancel}
      className='px-5 text-sm font-semibold text-gray-900 border'
    />
  </div>
);

export const percentColor = (p) =>
  p >= 80 ? "bg-emerald-600" : p >= 50 ? "bg-amber-500" : "bg-rose-600";

export const ProgressBar = ({ percent = 0, className, showLabel = true }) => (
  <div className={clsx("flex items-center gap-2", className)}>
    <div className='flex-1 min-w-[4rem] h-2 rounded-full bg-gray-200 overflow-hidden'>
      <div
        className={clsx("h-full", percentColor(percent))}
        style={{ width: `${Math.min(100, percent)}%` }}
      />
    </div>
    {showLabel && (
      <span className='text-sm font-semibold text-gray-800 w-12 text-right'>
        {percent}%
      </span>
    )}
  </div>
);

export const StatCard = ({ label, value, tone = "text-gray-900", sub }) => (
  <div className='bg-white dark:bg-[#1f1f1f] p-4 shadow-md rounded-md'>
    <p className='text-sm text-gray-500'>{label}</p>
    <p className={clsx("text-2xl font-semibold", tone)}>{value}</p>
    {sub && <p className='text-xs text-gray-500 mt-1'>{sub}</p>}
  </div>
);

export const Panel = ({ title, children, actions, className }) => (
  <section className={clsx("bg-white dark:bg-[#1f1f1f] shadow-md rounded p-4", className)}>
    {(title || actions) && (
      <div className='flex items-center justify-between gap-3 mb-3'>
        {title && <h3 className='text-lg font-semibold text-gray-800'>{title}</h3>}
        {actions}
      </div>
    )}
    {children}
  </section>
);

export const Empty = ({ children }) => (
  <p className='py-10 text-center text-gray-500'>{children}</p>
);

export const STATUS_STYLES = {
  planning: "bg-gray-100 text-gray-700",
  active: "bg-sky-100 text-sky-800",
  "on hold": "bg-amber-100 text-amber-800",
  completed: "bg-emerald-100 text-emerald-700",
};

export const StatusBadge = ({ status }) => (
  <span
    className={clsx(
      "px-2 py-0.5 rounded-full text-xs font-semibold capitalize",
      STATUS_STYLES[status] || STATUS_STYLES.planning
    )}
  >
    {status}
  </span>
);

const moneyFormat = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});
export const money = (n) => moneyFormat.format(Number(n) || 0);

export const toDateInput = (d) => (d ? new Date(d).toISOString().slice(0, 10) : "");

export const errorText = (err) =>
  err?.data?.message || err?.error || "Something went wrong.";
