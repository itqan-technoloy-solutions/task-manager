import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

// Bars use the accent colour (CSS variables only resolve inside `style`).
export const Chart = ({ data, height = 300 }) => {
  return (
    <ResponsiveContainer width='100%' height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
        <defs>
          <linearGradient id='barAccent' x1='0' y1='0' x2='0' y2='1'>
            <stop offset='0%' style={{ stopColor: "rgb(var(--accent-400))" }} />
            <stop offset='100%' style={{ stopColor: "rgb(var(--accent-600))" }} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke='#e6eaf2' />
        <XAxis
          dataKey='name'
          axisLine={false}
          tickLine={false}
          tick={{ fontSize: 12, fill: "#64748b" }}
          tickFormatter={(v) => String(v).charAt(0).toUpperCase() + String(v).slice(1)}
        />
        <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "#94a3b8" }} />
        <Tooltip
          cursor={{ fill: "rgba(148,163,184,0.12)" }}
          contentStyle={{ borderRadius: 12, border: "1px solid #e6eaf2", textTransform: "capitalize", fontSize: 13 }}
        />
        <Bar dataKey='total' fill='url(#barAccent)' radius={[8, 8, 0, 0]} maxBarSize={56} />
      </BarChart>
    </ResponsiveContainer>
  );
};

export default Chart;
