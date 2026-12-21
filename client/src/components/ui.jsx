// Small building blocks shared by the projects, clients, finance, reports and
// messages pages.
import clsx from "clsx";
import Button from "./Button";

export const inputClass =
  "w-full bg-card border border-line rounded-xl px-3 py-2 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-4 focus:ring-blue-500/10";

export const Field = ({ label, children, hint, className }) => (
  <label className={clsx("flex flex-col gap-1.5", /(^|\s)w-/.test(className || "") ? "" : "w-full", className)}>
    <span className='text-[13px] font-medium text-slate-700'>{label}</span>
    {children}
    {hint && <span className='text-xs text-slate-500'>{hint}</span>}
  </label>
);

export const FormButtons = ({ onCancel, busy, submitLabel = "Save" }) => (
  <div className='flex flex-row-reverse gap-3 pt-3'>
    <Button type='submit' label={busy ? "Saving..." : submitLabel} disabled={busy} className='btn-primary px-6' />
    <Button label='Cancel' onClick={onCancel} className='btn-ghost' />
  </div>
);

export const percentColor = (p) =>
  p >= 80 ? "bg-gradient-to-r from-emerald-400 to-emerald-600" : p >= 50 ? "bg-gradient-to-r from-amber-300 to-amber-500" : "bg-gradient-to-r from-rose-400 to-rose-600";

export const ProgressBar = ({ percent = 0, className, showLabel = true }) => (
  <div className={clsx("flex items-center gap-2", className)}>
    <div className='flex-1 min-w-[4rem] h-2 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden'>
      <div
        className={clsx("h-full rounded-full transition-all duration-700", percentColor(percent))}
        style={{ width: `${Math.min(100, percent)}%` }}
      />
    </div>
    {showLabel && (
      <span className='text-xs font-semibold tabular-nums text-slate-700 w-12 text-right'>
        {percent}%
      </span>
    )}
  </div>
);

// Tinted icon chip colours, keyed by a simple name.
export const TINTS = {
  blue: "bg-blue-500/10 text-blue-600",
  green: "bg-emerald-500/10 text-emerald-600",
  amber: "bg-amber-500/10 text-amber-600",
  rose: "bg-rose-500/10 text-rose-600",
  violet: "bg-violet-500/10 text-violet-600",
  sky: "bg-sky-500/10 text-sky-600",
  slate: "bg-slate-500/10 text-slate-600",
};

export const StatCard = ({ label, value, tone = "text-slate-900", sub, icon, tint = "blue", className }) => (
  <div className={clsx("card p-5 flex items-start justify-between gap-3", className)}>
    <div className='min-w-0'>
      <p className='text-[13px] font-medium text-slate-500'>{label}</p>
      <p className={clsx("mt-1.5 text-2xl font-bold tracking-tight tabular-nums", tone)}>{value}</p>
      {sub && <p className='text-xs text-slate-500 mt-1'>{sub}</p>}
    </div>
    {icon && <span className={clsx("grid place-items-center w-11 h-11 rounded-xl text-lg shrink-0", TINTS[tint])}>{icon}</span>}
  </div>
);

export const Panel = ({ title, children, actions, className }) => (
  <section className={clsx("card p-5", className)}>
    {(title || actions) && (
      <div className='flex items-center justify-between gap-3 mb-4'>
        {title && <h3 className='text-base font-semibold text-slate-900'>{title}</h3>}
        {actions}
      </div>
    )}
    {children}
  </section>
);

export const Empty = ({ children }) => (
  <div className='py-14 flex flex-col items-center gap-3 text-center'>
    <span className='grid place-items-center w-12 h-12 rounded-2xl bg-slate-100 dark:bg-white/5 text-slate-400 text-xl'>∅</span>
    <p className='max-w-sm text-sm text-slate-500'>{children}</p>
  </div>
);

export const STATUS_STYLES = {
  planning: "bg-slate-500/10 text-slate-600",
  active: "bg-sky-500/10 text-sky-600",
  "on hold": "bg-amber-500/10 text-amber-600",
  completed: "bg-emerald-500/10 text-emerald-600",
};

export const StatusBadge = ({ status }) => (
  <span
    className={clsx(
      "chip capitalize",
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
