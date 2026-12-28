// Payslip PDF and payroll Excel export. Libraries load only when used.
import moment from "moment";
import { money } from "../components/ui";

export const periodLabel = (period) => moment(period, "YYYY-MM").format("MMMM YYYY");

const drawPayslip = (doc, autoTable, slip, period, paidAt) => {
  doc.setFontSize(18);
  doc.text("Itqan TS", 14, 18);
  doc.setFontSize(12);
  doc.text(`Payslip - ${periodLabel(period)}`, 14, 26);
  doc.setFontSize(10);
  const info = [
    ["Employee", slip.name || ""],
    ["Title", slip.title || ""],
    ["Payment method", `${slip.paymentMethod || ""}${slip.accountNumber ? ` (${slip.accountNumber})` : ""}`],
    ["Paid on", paidAt ? moment(paidAt).format("D MMM YYYY") : "Not paid yet"],
  ];
  autoTable(doc, { startY: 32, body: info, theme: "plain", styles: { fontSize: 10 }, columnStyles: { 0: { fontStyle: "bold", cellWidth: 40 } } });

  const earnings = [["Base salary", money(slip.baseSalary)], ...(slip.allowances || []).map((a) => [a.name, money(a.amount)])];
  if (slip.bonus) earnings.push(["Bonus", money(slip.bonus)]);
  const deductions = (slip.deductions || []).map((d) => [d.name, money(d.amount)]);
  if (slip.extraDeduction) deductions.push(["Other deduction", money(slip.extraDeduction)]);

  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 6,
    head: [["Earnings", "Amount"]],
    body: [...earnings, [{ content: "Gross pay", styles: { fontStyle: "bold" } }, { content: money(slip.gross), styles: { fontStyle: "bold" } }]],
    headStyles: { fillColor: [22, 163, 74] },
  });
  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 4,
    head: [["Deductions", "Amount"]],
    body: [...(deductions.length ? deductions : [["None", money(0)]]), [{ content: "Total deductions", styles: { fontStyle: "bold" } }, { content: money(slip.totalDeductions), styles: { fontStyle: "bold" } }]],
    headStyles: { fillColor: [225, 29, 72] },
  });
  const y = doc.lastAutoTable.finalY + 10;
  doc.setFontSize(14);
  doc.text(`Net pay: ${money(slip.net)}`, 14, y);
  if (slip.note) {
    doc.setFontSize(9);
    doc.text(`Note: ${slip.note}`, 14, y + 7);
  }
};

const loadPdf = async () => {
  const [{ jsPDF }, mod] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  return { jsPDF, autoTable: mod.autoTable || mod.default };
};

const safe = (s) => String(s || "").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase();

// One employee's payslip.
export const downloadPayslip = async (slip, period, paidAt) => {
  const { jsPDF, autoTable } = await loadPdf();
  const doc = new jsPDF();
  drawPayslip(doc, autoTable, slip, period, paidAt);
  doc.save(`payslip-${period}-${safe(slip.name)}.pdf`);
};

// Every payslip in a run, one per page.
export const downloadAllPayslips = async (run) => {
  const { jsPDF, autoTable } = await loadPdf();
  const doc = new jsPDF();
  run.items.forEach((item, i) => {
    if (i > 0) doc.addPage();
    drawPayslip(doc, autoTable, item, run.period, run.paid?.at);
  });
  doc.save(`payslips-${run.period}.pdf`);
};

export const exportRunExcel = async (run) => {
  const XLSX = await import("xlsx");
  const total = (lines) => (lines || []).reduce((s, l) => s + l.amount, 0);
  const rows = run.items.map((i) => ({
    Employee: i.name,
    Title: i.title,
    "Base salary": i.baseSalary,
    Allowances: total(i.allowances),
    Bonus: i.bonus,
    Gross: i.gross,
    Deductions: i.totalDeductions,
    "Net pay": i.net,
    "Payment method": i.paymentMethod,
    Account: i.accountNumber,
    Note: i.note,
  }));
  rows.push({ Employee: "TOTAL", Gross: run.totals.gross, Deductions: run.totals.deductions, "Net pay": run.totals.net });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), periodLabel(run.period).slice(0, 31));
  XLSX.writeFile(wb, `payroll-${run.period}.xlsx`);
};
