import { Dialog } from "@headlessui/react";
import moment from "moment";
import { useEffect, useState } from "react";
import { FaFileExcel, FaFilePdf } from "react-icons/fa";
import { IoArrowBack } from "react-icons/io5";
import { useSelector } from "react-redux";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Button, Loading, ModalWrapper } from "../components";
import { Empty, Field, FormButtons, StatCard, errorText, inputClass, money, toDateInput } from "../components/ui";
import {
  useDeletePayrollRunMutation,
  useGetPayrollRunQuery,
  usePayPayrollRunMutation,
  useRefreshPayrollRunMutation,
  useRemovePayrollItemMutation,
  useReviewPayrollRunMutation,
  useSubmitPayrollRunMutation,
  useUpdatePayrollItemMutation,
} from "../redux/slices/api/payrollApiSlice";
import { downloadAllPayslips, downloadPayslip, exportRunExcel, periodLabel } from "../utils/payslip";
import { isAdmin } from "../utils/roles";
import { RunStatus } from "./Payroll";

const sum = (lines = []) => lines.reduce((s, l) => s + l.amount, 0);

const AdjustItem = ({ open, setOpen, runId, item }) => {
  const [update, { isLoading }] = useUpdatePayrollItemMutation();
  const [form, setForm] = useState({ bonus: 0, extraDeduction: 0, note: "" });

  useEffect(() => {
    if (open && item) setForm({ bonus: item.bonus, extraDeduction: item.extraDeduction, note: item.note || "" });
  }, [open, item]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    try {
      await update({ runId, itemId: item._id, bonus: Number(form.bonus) || 0, extraDeduction: Number(form.extraDeduction) || 0, note: form.note }).unwrap();
      toast.success("Updated.");
      setOpen(false);
    } catch (err) {
      toast.error(errorText(err));
    }
  };

  return (
    <ModalWrapper open={open} setOpen={setOpen}>
      <form onSubmit={submit} className='flex flex-col gap-4'>
        <Dialog.Title as='h2' className='text-base font-bold text-gray-900'>
          ADJUST — {item?.name}
        </Dialog.Title>
        <p className='text-sm text-gray-500'>Applies to this month only. Regular pay is changed under Pay settings.</p>
        <div className='flex gap-4'>
          <Field label='Bonus (USD)'>
            <input type='number' min='0' step='0.01' className={inputClass} value={form.bonus} onChange={set("bonus")} />
          </Field>
          <Field label='Extra deduction (USD)' hint='e.g. unpaid leave'>
            <input type='number' min='0' step='0.01' className={inputClass} value={form.extraDeduction} onChange={set("extraDeduction")} />
          </Field>
        </div>
        <Field label='Note (shown on the payslip)'>
          <input className={inputClass} maxLength={300} value={form.note} onChange={set("note")} />
        </Field>
        <FormButtons onCancel={() => setOpen(false)} busy={isLoading} />
      </form>
    </ModalWrapper>
  );
};

const ReturnRun = ({ open, setOpen, onConfirm, busy }) => {
  const [note, setNote] = useState("");
  return (
    <ModalWrapper open={open} setOpen={setOpen}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!note.trim()) return toast.error("Explain what needs to change.");
          onConfirm(note.trim());
        }}
        className='flex flex-col gap-4'
      >
        <Dialog.Title as='h2' className='text-base font-bold text-gray-900'>RETURN PAYROLL</Dialog.Title>
        <Field label='What needs to change?'>
          <textarea rows={3} className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <FormButtons onCancel={() => setOpen(false)} busy={busy} submitLabel='Return to draft' />
      </form>
    </ModalWrapper>
  );
};

const PayRun = ({ open, setOpen, onConfirm, busy, total }) => {
  const [date, setDate] = useState(toDateInput(new Date()));
  return (
    <ModalWrapper open={open} setOpen={setOpen}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onConfirm(date);
        }}
        className='flex flex-col gap-4'
      >
        <Dialog.Title as='h2' className='text-base font-bold text-gray-900'>MARK AS PAID</Dialog.Title>
        <p className='text-sm text-gray-600'>
          This books {money(total)} as a <b>Salaries</b> expense in Finance and makes the payslips visible to employees.
          It can&apos;t be undone.
        </p>
        <Field label='Payment date'>
          <input type='date' className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <FormButtons onCancel={() => setOpen(false)} busy={busy} submitLabel='Mark as paid' />
      </form>
    </ModalWrapper>
  );
};

