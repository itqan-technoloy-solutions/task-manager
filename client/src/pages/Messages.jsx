import { Dialog } from "@headlessui/react";
import clsx from "clsx";
import moment from "moment";
import { useEffect, useState } from "react";
import { IoMdAdd } from "react-icons/io";
import { MdCampaign } from "react-icons/md";
import { useSelector } from "react-redux";
import { toast } from "sonner";
import { Button, Loading, ModalWrapper, Title } from "../components";
import { Empty, Field, FormButtons, errorText, inputClass } from "../components/ui";
import {
  useBroadcastMessageMutation,
  useDeleteMessageMutation,
  useGetContactsQuery,
  useGetMessagesQuery,
  useMarkMessageReadMutation,
  useSendMessageMutation,
} from "../redux/slices/api/messageApiSlice";
import { useT } from "../utils/i18n";
import { ROLE_LABELS, isAdmin, isManager } from "../utils/roles";

const Compose = ({ open, setOpen, mode, mailEnabled, replyTo }) => {
  const { user } = useSelector((state) => state.auth);
  const { data: contacts = [] } = useGetContactsQuery(undefined, { skip: !open || mode !== "direct" });
  const [sendMessage, { isLoading: sending }] = useSendMessageMutation();
  const [broadcast, { isLoading: broadcasting }] = useBroadcastMessageMutation();
  const [form, setForm] = useState({});

  useEffect(() => {
    if (open)
      setForm({
        receiver: replyTo?.sender?._id || "",
        subject: replyTo ? `Re: ${replyTo.subject || "your message"}` : "",
        content: "",
        sendEmail: false,
        accessRole: "",
      });
  }, [open, replyTo]);

  const set = (key) => (e) =>
    setForm((f) => ({ ...f, [key]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.content?.trim()) return toast.error("Write a message first.");
    if (mode === "direct" && !form.receiver) return toast.error("Choose who to send it to.");
    try {
      const res =
        mode === "direct"
          ? await sendMessage(form).unwrap()
          : await broadcast(form).unwrap();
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
          {mode === "direct" ? "NEW MESSAGE" : "MESSAGE MANY PEOPLE"}
        </Dialog.Title>

        {mode === "direct" ? (
          <Field label='To'>
            <select className={inputClass} value={form.receiver} onChange={set("receiver")}>
              <option value=''>Choose a person</option>
              {contacts.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} — {ROLE_LABELS[c.accessRole]}
                </option>
              ))}
            </select>
          </Field>
        ) : isAdmin(user) ? (
          <Field label='Send to'>
            <select className={inputClass} value={form.accessRole} onChange={set("accessRole")}>
              <option value=''>Everyone</option>
              {Object.entries(ROLE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  All {label} users
                </option>
              ))}
            </select>
          </Field>
        ) : (
          <p className='text-sm text-gray-600'>This goes to everyone in your team.</p>
        )}

        <Field label='Subject (optional)'>
          <input className={inputClass} value={form.subject || ""} onChange={set("subject")} maxLength={200} />
        </Field>
        <Field label='Message'>
          <textarea rows={5} className={inputClass} value={form.content || ""} onChange={set("content")} maxLength={5000} />
        </Field>

        <label className={clsx("flex items-center gap-2 text-sm", !mailEnabled && "text-gray-400")}>
          <input type='checkbox' checked={!!form.sendEmail} onChange={set("sendEmail")} disabled={!mailEnabled} />
          Also send by email
          {!mailEnabled && <span className='text-xs'>(email is not set up on the server)</span>}
        </label>

        <FormButtons onCancel={() => setOpen(false)} busy={sending || broadcasting} submitLabel='Send' />
      </form>
    </ModalWrapper>
  );
};

