import moment from "moment";
import { useState } from "react";
import { IoArrowBack } from "react-icons/io5";
import { useSelector } from "react-redux";
import { Link, useParams } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Loading } from "../components";
import WorkflowBadge from "../components/WorkflowBadge";
import {
  Empty,
  Panel,
  ProgressBar,
  StatCard,
  StatusBadge,
  money,
} from "../components/ui";
import { useGetProjectQuery } from "../redux/slices/api/businessApiSlice";
import { TASK_TYPE, getInitials } from "../utils";
import { canManageProjects, roleOf } from "../utils/roles";
import { ProjectForm } from "./Projects";

const SEGMENTS = [
  { key: "pendingReview", label: "Pending review", color: "#cbd5e1" },
  { key: "todo", label: "To do", color: "#8b5cf6" },
  { key: "inProgress", label: "In progress", color: "#f59e0b" },
  { key: "awaitingAcceptance", label: "Awaiting acceptance", color: "#38bdf8" },
  { key: "accepted", label: "Accepted", color: "#10b981" },
];

const ProjectDetail = () => {
  const { id } = useParams();
  const { user } = useSelector((state) => state.auth);
  const { data: project, isLoading, error } = useGetProjectQuery(id);
  const [editOpen, setEditOpen] = useState(false);
  const role = roleOf(user);

  if (isLoading) return <div className='py-10'><Loading /></div>;
  if (error || !project) return <Empty>Project not found or you do not have access.</Empty>;

  const p = project.progress;
  const chartData = project.users.map((u) => ({
    name: u.name.split(" ")[0],
    percent: u.progress.percent,
    ...Object.fromEntries(SEGMENTS.map((s) => [s.key, u.progress[s.key]])),
  }));
  const budgetUsed = project.budget ? Math.round((project.finance?.expense / project.budget) * 1000) / 10 : null;

  return (
    <div className='w-full flex flex-col gap-5'>
      <Link to='/projects' className='flex items-center gap-2 text-sm text-gray-600 hover:underline w-fit'>
        <IoArrowBack /> All projects
      </Link>

      <div className='flex flex-wrap items-start justify-between gap-3'>
        <div>
          <div className='flex items-center gap-3'>
            <h1 className='text-2xl font-bold text-gray-800'>{project.name}</h1>
            <StatusBadge status={project.status} />
          </div>
          <p className='text-sm text-gray-500 mt-1'>
            {[
              project.client?.name && `Client: ${project.client.name}`,
              project.team?.name && `Team: ${project.team.name}`,
              project.startDate && `Start ${moment(project.startDate).format("D MMM YYYY")}`,
              project.endDate && `End ${moment(project.endDate).format("D MMM YYYY")}`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {project.description && <p className='text-gray-700 mt-2 max-w-3xl'>{project.description}</p>}
        </div>
        {canManageProjects(user) && (
          <button className='px-4 py-2 rounded bg-blue-600 text-white text-sm font-semibold' onClick={() => setEditOpen(true)}>
            Edit project
          </button>
        )}
      </div>

      <div className='grid grid-cols-2 md:grid-cols-4 gap-4'>
        <StatCard
          label={role === "staff" ? "My progress" : "Project progress"}
          value={`${p.percent}%`}
          sub={`${p.accepted} of ${p.total} tasks accepted`}
        />
        <StatCard label='In progress' value={p.inProgress + p.todo} sub={`${p.inProgress} started, ${p.todo} not started`} />
        <StatCard label='Awaiting acceptance' value={p.awaitingAcceptance} tone='text-sky-700' />
        <StatCard label='Pending review' value={p.pendingReview} tone='text-amber-700' />
      </div>

      {project.finance && (
        <div className='grid grid-cols-2 md:grid-cols-4 gap-4'>
          <StatCard label='Budget' value={money(project.budget)} sub={budgetUsed !== null ? `${budgetUsed}% spent` : undefined} />
          <StatCard label='Income' value={money(project.finance.income)} tone='text-emerald-700' />
          <StatCard label='Expense' value={money(project.finance.expense)} tone='text-rose-700' />
          <StatCard label='Net' value={money(project.finance.net)} tone={project.finance.net >= 0 ? "text-emerald-700" : "text-rose-700"} />
        </div>
      )}

      {role !== "finance" && (
        <>
          <Panel title='Progress by person'>
            {project.users.length === 0 ? (
              <Empty>No tasks have been assigned in this project yet.</Empty>
            ) : (
              <div className='grid grid-cols-1 xl:grid-cols-2 gap-6'>
                <div>
                  <p className='text-sm text-gray-500 mb-2'>Tasks by stage</p>
                  <ResponsiveContainer width='100%' height={260}>
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray='3 3' vertical={false} />
                      <XAxis dataKey='name' />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Legend />
                      {SEGMENTS.map((s) => (
                        <Bar key={s.key} dataKey={s.key} name={s.label} stackId='a' fill={s.color} />
                      ))}
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div>
                  <p className='text-sm text-gray-500 mb-2'>Completion (accepted ÷ assigned)</p>
                  <ul className='flex flex-col gap-3'>
                    {project.users.map((u) => (
                      <li key={u._id} className='flex items-center gap-3'>
                        <div className='w-8 h-8 shrink-0 rounded-full bg-blue-700 text-white text-xs flex items-center justify-center'>
                          {getInitials(u.name)}
                        </div>
                        <div className='w-32 shrink-0'>
                          <p className='text-sm font-medium leading-tight'>{u.name}</p>
                          <p className='text-xs text-gray-500'>
                            {u.progress.accepted}/{u.progress.total} tasks
                          </p>
                        </div>
                        <ProgressBar percent={u.progress.percent} className='flex-1' />
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </Panel>

          <Panel title={`Tasks (${project.tasks.length})`}>
            {project.tasks.length === 0 ? (
              <Empty>No tasks linked to this project.</Empty>
            ) : (
              <div className='overflow-x-auto'>
                <table className='w-full'>
                  <thead>
                    <tr>
                      <th>Task</th>
                      <th>Stage</th>
                      <th>Assigned to</th>
                      <th>Due</th>
                    </tr>
                  </thead>
                  <tbody>
                    {project.tasks.map((t) => (
                      <tr key={t._id} className='text-slate-600'>
                        <td className='py-3 pr-2'>
                          {t.canOpen === false ? (
                            <span className='text-black'>{t.title}</span>
                          ) : (
                            <Link to={`/task/${t._id}`} className='text-black hover:underline'>
                              {t.title}
                            </Link>
                          )}
                          <WorkflowBadge task={t} className='ml-2' />
                        </td>
                        <td className='py-3'>
                          <span className='flex items-center gap-2 capitalize'>
                            <span className={`w-3 h-3 rounded-full ${TASK_TYPE[t.stage]}`} />
                            {t.stage}
                          </span>
                        </td>
                        <td className='py-3 text-sm'>{t.team.map((m) => m.name).join(", ")}</td>
                        <td className='py-3 text-sm'>{t.dueDate ? moment(t.dueDate).format("D MMM") : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </>
      )}

      {canManageProjects(user) && <ProjectForm open={editOpen} setOpen={setEditOpen} project={project} />}
    </div>
  );
};

export default ProjectDetail;