const Step = ({ label, step }) =>
  step?.at ? (
    <p className='text-sm text-gray-600'>
      <span className='font-semibold'>{label}</span> {step.by?.name ? `by ${step.by.name}` : ""} on{" "}
      {moment(step.at).format("D MMM YYYY")}
      {step.note && <span className='italic'> — “{step.note}”</span>}
    </p>
  ) : null;

const PayrollRun = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const admin = isAdmin(user);
  const { data: run, isLoading, isError } = useGetPayrollRunQuery(id);

  const [refresh, { isLoading: refreshing }] = useRefreshPayrollRunMutation();
  const [removeItem] = useRemovePayrollItemMutation();
  const [submit, { isLoading: submitting }] = useSubmitPayrollRunMutation();
  const [review, { isLoading: reviewing }] = useReviewPayrollRunMutation();
  const [pay, { isLoading: paying }] = usePayPayrollRunMutation();
  const [del] = useDeletePayrollRunMutation();

  const [adjusting, setAdjusting] = useState(null);
  const [returnOpen, setReturnOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  if (isLoading) return <Loading />;
  if (isError || !run) return <Empty>Payroll not found.</Empty>;

  const draft = run.status === "draft";

  const act = async (fn, after) => {
    try {
      const res = await fn();
      toast.success(res?.message || "Done.");
      after?.();
    } catch (err) {
      toast.error(errorText(err));
    }
  };

  const exportWith = async (fn) => {
    setExporting(true);
    try {
      await fn();
    } catch {
      toast.error("Export failed.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className='w-full flex flex-col gap-5'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div className='flex items-center gap-3'>
          <Link to='/payroll' aria-label='Back' className='text-gray-600'>
            <IoArrowBack size={22} />
          </Link>
          <h2 className='text-2xl font-semibold'>Payroll — {periodLabel(run.period)}</h2>
          <RunStatus status={run.status} />
        </div>
        <div className='flex flex-wrap gap-2'>
          <Button
            label='Excel'
            icon={<FaFileExcel />}
            disabled={exporting}
            className='flex flex-row-reverse gap-2 items-center bg-white border text-gray-700 rounded-md'
            onClick={() => exportWith(() => exportRunExcel(run))}
          />
          <Button
            label='Payslips PDF'
            icon={<FaFilePdf />}
            disabled={exporting || !run.items.length}
            className='flex flex-row-reverse gap-2 items-center bg-white border text-gray-700 rounded-md'
            onClick={() => exportWith(() => downloadAllPayslips(run))}
          />
        </div>
      </div>

      <div className='grid grid-cols-2 md:grid-cols-4 gap-4'>
        <StatCard label='Employees' value={run.items.length} />
        <StatCard label='Gross' value={money(run.totals.gross)} />
        <StatCard label='Deductions' value={money(run.totals.deductions)} tone='text-rose-700' />
        <StatCard label='Net pay' value={money(run.totals.net)} tone='text-emerald-700' />
      </div>

      {/* Workflow */}
      <div className='bg-white dark:bg-[#1f1f1f] shadow-md rounded p-4 flex flex-col gap-3'>
        <Step label='Created' step={{ at: run.createdAt, by: run.createdBy }} />
        {run.status === "draft" && run.returned?.at && <Step label='Returned' step={run.returned} />}
        <Step label='Submitted' step={run.submitted} />
        <Step label='Approved' step={run.approved} />
        <Step label='Paid' step={run.paid} />

        <div className='flex flex-wrap gap-2 pt-1'>
          {draft && (
            <>
              <Button
                label={admin ? "Approve" : "Submit for approval"}
                disabled={submitting}
                className='bg-blue-600 text-white rounded-md'
                onClick={() => act(() => submit(id).unwrap())}
              />
              <Button
                label={refreshing ? "Recalculating..." : "Recalculate from pay settings"}
                disabled={refreshing}
                className='bg-white border text-gray-700 rounded-md'
                onClick={() => act(() => refresh(id).unwrap())}
              />
              <Button
                label='Delete draft'
                className='bg-white border border-rose-300 text-rose-700 rounded-md'
                onClick={() => {
                  if (window.confirm("Delete this draft payroll?")) act(() => del(id).unwrap(), () => navigate("/payroll"));
                }}
              />
            </>
          )}
          {run.status === "submitted" &&
            (admin ? (
              <>
                <Button
                  label='Approve'
                  disabled={reviewing}
                  className='bg-emerald-600 text-white rounded-md'
                  onClick={() => act(() => review({ id, decision: "approve" }).unwrap())}
                />
                <Button
                  label='Return with note'
                  className='bg-white border border-rose-300 text-rose-700 rounded-md'
                  onClick={() => setReturnOpen(true)}
                />
              </>
            ) : (
              <p className='text-sm text-amber-700'>Waiting for an admin to approve.</p>
            ))}
          {run.status === "approved" && (
            <Button label='Mark as paid' className='bg-emerald-600 text-white rounded-md' onClick={() => setPayOpen(true)} />
          )}
          {run.status === "paid" && (
            <p className='text-sm text-emerald-700'>Paid. {money(run.totals.net)} was booked under Finance → Salaries.</p>
          )}
        </div>
      </div>

      {/* Employees */}
      <div className='bg-white dark:bg-[#1f1f1f] px-2 md:px-4 py-4 shadow-md rounded overflow-x-auto'>
        {run.items.length === 0 ? (
          <Empty>No employees in this payroll.</Empty>
        ) : (
          <table className='w-full'>
            <thead className='border-b border-gray-300 text-left text-black'>
              <tr>
                <th className='py-2'>Employee</th>
                <th className='py-2 text-right'>Base</th>
                <th className='py-2 text-right'>Allowances</th>
                <th className='py-2 text-right'>Bonus</th>
                <th className='py-2 text-right'>Deductions</th>
                <th className='py-2 text-right'>Net pay</th>
                <th className='py-2'>Paid by</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {run.items.map((item) => (
                <tr key={item._id} className='border-b border-gray-200 text-gray-600'>
                  <td className='py-2'>
                    <p className='text-black'>{item.name}</p>
                    <p className='text-xs'>{item.title}</p>
                    {item.note && <p className='text-xs italic'>{item.note}</p>}
                  </td>
                  <td className='py-2 text-right'>{money(item.baseSalary)}</td>
                  <td className='py-2 text-right'>{money(sum(item.allowances))}</td>
                  <td className='py-2 text-right text-emerald-700'>{item.bonus ? money(item.bonus) : "—"}</td>
                  <td className='py-2 text-right text-rose-700'>{money(item.totalDeductions)}</td>
                  <td className='py-2 text-right font-semibold text-black'>{money(item.net)}</td>
                  <td className='py-2 text-sm capitalize'>
                    {item.paymentMethod}
                    {item.accountNumber && <span className='block text-xs normal-case'>{item.accountNumber}</span>}
                  </td>
                  <td className='py-2 text-right whitespace-nowrap'>
                    {draft && (
                      <>
                        <button className='text-blue-600 font-semibold text-sm mr-3' onClick={() => setAdjusting(item)}>
                          Adjust
                        </button>
                        <button
                          className='text-rose-600 font-semibold text-sm mr-3'
                          onClick={() => {
                            if (window.confirm(`Remove ${item.name} from this payroll?`))
                              act(() => removeItem({ runId: id, itemId: item._id }).unwrap());
                          }}
                        >
                          Remove
                        </button>
                      </>
                    )}
                    <button
                      className='text-gray-600 text-sm'
                      title='Download payslip'
                      onClick={() => exportWith(() => downloadPayslip(item, run.period, run.paid?.at))}
                    >
                      <FaFilePdf className='inline' />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <AdjustItem open={!!adjusting} setOpen={(v) => !v && setAdjusting(null)} runId={id} item={adjusting} />
      <ReturnRun
        open={returnOpen}
        setOpen={setReturnOpen}
        busy={reviewing}
        onConfirm={(note) => act(() => review({ id, decision: "return", note }).unwrap(), () => setReturnOpen(false))}
      />
      <PayRun
        open={payOpen}
        setOpen={setPayOpen}
        busy={paying}
        total={run.totals.net}
        onConfirm={(date) => act(() => pay({ id, date }).unwrap(), () => setPayOpen(false))}
      />
    </div>
  );
};

export default PayrollRun;
