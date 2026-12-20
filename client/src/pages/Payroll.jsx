import { Dialog } from "@headlessui/react";
import clsx from "clsx";
import moment from "moment";
import { useEffect, useState } from "react";
import { IoMdAdd } from "react-icons/io";
import { MdDelete } from "react-icons/md";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button, Loading, ModalWrapper, Title } from "../components";
import { Empty, Field, FormButtons, StatCard, errorText, inputClass, money } from "../components/ui";
import {
  useCreatePayrollRunMutation,
  useGetPayProfilesQuery,
  useGetPayrollRunsQuery,
  useSavePayProfileMutation,
} from "../redux/slices/api/payrollApiSlice";
import { useT } from "../utils/i18n";
import { periodLabel } from "../utils/payslip";
import { ROLE_LABELS } from "../utils/roles";

export const RUN_STATUS = {
  draft: { label: "Draft", style: "bg-gray-100 text-gray-700" },
  submitted: { label: "Waiting for approval", style: "bg-amber-100 text-amber-800" },
  approved: { label: "Approved", style: "bg-sky-100 text-sky-800" },
  paid: { label: "Paid", style: "bg-emerald-100 text-emerald-700" },
};

export const RunStatus = ({ status }) => (
  <span className={clsx("px-2 py-0.5 rounded-full text-xs font-semibold", RUN_STATUS[status]?.style)}>
    {RUN_STATUS[status]?.label || status}
  </span>
);

const sum = (lines = []) => lines.reduce((s, l) => s + (Number(l.amount) || 0), 0);

/* ---------------- Pay settings ---------------- */

const LinesEditor = ({ label, lines, setLines, placeholder }) => (
  <div className='flex flex-col gap-2'>
    <div className='flex items-center justify-between'>
      <span className='text-sm text-gray-700'>{label}</span>
      <button type='button' className='text-sm text-blue-600 font-semibold' onClick={() => setLines([...lines, { name: "", amount: "" }])}>
        + Add
      </button>
    </div>
    {lines.length === 0 && <p className='text-xs text-gray-400'>None</p>}
    {lines.map((line, i) => (
      <div key={i} className='flex gap-2'>
        <input
          className={inputClass}
          placeholder={placeholder}
          value={line.name}
          onChange={(e) => setLines(lines.map((l, j) => (j === i ? { ...l, name: e.target.value } : l)))}
        />
        <input
          type='number'
          min='0'
          step='0.01'
          className={`${inputClass} w-32`}
          placeholder='0.00'
          value={line.amount}
          onChange={(e) => setLines(lines.map((l, j) => (j === i ? { ...l, amount: e.target.value } : l)))}
        />
        <button type='button' aria-label='Remove' className='text-rose-600 px-1' onClick={() => setLines(lines.filter((_, j) => j !== i))}>
          <MdDelete size={20} />
        </button>
      </div>
    ))}
  </div>
);

