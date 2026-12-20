import moment from "moment";
import { useState } from "react";
import { toast } from "sonner";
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
import { Button, Loading, Title } from "../components";
import { Empty, Field, Panel, ProgressBar, StatCard, inputClass, money } from "../components/ui";
import { useGetReportQuery } from "../redux/slices/api/businessApiSlice";
import { useT } from "../utils/i18n";

const STAGE_COLORS = { todo: "#2563eb", "in progress": "#ca8a04", completed: "#16a34a" };

// Rows for the export files, built from the same data the page shows.
const exportTables = (report) => {
  const tables = [];
  const t = report.tasks;
  if (t) {
    tables.push({
      title: "Task summary",
      head: ["Metric", "Value"],
      rows: [
        ["Total tasks", t.total],
        ["Accepted", t.overall.accepted],
        ["Awaiting acceptance", t.overall.awaitingAcceptance],
        ["In progress", t.overall.inProgress],
        ["To do", t.overall.todo],
        ["Pending review", t.overall.pendingReview],
        ["Overdue", t.overdue],
        ["Overall progress", `${t.overall.percent}%`],
      ],
    });
    tables.push({
      title: "Progress by person",
      head: ["Name", "Title", "Assigned", "Accepted", "In progress", "Awaiting", "Progress"],
      rows: t.byUser.map((u) => [
        u.name,
        u.title,
        u.progress.total,
        u.progress.accepted,
        u.progress.inProgress,
        u.progress.awaitingAcceptance,
        `${u.progress.percent}%`,
      ]),
    });
    tables.push({
      title: "Progress by project",
      head: ["Project", "Status", "Tasks", "Accepted", "Progress"],
      rows: t.byProject.map((p) => [p.name, p.status, p.progress.total, p.progress.accepted, `${p.progress.percent}%`]),
    });
  }
  const f = report.finance;
  if (f) {
    tables.push({
      title: "Finance summary",
      head: ["Metric", "Amount (USD)"],
      rows: [
        ["Income", f.income],
        ["Expense", f.expense],
        ["Net", f.net],
      ],
    });
    tables.push({
      title: "Finance by month",
      head: ["Month", "Income", "Expense", "Net"],
      rows: f.byMonth.map((m) => [m.name, m.income, m.expense, m.net]),
    });
    tables.push({
      title: "Finance by project",
      head: ["Project", "Income", "Expense", "Net"],
      rows: f.byProject.map((m) => [m.name, m.income, m.expense, m.net]),
    });
    tables.push({
      title: "Finance by category",
      head: ["Category", "Income", "Expense", "Net"],
      rows: f.byCategory.map((m) => [m.name, m.income, m.expense, m.net]),
    });
  }
  return tables;
};

const rangeLabel = ({ dateFrom, dateTo }) =>
  dateFrom || dateTo
    ? `${dateFrom ? moment(dateFrom).format("D MMM YYYY") : "start"} – ${dateTo ? moment(dateTo).format("D MMM YYYY") : "today"}`
    : "All time";

const fileName = (ext) => `taskme-report-${moment().format("YYYY-MM-DD")}.${ext}`;

const exportPdf = async (report, range) => {
  const [{ jsPDF }, autoTableModule] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const autoTable = autoTableModule.autoTable || autoTableModule.default;
  const doc = new jsPDF();
  doc.setFontSize(16);
  doc.text("TaskMe report", 14, 16);
  doc.setFontSize(10);
  doc.text(`Period: ${rangeLabel(range)}   Generated: ${moment().format("D MMM YYYY HH:mm")}`, 14, 23);
  let y = 30;
  for (const table of exportTables(report)) {
    if (!table.rows.length) continue;
    doc.setFontSize(12);
    doc.text(table.title, 14, y);
    autoTable(doc, {
      startY: y + 3,
      head: [table.head],
      body: table.rows.map((r) => r.map((c) => (typeof c === "number" && table.head[1]?.includes("USD") ? money(c) : c))),
      styles: { fontSize: 9 },
      headStyles: { fillColor: [37, 99, 235] },
    });
    y = doc.lastAutoTable.finalY + 12;
    if (y > 260) {
      doc.addPage();
      y = 20;
    }
  }
  doc.save(fileName("pdf"));
};