const Messages = () => {
  const t = useT();
  const { user } = useSelector((state) => state.auth);
  const [box, setBox] = useState("inbox");
  const { data, isLoading } = useGetMessagesQuery(box);
  const [markRead] = useMarkMessageReadMutation();
  const [deleteMessage] = useDeleteMessageMutation();
  const [openId, setOpenId] = useState(null);
  const [compose, setCompose] = useState({ open: false, mode: "direct", replyTo: null });

  const messages = data?.messages || [];
  const unread = messages.filter((m) => !m.readAt).length;
  const canBroadcast = isAdmin(user) || isManager(user);

  const toggle = (m) => {
    setOpenId(openId === m._id ? null : m._id);
    if (box === "inbox" && !m.readAt) markRead(m._id);
  };
  const remove = async (m) => {
    try {
      await deleteMessage(m._id).unwrap();
      toast.success("Message deleted.");
    } catch (err) {
      toast.error(errorText(err));
    }
  };

  return (
    <div className='w-full max-w-4xl flex flex-col gap-5'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <Title title={t("messages")} />
        <div className='flex gap-2'>
          {canBroadcast && (
            <Button
              label='Message team'
              icon={<MdCampaign className='text-lg' />}
              className='flex flex-row-reverse gap-1 items-center border bg-white text-sm font-semibold'
              onClick={() => setCompose({ open: true, mode: "broadcast", replyTo: null })}
            />
          )}
          <Button
            label='New Message'
            icon={<IoMdAdd className='text-lg' />}
            className='flex flex-row-reverse gap-1 items-center bg-blue-600 text-white rounded-md'
            onClick={() => setCompose({ open: true, mode: "direct", replyTo: null })}
          />
        </div>
      </div>

      <div className='flex gap-2'>
        {[
          ["inbox", "Inbox"],
          ["sent", "Sent"],
        ].map(([value, label]) => (
          <button
            key={value}
            onClick={() => setBox(value)}
            className={clsx(
              "px-4 py-1.5 rounded-full text-sm font-semibold",
              box === value ? "bg-blue-600 text-white" : "bg-white border"
            )}
          >
            {label}
            {value === "inbox" && box === "inbox" && unread > 0 && ` (${unread})`}
          </button>
        ))}
        {box === "inbox" && unread > 0 && (
          <button className='text-sm text-blue-600 font-semibold ml-auto' onClick={() => markRead("all")}>
            Mark all read
          </button>
        )}
      </div>

      {isLoading ? (
        <Loading />
      ) : messages.length === 0 ? (
        <Empty>{box === "inbox" ? "No messages yet." : "You have not sent any messages."}</Empty>
      ) : (
        <ul className='bg-white dark:bg-[#1f1f1f] shadow-md rounded divide-y divide-gray-100'>
          {messages.map((m) => {
            const other = box === "inbox" ? m.sender : m.receiver;
            const isOpen = openId === m._id;
            const isUnread = box === "inbox" && !m.readAt;
            return (
              <li key={m._id} className='px-4 py-3'>
                <button onClick={() => toggle(m)} className='w-full text-left flex items-start gap-3'>
                  <span className={clsx("mt-2 w-2 h-2 rounded-full shrink-0", isUnread ? "bg-blue-600" : "bg-transparent")} />
                  <div className='flex-1 min-w-0'>
                    <div className='flex items-center gap-2'>
                      <span className={clsx("text-gray-900", isUnread && "font-bold")}>
                        {box === "inbox" ? "" : "To: "}
                        {other?.name || "Deleted user"}
                      </span>
                      {m.isBroadcast && (
                        <span className='text-xs px-2 rounded-full bg-violet-100 text-violet-700'>Team message</span>
                      )}
                      {m.emailed && <span className='text-xs text-gray-400'>· emailed</span>}
                      <span className='ml-auto text-xs text-gray-500 whitespace-nowrap'>{moment(m.createdAt).fromNow()}</span>
                    </div>
                    <p className={clsx("text-sm", isUnread ? "text-gray-900 font-semibold" : "text-gray-600")}>
                      {m.subject || "(no subject)"}
                    </p>
                    {!isOpen && <p className='text-sm text-gray-500 truncate'>{m.content}</p>}
                  </div>
                </button>
                {isOpen && (
                  <div className='pl-5 pt-3'>
                    <p className='whitespace-pre-line text-gray-800'>{m.content}</p>
                    <div className='flex gap-4 mt-3 text-sm font-semibold'>
                      {box === "inbox" && m.sender && (
                        <button className='text-blue-600' onClick={() => setCompose({ open: true, mode: "direct", replyTo: m })}>
                          Reply
                        </button>
                      )}
                      <button className='text-red-700' onClick={() => remove(m)}>
                        Delete
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <Compose
        open={compose.open}
        setOpen={(v) => setCompose((c) => ({ ...c, open: v }))}
        mode={compose.mode}
        replyTo={compose.replyTo}
        mailEnabled={!!data?.mailEnabled}
      />
    </div>
  );
};

export default Messages;
