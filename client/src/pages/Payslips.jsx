import moment from "moment";
import { useState } from "react";
import { FaFilePdf } from "react-icons/fa";
import { toast } from "sonner";
import { Loading, Title } from "../components";
import { Empty, StatCard, money } from "../components/ui";
import { useGetMyPayslipsQuery } from "../redux/slices/api/payrollApiSlice";
import { useT } from "../utils/i18n";
import { downloadPayslip, periodLabel } from "../utils/payslip";

// Every user's own payslips from paid payroll runs.
const Payslips = () => {
  const t = useT();
  const { data: slips = [], isLoading } = useGetMyPayslipsQuery();
  const [busy, setBusy] = useState(false);

  if (isLoading) return <Loading />;

  const year = moment().format("YYYY");
  const thisYear = slips.filter((s) => s.period.startsWith(year)).reduce((sum, s) => sum + s.net, 0);

  const download = async (slip) => {
    setBusy(true);
    try {
      await downloadPayslip(slip, slip.period, slip.paidAt);
    } catch {
      toast.error("Could not create the PDF.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className='w-full flex flex-col gap-5'>
      <Title title={t("my_payslips")} />
      {slips.length === 0 ? (
        <Empty>No payslips yet. They appear here once a payroll you are on has been paid.</Empty>
      ) : (
        <>
          <div className='grid grid-cols-2 gap-4 max-w-xl'>
            <StatCard label={`Net pay in ${year}`} value={money(thisYear)} tone='text-emerald-700' />
            <StatCard label='Latest' value={money(slips[0].net)} sub={periodLabel(slips[0].period)} />
          </div>
          <div className='bg-white dark:bg-[#1f1f1f] px-2 md:px-4 py-4 shadow-md rounded overflow-x-auto'>
            <table className='w-full'>
              <thead className='border-b border-gray-300 text-left text-black'>
                <tr>
                  <th className='py-2'>Month</th>
                  <th className='py-2 text-right'>Gross</th>
                  <th className='py-2 text-right'>Deductions</th>
                  <th className='py-2 text-right'>Net pay</th>
                  <th className='py-2'>Paid on</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {slips.map((s) => (
                  <tr key={s.runId} className='border-b border-gray-200 text-gray-600'>
                    <td className='py-2 text-black'>
                      {periodLabel(s.period)}
                      {s.note && <span className='block text-xs italic text-gray-500'>{s.note}</span>}
                    </td>
                    <td className='py-2 text-right'>{money(s.gross)}</td>
                    <td className='py-2 text-right text-rose-700'>{money(s.totalDeductions)}</td>
                    <td className='py-2 text-right font-semibold text-black'>{money(s.net)}</td>
                    <td className='py-2 text-sm'>{s.paidAt ? moment(s.paidAt).format("D MMM YYYY") : "—"}</td>
                    <td className='py-2 text-right'>
                      <button
                        disabled={busy}
                        className='text-blue-600 font-semibold text-sm inline-flex items-center gap-1'
                        onClick={() => download(s)}
                      >
                        <FaFilePdf /> Payslip
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};

export default Payslips;