const exportExcel = async (report) => {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();
  for (const table of exportTables(report)) {
    const sheet = XLSX.utils.aoa_to_sheet([table.head, ...table.rows]);
    XLSX.utils.book_append_sheet(wb, sheet, table.title.slice(0, 31));
  }
  XLSX.writeFile(wb, fileName("xlsx"));
};

const Reports = () => {
  const t = useT();
  const [range, setRange] = useState({ dateFrom: "", dateTo: "" });
  const { data: report, isLoading, isFetching } = useGetReportQuery(range);
  const [exporting, setExporting] = useState(null);

  const run = async (kind) => {
    setExporting(kind);
    try {
      if (kind === "pdf") await exportPdf(report, range);
      else await exportExcel(report);
    } catch (err) {
      console.error(err);
      toast.error("Export failed.");
    } finally {
      setExporting(null);
    }
  };

  const tasks = report?.tasks;
  const finance = report?.finance;

  return (
    <div className='w-full flex flex-col gap-5'>
      <div className='flex flex-wrap items-end justify-between gap-3'>
        <Title title={t("reports")} />
        <div className='flex flex-wrap items-end gap-3'>
          <Field label='From' className='w-40'>
            <input type='date' className={inputClass} value={range.dateFrom} onChange={(e) => setRange((r) => ({ ...r, dateFrom: e.target.value }))} />
          </Field>
          <Field label='To' className='w-40'>
            <input type='date' className={inputClass} value={range.dateTo} onChange={(e) => setRange((r) => ({ ...r, dateTo: e.target.value }))} />
          </Field>
          <Button label={exporting === "pdf" ? "Exporting..." : "Export PDF"} disabled={!report || !!exporting} onClick={() => run("pdf")} className='bg-rose-600 text-white text-sm font-semibold' />
          <Button label={exporting === "xlsx" ? "Exporting..." : "Export Excel"} disabled={!report || !!exporting} onClick={() => run("xlsx")} className='bg-emerald-600 text-white text-sm font-semibold' />
        </div>
      </div>
      <p className='text-sm text-gray-500 -mt-3'>
        {rangeLabel(range)}. Tasks are filtered by task date, finance by record date.
      </p>

      {isLoading ? (
        <Loading />
      ) : !report ? (
        <Empty>Could not load the report.</Empty>
      ) : (
        <div className={isFetching ? "opacity-60 flex flex-col gap-5" : "flex flex-col gap-5"}>
          {tasks && (
            <>
              <div className='grid grid-cols-2 md:grid-cols-5 gap-4'>
                <StatCard label={t("total_tasks")} value={tasks.total} />
                <StatCard label={t("accepted")} value={tasks.overall.accepted} tone='text-emerald-700' />
                <StatCard label={t("awaiting_acceptance")} value={tasks.overall.awaitingAcceptance} tone='text-sky-700' />
                <StatCard label='Overdue' value={tasks.overdue} tone='text-rose-700' />
                <StatCard label={t("overall_progress")} value={`${tasks.overall.percent}%`} />
              </div>

              <div className='grid grid-cols-1 xl:grid-cols-2 gap-5'>
                <Panel title='Progress by project'>
                  {tasks.byProject.length === 0 ? (
                    <Empty>No project tasks in this period.</Empty>
                  ) : (
                    <ul className='flex flex-col gap-3'>
                      {tasks.byProject.map((p) => (
                        <li key={p._id} className='flex items-center gap-3'>
                          <span className='w-40 shrink-0 truncate text-sm font-medium'>{p.name}</span>
                          <ProgressBar percent={p.progress.percent} className='flex-1' />
                          <span className='text-xs text-gray-500 w-16 text-right'>
                            {p.progress.accepted}/{p.progress.total}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Panel>
                <Panel title='Tasks by stage'>
                  <ResponsiveContainer width='100%' height={220}>
                    <BarChart data={Object.entries(tasks.byStage).map(([name, total]) => ({ name, total, fill: STAGE_COLORS[name] }))}>
                      <CartesianGrid strokeDasharray='3 3' vertical={false} />
                      <XAxis dataKey='name' />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Bar dataKey='total' name='Tasks' />
                    </BarChart>
                  </ResponsiveContainer>
                </Panel>
              </div>

              <Panel title='Progress by person'>
                {tasks.byUser.length === 0 ? (
                  <Empty>No assigned tasks in this period.</Empty>
                ) : (
                  <div className='overflow-x-auto'>
                    <table className='w-full'>
                      <thead className='border-b border-gray-300 text-left'>
                        <tr>
                          <th className='py-2'>Name</th>
                          <th className='py-2 text-center'>Assigned</th>
                          <th className='py-2 text-center'>Accepted</th>
                          <th className='py-2 text-center'>In progress</th>
                          <th className='py-2 text-center'>Awaiting</th>
                          <th className='py-2 w-1/3'>Progress</th>
                        </tr>
                      </thead>
                      <tbody>
                        {tasks.byUser.map((u) => (
                          <tr key={u._id} className='border-b border-gray-200 text-gray-600'>
                            <td className='py-2'>
                              <p className='text-black'>{u.name}</p>
                              <p className='text-xs'>{u.title}</p>
                            </td>
                            <td className='py-2 text-center'>{u.progress.total}</td>
                            <td className='py-2 text-center'>{u.progress.accepted}</td>
                            <td className='py-2 text-center'>{u.progress.inProgress}</td>
                            <td className='py-2 text-center'>{u.progress.awaitingAcceptance}</td>
                            <td className='py-2'>
                              <ProgressBar percent={u.progress.percent} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Panel>
            </>
          )}

          {finance && (
            <>
              <div className='grid grid-cols-1 sm:grid-cols-3 gap-4'>
                <StatCard label={t("income")} value={money(finance.income)} tone='text-emerald-700' />
                <StatCard label={t("expense")} value={money(finance.expense)} tone='text-rose-700' />
                <StatCard label={t("net_profit")} value={money(finance.net)} tone={finance.net >= 0 ? "text-emerald-700" : "text-rose-700"} />
              </div>

              <Panel title='Income and expense by month'>
                {finance.byMonth.length === 0 ? (
                  <Empty>No finance records in this period.</Empty>
                ) : (
                  <ResponsiveContainer width='100%' height={280}>
                    <BarChart data={finance.byMonth.map((m) => ({ ...m, name: moment(m.name, "YYYY-MM").format("MMM YY") }))}>
                      <CartesianGrid strokeDasharray='3 3' vertical={false} />
                      <XAxis dataKey='name' />
                      <YAxis />
                      <Tooltip formatter={(v) => money(v)} />
                      <Legend />
                      <Bar dataKey='income' name='Income' fill='#16a34a' />
                      <Bar dataKey='expense' name='Expense' fill='#e11d48' />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </Panel>

              <div className='grid grid-cols-1 xl:grid-cols-2 gap-5'>
                {[
                  ["By project", finance.byProject],
                  ["By category", finance.byCategory],
                ].map(([title, rows]) => (
                  <Panel key={title} title={title}>
                    {rows.length === 0 ? (
                      <Empty>Nothing to show.</Empty>
                    ) : (
                      <table className='w-full text-sm'>
                        <thead className='border-b border-gray-300 text-left'>
                          <tr>
                            <th className='py-2'>Name</th>
                            <th className='py-2 text-right'>Income</th>
                            <th className='py-2 text-right'>Expense</th>
                            <th className='py-2 text-right'>Net</th>
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map((r) => (
                            <tr key={r.name} className='border-b border-gray-200 text-gray-600'>
                              <td className='py-2 text-black'>{r.name}</td>
                              <td className='py-2 text-right text-emerald-700'>{money(r.income)}</td>
                              <td className='py-2 text-right text-rose-700'>{money(r.expense)}</td>
                              <td className='py-2 text-right font-semibold'>{money(r.net)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </Panel>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default Reports;
