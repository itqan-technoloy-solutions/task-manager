import React from "react";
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
import { Loading, Title } from "../components";
import { useGetUserTaskStatusQuery } from "../redux/slices/api/userApiSlice";
import { getInitials } from "../utils";

// Stage segments, in workflow order. Colours match the rest of the app.
const SEGMENTS = [
  { key: "pendingReview", label: "Pending review", color: "#cbd5e1" },
  { key: "todo", label: "To do", color: "#8b5cf6" },
  { key: "inProgress", label: "In progress", color: "#f59e0b" },
  { key: "awaitingAcceptance", label: "Awaiting acceptance", color: "#38bdf8" },
  { key: "accepted", label: "Accepted", color: "#10b981" },
];

const percentColor = (p) =>
  p >= 80 ? "bg-emerald-600" : p >= 50 ? "bg-amber-500" : "bg-rose-600";

const ProgressBar = ({ percent }) => (
  <div className='flex items-center gap-2'>
    <div className='w-32 h-2 rounded-full bg-gray-200 overflow-hidden'>
      <div
        className={`h-full ${percentColor(percent)}`}
        style={{ width: `${percent}%` }}
      />
    </div>
    <span className='text-sm font-semibold text-gray-800 w-14'>{percent}%</span>
  </div>
);

const StatusPage = () => {
  const { data = [], isLoading } = useGetUserTaskStatusQuery();

  if (isLoading)
    return (
      <div className='py-10'>
        <Loading />
      </div>
    );

  const chartData = data.map((u) => ({
    name: u.name.split(" ")[0],
    ...Object.fromEntries(SEGMENTS.map((s) => [s.key, u.progress[s.key]])),
  }));

  return (
    <div className='w-full md:px-1 px-0 mb-6 flex flex-col gap-6'>
      <div>
        <Title title='User Task Status' />
        <p className='text-sm text-gray-500 mt-1'>
          Progress = tasks accepted by an admin ÷ tasks assigned.
        </p>
      </div>

      {data.length === 0 ? (
        <p className='py-10 text-center text-gray-500'>No staff to show yet.</p>
      ) : (
        <>
          <div className='card p-4'>
            <h4 className='text-lg font-semibold text-gray-700 mb-2'>Tasks by user</h4>
            <ResponsiveContainer width='100%' height={300}>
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

          <div className='card px-2 md:px-4 py-4'>
            <div className='overflow-x-auto'>
              <table className='w-full mb-5'>
                <thead>
                  <tr>
                    <th>Full Name</th>
                    <th>Title</th>
                    <th>Progress</th>
                    {SEGMENTS.map((s) => (
                      <th key={s.key} className='text-center'>
                        {s.label}
                      </th>
                    ))}
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((user) => (
                    <tr
                      key={user._id}
                      className='border-b border-gray-200 text-gray-600 hover:bg-gray-400/10'
                    >
                      <td className='p-2'>
                        <div className='flex items-center gap-3'>
                          <div className='w-9 h-9 rounded-full text-white flex items-center justify-center text-sm bg-blue-700'>
                            <span className='text-xs md:text-sm text-center'>
                              {getInitials(user.name)}
                            </span>
                          </div>
                          {user.name}
                        </div>
                      </td>
                      <td className='p-2'>{user.title}</td>
                      <td className='p-2'>
                        <ProgressBar percent={user.progress.percent} />
                      </td>
                      {SEGMENTS.map((s) => (
                        <td key={s.key} className='p-2 text-center'>
                          {user.progress[s.key]}
                        </td>
                      ))}
                      <td className='p-2 text-center font-semibold'>
                        {user.progress.total}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default StatusPage;