const ProfileForm = ({ open, setOpen, employee }) => {
  const [save, { isLoading }] = useSavePayProfileMutation();
  const [form, setForm] = useState({});
  const [allowances, setAllowances] = useState([]);
  const [deductions, setDeductions] = useState([]);

  useEffect(() => {
    if (!open || !employee) return;
    const p = employee.profile || {};
    setForm({
      baseSalary: p.baseSalary ?? "",
      paymentMethod: p.paymentMethod || "bank",
      accountNumber: p.accountNumber || "",
      active: p.active ?? true,
    });
    setAllowances(p.allowances || []);
    setDeductions(p.deductions || []);
  }, [open, employee]);

  const set = (key) => (e) =>
    setForm((f) => ({ ...f, [key]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const gross = (Number(form.baseSalary) || 0) + sum(allowances);
  const net = Math.max(0, gross - sum(deductions));

  const submit = async (e) => {
    e.preventDefault();
    if (!(Number(form.baseSalary) >= 0)) return toast.error("Enter a valid salary.");
    const clean = (lines) => lines.filter((l) => l.name.trim()).map((l) => ({ name: l.name.trim(), amount: Number(l.amount) || 0 }));
    try {
      const res = await save({
        userId: employee._id,
        ...form,
        baseSalary: Number(form.baseSalary) || 0,
        allowances: clean(allowances),
        deductions: clean(deductions),
      }).unwrap();
      toast.success(res?.message);
      setOpen(false);
    } catch (err) {
      toast.error(errorText(err));
    }
  };

  return (
    <ModalWrapper open={open} setOpen={setOpen}>
      <form onSubmit={submit} className='flex flex-col gap-4'>
        <Dialog.Title as='h2' className='text-base font-bold text-gray-900'>
          PAY SETTINGS — {employee?.name}
        </Dialog.Title>
        <Field label='Monthly base salary (USD)'>
          <input type='number' min='0' step='0.01' className={inputClass} value={form.baseSalary} onChange={set("baseSalary")} />
        </Field>
        <LinesEditor label='Monthly allowances' lines={allowances} setLines={setAllowances} placeholder='e.g. Transport' />
        <LinesEditor label='Monthly deductions' lines={deductions} setLines={setDeductions} placeholder='e.g. Loan repayment' />
        <div className='flex gap-4'>
          <Field label='Payment method'>
            <select className={`${inputClass} capitalize`} value={form.paymentMethod} onChange={set("paymentMethod")}>
              <option value='bank'>Bank</option>
              <option value='mobile money'>Mobile money</option>
              <option value='cash'>Cash</option>
            </select>
          </Field>
          <Field label='Account / phone number'>
            <input className={inputClass} value={form.accountNumber} onChange={set("accountNumber")} />
          </Field>
        </div>
        <label className='flex items-center gap-2 text-sm'>
          <input type='checkbox' checked={!!form.active} onChange={set("active")} />
          Include in payroll
        </label>
        <p className='text-sm bg-gray-50 rounded px-3 py-2'>
          Gross {money(gross)} · Net {money(net)} per month
        </p>
        <FormButtons onCancel={() => setOpen(false)} busy={isLoading} />
      </form>
    </ModalWrapper>
  );
};

const PaySettings = () => {
  const { data: employees = [], isLoading } = useGetPayProfilesQuery();
  const [selected, setSelected] = useState(null);
  const [open, setOpen] = useState(false);

  if (isLoading) return <Loading />;

  const onPayroll = employees.filter((e) => e.profile?.active && e.profile?.baseSalary > 0);
  const monthly = onPayroll.reduce((s, e) => s + e.profile.baseSalary + sum(e.profile.allowances) - sum(e.profile.deductions), 0);

  return (
    <>
      <div className='grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5'>
        <StatCard label='On payroll' value={`${onPayroll.length} of ${employees.length}`} />
        <StatCard label='Monthly net (before bonuses)' value={money(monthly)} />
        <StatCard label='No salary set' value={employees.length - onPayroll.length} tone='text-amber-700' />
      </div>
      <div className='bg-white dark:bg-[#1f1f1f] px-2 md:px-4 py-4 shadow-md rounded overflow-x-auto'>
        <table className='w-full'>
          <thead className='border-b border-gray-300 text-left text-black'>
            <tr>
              <th className='py-2'>Employee</th>
              <th className='py-2'>Role</th>
              <th className='py-2 text-right'>Base salary</th>
              <th className='py-2 text-right'>Allowances</th>
              <th className='py-2 text-right'>Deductions</th>
              <th className='py-2'>Paid by</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {employees.map((e) => {
              const p = e.profile;
              return (
                <tr key={e._id} className={clsx("border-b border-gray-200 text-gray-600", p && !p.active && "opacity-50")}>
                  <td className='py-2'>
                    <p className='text-black'>{e.name}</p>
                    <p className='text-xs'>{e.title}</p>
                  </td>
                  <td className='py-2 text-sm'>{ROLE_LABELS[e.accessRole]}</td>
                  <td className='py-2 text-right'>{p ? money(p.baseSalary) : <span className='text-amber-700 text-sm'>Not set</span>}</td>
                  <td className='py-2 text-right text-emerald-700'>{p ? money(sum(p.allowances)) : "—"}</td>
                  <td className='py-2 text-right text-rose-700'>{p ? money(sum(p.deductions)) : "—"}</td>
                  <td className='py-2 text-sm capitalize'>
                    {p ? p.paymentMethod : "—"}
                    {p && !p.active && " (excluded)"}
                  </td>
                  <td className='py-2 text-right'>
                    <button
                      className='text-blue-600 font-semibold text-sm'
                      onClick={() => {
                        setSelected(e);
                        setOpen(true);
                      }}
                    >
                      {p ? "Edit" : "Set salary"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <ProfileForm open={open} setOpen={setOpen} employee={selected} />
    </>
  );
};

/* ---------------- Runs ---------------- */

const NewRun = ({ open, setOpen }) => {
  const navigate = useNavigate();
  const [create, { isLoading }] = useCreatePayrollRunMutation();
  const [period, setPeriod] = useState(moment().format("YYYY-MM"));

  const submit = async (e) => {
    e.preventDefault();
    try {
      const res = await create(period).unwrap();
      toast.success(res?.message);
      setOpen(false);
      navigate(`/payroll/${res.run._id}`);
    } catch (err) {
      toast.error(errorText(err));
    }
  };

  return (
    <ModalWrapper open={open} setOpen={setOpen}>
      <form onSubmit={submit} className='flex flex-col gap-4'>
        <Dialog.Title as='h2' className='text-base font-bold text-gray-900'>NEW PAYROLL</Dialog.Title>
        <Field label='Month' hint='Everyone with a salary under Pay settings is included. You can adjust bonuses before submitting.'>
          <input type='month' className={inputClass} value={period} onChange={(e) => setPeriod(e.target.value)} />
        </Field>
        <FormButtons onCancel={() => setOpen(false)} busy={isLoading} submitLabel='Create draft' />
      </form>
    </ModalWrapper>
  );
};

const Runs = () => {
  const { data: runs = [], isLoading } = useGetPayrollRunsQuery();
  const [open, setOpen] = useState(false);

  if (isLoading) return <Loading />;
  const paidThisYear = runs
    .filter((r) => r.status === "paid" && r.period.startsWith(moment().format("YYYY")))
    .reduce((s, r) => s + r.totals.net, 0);

  return (
    <>
      <div className='flex flex-wrap items-center justify-between gap-3 mb-5'>
        <div className='grid grid-cols-2 gap-4'>
          <StatCard label={`Paid in ${moment().format("YYYY")}`} value={money(paidThisYear)} />
          <StatCard label='Waiting for approval' value={runs.filter((r) => r.status === "submitted").length} tone='text-amber-700' />
        </div>
        <Button
          label='New Payroll'
          icon={<IoMdAdd className='text-lg' />}
          className='flex flex-row-reverse gap-1 items-center bg-blue-600 text-white rounded-md'
          onClick={() => setOpen(true)}
        />
      </div>
      {runs.length === 0 ? (
        <Empty>No payroll yet. Set salaries under Pay settings, then create a payroll for a month.</Empty>
      ) : (
        <div className='bg-white dark:bg-[#1f1f1f] px-2 md:px-4 py-4 shadow-md rounded overflow-x-auto'>
          <table className='w-full'>
            <thead className='border-b border-gray-300 text-left text-black'>
              <tr>
                <th className='py-2'>Month</th>
                <th className='py-2'>Status</th>
                <th className='py-2 text-center'>Employees</th>
                <th className='py-2 text-right'>Gross</th>
                <th className='py-2 text-right'>Net pay</th>
                <th className='py-2'>Paid on</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((r) => (
                <tr key={r._id} className='border-b border-gray-200 text-gray-600 hover:bg-gray-300/10'>
                  <td className='py-2'>
                    <Link to={`/payroll/${r._id}`} className='text-black font-medium hover:underline'>
                      {periodLabel(r.period)}
                    </Link>
                  </td>
                  <td className='py-2'><RunStatus status={r.status} /></td>
                  <td className='py-2 text-center'>{r.employees}</td>
                  <td className='py-2 text-right'>{money(r.totals.gross)}</td>
                  <td className='py-2 text-right font-semibold text-black'>{money(r.totals.net)}</td>
                  <td className='py-2 text-sm'>{r.paid?.at ? moment(r.paid.at).format("D MMM YYYY") : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <NewRun open={open} setOpen={setOpen} />
    </>
  );
};

const Payroll = () => {
  const t = useT();
  const [tab, setTab] = useState("runs");
  return (
    <div className='w-full flex flex-col gap-5'>
      <Title title={t("payroll")} />
      <div className='flex gap-2'>
        {[
          ["runs", "Payroll runs"],
          ["settings", "Pay settings"],
        ].map(([value, label]) => (
          <button
            key={value}
            onClick={() => setTab(value)}
            className={clsx("px-4 py-1.5 rounded-full text-sm font-semibold", tab === value ? "bg-blue-600 text-white" : "bg-white border")}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "runs" ? <Runs /> : <PaySettings />}
    </div>
  );
};

export default Payroll;
