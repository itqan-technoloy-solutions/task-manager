import { Dialog } from "@headlessui/react";
import { useEffect, useState } from "react";
import { IoMdAdd } from "react-icons/io";
import { toast } from "sonner";
import { Button, ConfirmatioDialog, Loading, ModalWrapper, Title } from "../components";
import { Empty, Field, FormButtons, errorText, inputClass, money } from "../components/ui";
import {
  useCreateClientMutation,
  useDeleteClientMutation,
  useGetClientsQuery,
  useUpdateClientMutation,
} from "../redux/slices/api/businessApiSlice";
import { useT } from "../utils/i18n";

const FIELDS = [
  ["name", "Name"],
  ["company", "Company"],
  ["email", "Email"],
  ["phone", "Phone"],
  ["address", "Address"],
];

const ClientForm = ({ open, setOpen, client }) => {
  const [createClient, { isLoading: creating }] = useCreateClientMutation();
  const [updateClient, { isLoading: updating }] = useUpdateClientMutation();
  const [form, setForm] = useState({});

  useEffect(() => {
    if (open) {
      setForm(Object.fromEntries([...FIELDS.map(([k]) => k), "notes"].map((k) => [k, client?.[k] || ""])));
    }
  }, [open, client]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name?.trim()) return toast.error("Client name is required.");
    try {
      const res = client?._id
        ? await updateClient({ _id: client._id, ...form }).unwrap()
        : await createClient(form).unwrap();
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
          {client ? "EDIT CLIENT" : "NEW CLIENT"}
        </Dialog.Title>
        {FIELDS.map(([key, label]) => (
          <Field key={key} label={label}>
            <input
              type={key === "email" ? "email" : "text"}
              className={inputClass}
              value={form[key] || ""}
              onChange={set(key)}
            />
          </Field>
        ))}
        <Field label='Notes'>
          <textarea rows={2} className={inputClass} value={form.notes || ""} onChange={set("notes")} />
        </Field>
        <FormButtons onCancel={() => setOpen(false)} busy={creating || updating} />
      </form>
    </ModalWrapper>
  );
};

const Clients = () => {
  const t = useT();
  const [search, setSearch] = useState("");
  const { data: clients = [], isLoading } = useGetClientsQuery({ search });
  const [deleteClient] = useDeleteClientMutation();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const onEdit = (c) => {
    setSelected(c);
    setOpen(true);
  };
  const confirmDelete = async () => {
    try {
      const res = await deleteClient(selected._id).unwrap();
      toast.success(res?.message);
      setConfirmOpen(false);
    } catch (err) {
      toast.error(errorText(err));
    }
  };

  return (
    <div className='w-full flex flex-col gap-5'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <Title title={t("clients")} />
        <Button
          label='New Client'
          icon={<IoMdAdd className='text-lg' />}
          className='flex flex-row-reverse gap-1 items-center bg-blue-600 text-white rounded-md 2xl:py-2.5'
          onClick={() => onEdit(null)}
        />
      </div>

      <input
        placeholder='Search clients'
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className={`${inputClass} max-w-xs bg-white`}
      />

      {isLoading ? (
        <Loading />
      ) : clients.length === 0 ? (
        <Empty>No clients yet.</Empty>
      ) : (
        <div className='bg-white dark:bg-[#1f1f1f] px-2 md:px-4 py-4 shadow-md rounded overflow-x-auto'>
          <table className='w-full'>
            <thead className='border-b border-gray-300 text-left text-black'>
              <tr>
                <th className='py-2'>Name</th>
                <th className='py-2'>Contact</th>
                <th className='py-2 text-center'>Projects</th>
                <th className='py-2 text-right'>Income</th>
                <th className='py-2 text-right'>Expense</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {clients.map((c) => (
                <tr key={c._id} className='border-b border-gray-200 text-gray-600 hover:bg-gray-300/10'>
                  <td className='py-2'>
                    <p className='text-black font-medium'>{c.name}</p>
                    {c.company && <p className='text-xs'>{c.company}</p>}
                  </td>
                  <td className='py-2 text-sm'>
                    {c.email && <p>{c.email}</p>}
                    {c.phone && <p>{c.phone}</p>}
                  </td>
                  <td className='py-2 text-center'>{c.projectCount}</td>
                  <td className='py-2 text-right text-emerald-700'>{money(c.income)}</td>
                  <td className='py-2 text-right text-rose-700'>{money(c.expense)}</td>
                  <td className='py-2'>
                    <div className='flex gap-4 justify-end text-sm font-semibold'>
                      <button className='text-blue-600' onClick={() => onEdit(c)}>Edit</button>
                      <button
                        className='text-red-700'
                        onClick={() => {
                          setSelected(c);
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
        </div>
      )}

      <ClientForm open={open} setOpen={setOpen} client={selected} />
      <ConfirmatioDialog
        open={confirmOpen}
        setOpen={setConfirmOpen}
        msg={`Delete client "${selected?.name}"? Their projects and finance records are kept but unlinked.`}
        onClick={confirmDelete}
      />
    </div>
  );
};

export default Clients;
