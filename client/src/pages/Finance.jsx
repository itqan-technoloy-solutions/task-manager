import { Dialog } from "@headlessui/react";
import clsx from "clsx";
import moment from "moment";
import { useEffect, useState } from "react";
import { IoMdAdd } from "react-icons/io";
import { toast } from "sonner";
import { Button, ConfirmatioDialog, Loading, ModalWrapper, Title } from "../components";
import {
  Empty,
  Field,
  FormButtons,
  StatCard,
  errorText,
  inputClass,
  money,
  toDateInput,
} from "../components/ui";
import {
  useCreateFinanceMutation,
  useDeleteFinanceMutation,
  useGetClientsQuery,
  useGetFinancesQuery,
  useGetProjectsQuery,
  useUpdateFinanceMutation,
} from "../redux/slices/api/businessApiSlice";
import { useT } from "../utils/i18n";

const FinanceForm = ({ open, setOpen, record, projects, clients }) => {
  const [createFinance, { isLoading: creating }] = useCreateFinanceMutation();
  const [updateFinance, { isLoading: updating }] = useUpdateFinanceMutation();
  const [form, setForm] = useState({});

  useEffect(() => {
    if (!open) return;
    setForm({
      type: record?.type || "income",
      amount: record?.amount ?? "",
      category: record?.category || "",
      description: record?.description || "",
      date: toDateInput(record?.date || new Date()),
      project: record?.project?._id || "",
      client: record?.client?._id || "",
    });
  }, [open, record]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (!(Number(form.amount) > 0)) return toast.error("Amount must be greater than zero.");
    const body = { ...form, amount: Number(form.amount) };
    try {
      const res = record?._id
        ? await updateFinance({ _id: record._id, ...body }).unwrap()
        : await createFinance(body).unwrap();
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
          {record ? "EDIT RECORD" : "NEW RECORD"}
        </Dialog.Title>
        <div className='flex gap-2'>
          {["income", "expense"].map((type) => (
            <button
              type='button'
              key={type}
              onClick={() => setForm((f) => ({ ...f, type }))}
              className={clsx(
                "flex-1 py-2 rounded border text-sm font-semibold capitalize",
                form.type === type
                  ? type === "income"
                    ? "bg-emerald-600 text-white border-emerald-600"
                    : "bg-rose-600 text-white border-rose-600"
                  : "border-gray-300"
              )}
            >
              {type}
            </button>
          ))}
        </div>
        <div className='flex gap-4'>
          <Field label='Amount (USD)'>
            <input type='number' min='0.01' step='0.01' className={inputClass} value={form.amount} onChange={set("amount")} />
          </Field>
          <Field label='Date'>
            <input type='date' className={inputClass} value={form.date} onChange={set("date")} />
          </Field>
        </div>
        <Field label='Category' hint='e.g. Invoice, Salary, Hosting, Office'>
          <input className={inputClass} value={form.category} onChange={set("category")} />
        </Field>
        <Field label='Description'>
          <textarea rows={2} className={inputClass} value={form.description} onChange={set("description")} />
        </Field>
        <div className='flex gap-4'>
          <Field label='Project'>
            <select className={inputClass} value={form.project} onChange={set("project")}>
              <option value=''>— None —</option>
              {projects.map((p) => (
                <option key={p._id} value={p._id}>{p.name}</option>
              ))}
            </select>
          </Field>
          <Field label='Client'>
            <select className={inputClass} value={form.client} onChange={set("client")}>
              <option value=''>— None —</option>
              {clients.map((c) => (
                <option key={c._id} value={c._id}>{c.name}</option>
              ))}
            </select>
          </Field>
        </div>
        <FormButtons onCancel={() => setOpen(false)} busy={creating || updating} />
      </form>
    </ModalWrapper>
  );
};

const csvCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

const Finance = () => {
  const t = useT();
  const [filters, setFilters] = useState({
    search: "",
    type: "",
    project: "",
    client: "",
    dateFrom: "",
    dateTo: "",
  });
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const { data, isLoading, isFetching } = useGetFinancesQuery({ ...filters, page, pageSize });
  const { data: projects = [] } = useGetProjectsQuery({});
  const { data: clients = [] } = useGetClientsQuery({});
  const [deleteFinance] = useDeleteFinanceMutation();

  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const records = data?.data || [];
  const summary = data?.summary || { income: 0, expense: 0, net: 0 };
  const pagination = data?.pagination || { page: 1, totalPages: 1, total: 0 };
  const hasFilters = Object.values(filters).some(Boolean);

  const setFilter = (key) => (e) => {
    setFilters((f) => ({ ...f, [key]: e.target.value }));
    setPage(1);
  };

  const onEdit = (r) => {
    setSelected(r);
    setOpen(true);
  };
  const confirmDelete = async () => {
    try {
      const res = await deleteFinance(selected._id).unwrap();
      toast.success(res?.message);
      setConfirmOpen(false);
    } catch (err) {
      toast.error(errorText(err));
    }
  };

  // Exports the current page's rows as CSV (Excel/PDF exports live on Reports).
  const exportCsv = () => {
    const rows = [
      ["Date", "Type", "Amount", "Category", "Description", "Project", "Client"],
      ...records.map((r) => [
        moment(r.date).format("YYYY-MM-DD"),
        r.type,
        r.amount,
        r.category,
        r.description,
        r.project?.name,
        r.client?.name,
      ]),
    ];
    const blob = new Blob([rows.map((r) => r.map(csvCell).join(",")).join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `finance-${moment().format("YYYY-MM-DD")}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className='w-full flex flex-col gap-5'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <Title title={t("finance")} />
        <div className='flex gap-2'>
          <Button label='Export CSV' onClick={exportCsv} disabled={!records.length} className='border text-sm font-semibold bg-white' />
          <Button
            label='New Record'
            icon={<IoMdAdd className='text-lg' />}
            className='flex flex-row-reverse gap-1 items-center bg-blue-600 text-white rounded-md 2xl:py-2.5'
            onClick={() => onEdit(null)}
          />
        </div>
      </div>

      <div className='grid grid-cols-1 sm:grid-cols-3 gap-4'>
        <StatCard label={t("income")} value={money(summary.income)} tone='text-emerald-700' />
        <StatCard label={t("expense")} value={money(summary.expense)} tone='text-rose-700' />
        <StatCard
          label={t("net_profit")}
          value={money(summary.net)}
          tone={summary.net >= 0 ? "text-emerald-700" : "text-rose-700"}
          sub={hasFilters ? "For the current filters" : "All records"}
        />
      </div>

      <div className='bg-white dark:bg-[#1f1f1f] shadow-md rounded p-4 flex flex-wrap gap-3 items-end'>
        <Field label='Search' className='max-w-[14rem]'>
          <input className={inputClass} value={filters.search} onChange={setFilter("search")} placeholder='Description or category' />
        </Field>
        <Field label='Type' className='max-w-[9rem]'>
          <select className={inputClass} value={filters.type} onChange={setFilter("type")}>
            <option value=''>All</option>
            <option value='income'>Income</option>
            <option value='expense'>Expense</option>
          </select>
        </Field>
        <Field label='Project' className='max-w-[12rem]'>
          <select className={inputClass} value={filters.project} onChange={setFilter("project")}>
            <option value=''>All</option>
            <option value='none'>No project</option>
            {projects.map((p) => (
              <option key={p._id} value={p._id}>{p.name}</option>
            ))}
          </select>
        </Field>
        <Field label='Client' className='max-w-[12rem]'>
          <select className={inputClass} value={filters.client} onChange={setFilter("client")}>
            <option value=''>All</option>
            <option value='none'>No client</option>
            {clients.map((c) => (
              <option key={c._id} value={c._id}>{c.name}</option>
            ))}
          </select>
        </Field>
        <Field label='From' className='max-w-[10rem]'>
          <input type='date' className={inputClass} value={filters.dateFrom} onChange={setFilter("dateFrom")} />
        </Field>
        <Field label='To' className='max-w-[10rem]'>
          <input type='date' className={inputClass} value={filters.dateTo} onChange={setFilter("dateTo")} />
        </Field>
        {hasFilters && (
          <button
            className='text-sm text-blue-600 font-semibold pb-2'
            onClick={() => {
              setFilters({ search: "", type: "", project: "", client: "", dateFrom: "", dateTo: "" });
              setPage(1);
            }}
          >
            Clear filters
          </button>
        )}
      </div>

      {isLoading ? (
        <Loading />
      ) : records.length === 0 ? (
        <Empty>{hasFilters ? "No records match these filters." : "No finance records yet."}</Empty>
      ) : (
        <div className={clsx("bg-white dark:bg-[#1f1f1f] px-2 md:px-4 py-4 shadow-md rounded overflow-x-auto", isFetching && "opacity-60")}>
          <table className='w-full'>
            <thead className='border-b border-gray-300 text-left text-black'>
              <tr>
                <th className='py-2'>Date</th>
                <th className='py-2'>Description</th>
                <th className='py-2'>Category</th>
                <th className='py-2'>Project / Client</th>
                <th className='py-2 text-right'>Amount</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {records.map((r) => (
                <tr key={r._id} className='border-b border-gray-200 text-gray-600 hover:bg-gray-300/10'>
                  <td className='py-2 text-sm whitespace-nowrap'>{moment(r.date).format("D MMM YYYY")}</td>
                  <td className='py-2 text-black'>{r.description || "—"}</td>
                  <td className='py-2 text-sm'>{r.category || "—"}</td>
                  <td className='py-2 text-sm'>
                    {[r.project?.name, r.client?.name].filter(Boolean).join(" · ") || "—"}
                  </td>
                  <td className={clsx("py-2 text-right font-semibold whitespace-nowrap", r.type === "income" ? "text-emerald-700" : "text-rose-700")}>
                    {r.type === "income" ? "+" : "−"}
                    {money(r.amount)}
                  </td>
                  <td className='py-2'>
                    <div className='flex gap-4 justify-end text-sm font-semibold'>
                      <button className='text-blue-600' onClick={() => onEdit(r)}>Edit</button>
                      <button
                        className='text-red-700'
                        onClick={() => {
                          setSelected(r);
                          setConfirmOpen(true);
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className='flex items-center justify-between pt-4 text-sm'>
            <span className='text-gray-500'>
              {pagination.total} record{pagination.total === 1 ? "" : "s"}
            </span>
            <div className='flex items-center gap-3'>
              <Button label='Previous' disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className='border' />
              <span>
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <Button label='Next' disabled={page >= pagination.totalPages} onClick={() => setPage((p) => p + 1)} className='border' />
            </div>
          </div>
        </div>
      )}

      <FinanceForm open={open} setOpen={setOpen} record={selected} projects={projects} clients={clients} />
      <ConfirmatioDialog open={confirmOpen} setOpen={setConfirmOpen} msg='Delete this finance record?' onClick={confirmDelete} />
    </div>
  );
};

export default Finance;
