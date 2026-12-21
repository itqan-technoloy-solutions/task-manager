import clsx from "clsx";
import moment from "moment";
import { useEffect } from "react";
import { FaArrowDown, FaArrowUp, FaPlus, FaWallet } from "react-icons/fa";
import { HiOutlineClipboardList } from "react-icons/hi";
import { LuClipboardEdit } from "react-icons/lu";
import {
  MdKeyboardArrowDown,
  MdKeyboardArrowUp,
  MdKeyboardDoubleArrowUp,
  MdOutlineChecklist,
  MdOutlineTaskAlt,
} from "react-icons/md";
import { useSelector } from "react-redux";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Link } from "react-router-dom";
import { Chart, Loading, UserInfo } from "../components";
import { Panel, StatCard, money } from "../components/ui";
import { useGetReportQuery } from "../redux/slices/api/businessApiSlice";
import { useGetDasboardStatsQuery } from "../redux/slices/api/taskApiSlice";
import { PRIOTITYSTYELS, getInitials } from "../utils";
import { useT } from "../utils/i18n";
import { ROLE_LABELS, canCreateTasks, roleOf } from "../utils/roles";

const greetingKey = () => {
  const h = new Date().getHours();
  return h < 12 ? "good_morning" : h < 18 ? "good_afternoon" : "good_evening";
};

const Header = ({ user, action }) => {
  const t = useT();
  return (
    <div className='flex flex-wrap items-end justify-between gap-4'>
      <div>
        <p className='text-sm font-medium text-slate-500'>{moment().format("dddd, D MMMM YYYY")}</p>
        <h1 className='mt-1 text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-white'>
          {t(greetingKey())}, {user?.name?.split(" ")[0]} 👋
        </h1>
        <p className='mt-1 text-sm text-slate-500'>
          Signed in as <span className='font-semibold text-slate-700'>{ROLE_LABELS[roleOf(user)]}</span>
        </p>
      </div>
      {action}
    </div>
  );
};

// Finance users get money figures instead of task cards.
const FinanceDashboard = ({ user }) => {
  const t = useT();
  const { data } = useGetReportQuery({});
  const f = data?.finance;
  return (
    <div className='flex flex-col gap-6'>
      <Header
        user={user}
        action={
          <div className='flex gap-2'>
            <Link to='/reports' className='btn-ghost'>{t("reports")}</Link>
            <Link to='/finance' className='btn-primary'>{t("finance")}</Link>
          </div>
        }
      />
      {f && (
        <div className='grid grid-cols-1 sm:grid-cols-3 gap-5'>
          <StatCard label={t("income")} value={money(f.income)} tone='text-emerald-600' icon={<FaArrowUp />} tint='green' />
          <StatCard label={t("expense")} value={money(f.expense)} tone='text-rose-600' icon={<FaArrowDown />} tint='rose' />
          <StatCard
            label={t("net_profit")}
            value={money(f.net)}
            tone={f.net >= 0 ? "text-emerald-600" : "text-rose-600"}
            icon={<FaWallet />}
            tint='blue'
          />
        </div>
      )}
      {f && (
        <div className='grid grid-cols-1 xl:grid-cols-3 gap-5'>
          <Panel title='Cash flow by month' className='xl:col-span-2'>
            <ResponsiveContainer width='100%' height={300}>
              <AreaChart
                data={f.byMonth.map((m) => ({ ...m, name: moment(m.name, "YYYY-MM").format("MMM YY") }))}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id='gIncome' x1='0' y1='0' x2='0' y2='1'>
                    <stop offset='0%' stopColor='#10b981' stopOpacity={0.35} />
                    <stop offset='100%' stopColor='#10b981' stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id='gExpense' x1='0' y1='0' x2='0' y2='1'>
                    <stop offset='0%' stopColor='#f43f5e' stopOpacity={0.3} />
                    <stop offset='100%' stopColor='#f43f5e' stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} />
                <XAxis dataKey='name' axisLine={false} tickLine={false} />
                <YAxis axisLine={false} tickLine={false} tickFormatter={(v) => (v >= 1000 ? `${v / 1000}k` : v)} />
                <Tooltip formatter={(v) => money(v)} />
                <Area type='monotone' dataKey='income' name='Income' stroke='#10b981' strokeWidth={2.5} fill='url(#gIncome)' />
                <Area type='monotone' dataKey='expense' name='Expense' stroke='#f43f5e' strokeWidth={2.5} fill='url(#gExpense)' />
              </AreaChart>
            </ResponsiveContainer>
          </Panel>
          <Panel title='Top expense categories'>
            <div className='flex flex-col gap-4'>
              {[...f.byCategory]
                .filter((c) => c.expense > 0)
                .sort((a, b) => b.expense - a.expense)
                .slice(0, 6)
                .map((c, i, arr) => (
                  <div key={c.name}>
                    <div className='flex justify-between text-sm mb-1.5'>
                      <span className='text-slate-700'>{c.name}</span>
                      <span className='font-semibold text-slate-900 tabular-nums'>{money(c.expense)}</span>
                    </div>
                    <div className='h-2 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden'>
                      <div
                        className='h-full rounded-full bg-gradient-to-r from-rose-400 to-rose-600'
                        style={{ width: `${(c.expense / arr[0].expense) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
            </div>
          </Panel>
        </div>
      )}
    </div>
  );
};

// Circular progress for the overall percentage.
const Ring = ({ percent = 0 }) => {
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <div className='relative w-36 h-36'>
      <svg viewBox='0 0 120 120' className='w-full h-full -rotate-90'>
        <circle cx='60' cy='60' r={r} fill='none' strokeWidth='12' className='stroke-slate-100 dark:stroke-white/10' />
        <circle
          cx='60'
          cy='60'
          r={r}
          fill='none'
          strokeWidth='12'
          strokeLinecap='round'
          strokeDasharray={c}
          strokeDashoffset={c - (Math.min(100, percent) / 100) * c}
          style={{ stroke: "rgb(var(--accent-500))", transition: "stroke-dashoffset 1s ease" }}
        />
      </svg>
      <div className='absolute inset-0 grid place-items-center text-center'>
        <div>
          <p className='text-3xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums'>{percent}%</p>
          <p className='text-[11px] font-medium text-slate-500'>accepted</p>
        </div>
      </div>
    </div>
  );
};

const Dashboard = () => {
  const { user } = useSelector((state) => state.auth);
  const t = useT();
  const role = roleOf(user);
  const { data, isLoading } = useGetDasboardStatsQuery(undefined, {
    skip: role === "finance",
  });

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
  }, []);

  if (role === "finance") return <FinanceDashboard user={user} />;

  if (isLoading)
    return (
      <div className='py-10'>
        <Loading />
      </div>
    );

  const totals = data?.tasks || {};
  const stats = [
    { label: t("total_tasks"), total: data?.totalTasks || 0, icon: <HiOutlineClipboardList />, tint: "blue" },
    { label: t("todos"), total: totals["todo"] || 0, icon: <MdOutlineChecklist />, tint: "violet" },
    { label: t("tasks_in_progress"), total: totals["in progress"] || 0, icon: <LuClipboardEdit />, tint: "amber" },
    { label: t("completed_tasks"), total: totals["completed"] || 0, icon: <MdOutlineTaskAlt />, tint: "green" },
  ];

  const reviewLink = role === "admin" ? "/reviews" : null;
  const pipeline = data?.review
    ? [
        [t("pending_approval"), data.review.pending, "bg-amber-500", reviewLink],
        [t("awaiting_acceptance"), data.review.awaiting, "bg-sky-500", reviewLink],
        [t("accepted"), data.review.accepted, "bg-emerald-500", null],
      ]
    : [];

  return (
    <div className='flex flex-col gap-6'>
      <Header
        user={user}
        action={
          canCreateTasks(user) && (
            <Link to='/tasks' className='btn-primary'>
              <FaPlus className='text-xs' /> New task
            </Link>
          )
        }
      />

      <div className='grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5'>
        {stats.map((s) => (
          <StatCard key={s.label} label={s.label} value={s.total} icon={s.icon} tint={s.tint} className='card-hover' />
        ))}
      </div>

      <div className='grid grid-cols-1 xl:grid-cols-3 gap-5'>
        <Panel title={t("chart_by_priority")} className='xl:col-span-2'>
          <Chart data={data?.graphData} />
        </Panel>

        {data?.review && (
          <Panel
            title={t("overall_progress")}
            actions={
              role !== "staff" && (
                <Link to='/status' className='text-xs font-semibold text-blue-600 hover:underline'>
                  Details →
                </Link>
              )
            }
          >
            <div className='flex flex-col items-center gap-6'>
              <Ring percent={data.percent ?? 0} />
              <div className='w-full flex flex-col gap-2'>
                {pipeline.map(([label, value, dot, to]) => {
                  const row = (
                    <div className='flex items-center justify-between rounded-xl px-3 py-2.5 bg-slate-50 dark:bg-white/[0.03] hover:bg-slate-100 transition'>
                      <span className='flex items-center gap-2.5 text-sm text-slate-600'>
                        <span className={clsx("w-2 h-2 rounded-full", dot)} />
                        {label}
                      </span>
                      <span className='text-sm font-bold text-slate-900 tabular-nums'>{value}</span>
                    </div>
                  );
                  return to ? (
                    <Link key={label} to={to}>
                      {row}
                    </Link>
                  ) : (
                    <div key={label}>{row}</div>
                  );
                })}
              </div>
            </div>
          </Panel>
        )}
      </div>

      <div className='grid grid-cols-1 xl:grid-cols-3 gap-5'>
        {data && <TaskTable tasks={data?.last10Task} wide={!!(user?.isAdmin && data?.users?.length)} />}
        {data && user?.isAdmin && <UserTable users={data?.users} />}
      </div>
    </div>
  );
};

const STAGE_DOT = {
  todo: "bg-violet-500",
  "in progress": "bg-amber-500",
  completed: "bg-emerald-500",
};

const TaskTable = ({ tasks, wide }) => {
  const ICONS = {
    critical: <MdKeyboardDoubleArrowUp />,
    high: <MdKeyboardDoubleArrowUp />,
    medium: <MdKeyboardArrowUp />,
    low: <MdKeyboardArrowDown />,
  };

  return (
    <Panel
      title='Recent tasks'
      className={clsx("overflow-x-auto", wide ? "xl:col-span-2" : "xl:col-span-3")}
      actions={
        <Link to='/tasks' className='text-xs font-semibold text-blue-600 hover:underline'>
          View all →
        </Link>
      }
    >
      <table className='w-full -mx-3' style={{ width: "calc(100% + 1.5rem)" }}>
        <thead>
          <tr>
            <th>Task</th>
            <th>Priority</th>
            <th>Team</th>
            <th className='hidden md:table-cell'>Created</th>
          </tr>
        </thead>
        <tbody>
          {tasks?.map((task) => (
            <tr key={task._id}>
              <td className='py-3'>
                <Link to={`/task/${task._id}`} className='flex items-center gap-2.5 font-medium text-slate-800 hover:text-blue-600'>
                  <span className={clsx("w-2 h-2 rounded-full shrink-0", STAGE_DOT[task.stage])} />
                  <span className='line-clamp-1'>{task?.title}</span>
                </Link>
              </td>
              <td className='py-3'>
                <span className={clsx("inline-flex gap-1 items-center capitalize text-sm", PRIOTITYSTYELS[task?.priority])}>
                  {ICONS[task?.priority]}
                  {task?.priority}
                </span>
              </td>
              <td className='py-3'>
                <div className='flex -space-x-2'>
                  {task?.team?.map((m, index) => (
                    <div
                      key={index}
                      className='w-7 h-7 rounded-full ring-2 ring-white dark:ring-[#111625] bg-gradient-to-br from-blue-400 to-blue-700 text-white grid place-items-center text-[11px] font-semibold'
                    >
                      <UserInfo user={m} />
                    </div>
                  ))}
                </div>
              </td>
              <td className='py-3 hidden md:table-cell text-sm text-slate-500 whitespace-nowrap'>
                {moment(task?.date).fromNow()}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
};

const UserTable = ({ users }) => (
  <Panel
    title='Team members'
    actions={
      <Link to='/team' className='text-xs font-semibold text-blue-600 hover:underline'>
        Manage →
      </Link>
    }
  >
    <div className='flex flex-col gap-1'>
      {users?.map((u) => (
        <div key={u._id} className='flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-slate-50 dark:hover:bg-white/[0.03]'>
          <span className='w-9 h-9 rounded-full grid place-items-center text-xs font-semibold text-white bg-gradient-to-br from-violet-400 to-violet-700 shrink-0'>
            {getInitials(u?.name)}
          </span>
          <div className='flex-1 min-w-0'>
            <p className='text-sm font-medium text-slate-800 truncate'>{u.name}</p>
            <p className='text-xs text-slate-500 truncate'>{u?.role}</p>
          </div>
          <span className={clsx("chip", u?.isActive ? "bg-emerald-500/10 text-emerald-600" : "bg-amber-500/10 text-amber-600")}>
            {u?.isActive ? "Active" : "Disabled"}
          </span>
        </div>
      ))}
    </div>
  </Panel>
);

export default Dashboard;
