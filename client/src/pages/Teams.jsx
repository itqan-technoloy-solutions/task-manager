import { Dialog } from "@headlessui/react";
import clsx from "clsx";
import { useEffect, useState } from "react";
import { IoMdAdd } from "react-icons/io";
import { useSelector } from "react-redux";
import { toast } from "sonner";
import {
  Button,
  ConfirmatioDialog,
  Loading,
  ModalWrapper,
  Title,
} from "../components";
import {
  useCreateTeamMutation,
  useDeleteTeamMutation,
  useGetTeamsQuery,
  useUpdateTeamMutation,
} from "../redux/slices/api/teamApiSlice";
import { useGetTeamListsQuery } from "../redux/slices/api/userApiSlice";
import { getInitials } from "../utils";
import { ROLE_LABELS, ROLE_STYLES, isAdmin, isManager } from "../utils/roles";

const inputClass =
  "w-full border border-gray-300 rounded px-3 py-2 outline-none focus:ring-2 ring-blue-300";

const TeamForm = ({ open, setOpen, team }) => {
  const { user } = useSelector((state) => state.auth);
  const admin = isAdmin(user);
  const { data: users = [] } = useGetTeamListsQuery({ search: "" }, { skip: !open });
  const [createTeam, { isLoading: creating }] = useCreateTeamMutation();
  const [updateTeam, { isLoading: updating }] = useUpdateTeamMutation();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [manager, setManager] = useState("");
  const [members, setMembers] = useState([]);

  useEffect(() => {
    if (!open) return;
    setName(team?.name || "");
    setDescription(team?.description || "");
    setManager(team?.manager?._id || (admin ? "" : user?._id));
    setMembers((team?.members || []).map((m) => m._id));
  }, [open, team, admin, user?._id]);

  const managers = users.filter((u) => u.accessRole === "manager");
  // Admins: staff and managers (if they also do hands-on work).
  // Managers: staff with no team, or already in this team.
  const memberOptions = users.filter((u) =>
    admin
      ? ["staff", "manager"].includes(u.accessRole)
      : u.accessRole === "staff" && (!u.team || u.team._id === team?._id)
  );

  const toggleMember = (id) =>
    setMembers((list) =>
      list.includes(id) ? list.filter((x) => x !== id) : [...list, id]
    );

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return toast.error("Team name is required.");
    const body = { name, description, members };
    if (admin) body.manager = manager || null;
    try {
      const res = team?._id
        ? await updateTeam({ _id: team._id, ...body }).unwrap()
        : await createTeam(body).unwrap();
      toast.success(res?.message);
      setOpen(false);
    } catch (err) {
      toast.error(err?.data?.message || err.error || "Something went wrong.");
    }
  };

  return (
    <ModalWrapper open={open} setOpen={setOpen}>
      <form onSubmit={submit} className='flex flex-col gap-4'>
        <Dialog.Title as='h2' className='text-lg font-semibold text-slate-900 mb-1'>
          {team ? "EDIT TEAM" : "NEW TEAM"}
        </Dialog.Title>

        <label className='flex flex-col gap-1'>
          <span>Team name</span>
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
        </label>

        <label className='flex flex-col gap-1'>
          <span>Description</span>
          <textarea
            rows={2}
            className={inputClass}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>

        {admin ? (
        <label className='flex flex-col gap-1'>
          <span>Manager</span>
          <select className={inputClass} value={manager} onChange={(e) => setManager(e.target.value)}>
            <option value=''>— No manager —</option>
            {managers.map((m) => (
              <option key={m._id} value={m._id}>
                {m.name}
              </option>
            ))}
          </select>
          {managers.length === 0 && (
            <span className='text-xs text-gray-500'>
              No users have the Manager role yet. Set it on the Users page.
            </span>
          )}
        </label>
        ) : (
          <p className='text-sm text-slate-600'>
            You lead this team. You can add staff who are not in another team.
          </p>
        )}

        <div className='flex flex-col gap-1'>
          <span>Members</span>
          <div className='max-h-48 overflow-y-auto border border-gray-300 rounded divide-y'>
            {memberOptions.length === 0 && (
              <p className='p-3 text-sm text-gray-500'>
                {admin ? "No staff users yet." : "No staff without a team. Add staff on the Users page first."}
              </p>
            )}
            {memberOptions.map((u) => {
              const elsewhere = u.team && u.team._id !== team?._id;
              return (
                <label key={u._id} className='flex items-center gap-3 px-3 py-2 cursor-pointer'>
                  <input
                    type='checkbox'
                    checked={members.includes(u._id)}
                    onChange={() => toggleMember(u._id)}
                  />
                  <span className='flex-1'>{u.name}</span>
                  {elsewhere && (
                    <span className='text-xs text-amber-700'>
                      in {u.team.name} (will move)
                    </span>
                  )}
                </label>
              );
            })}
          </div>
        </div>

        <div className='flex flex-row-reverse gap-3'>
          <Button
            type='submit'
            label={creating || updating ? "Saving..." : "Save"}
            disabled={creating || updating}
            className='bg-blue-600 px-8 text-sm font-semibold text-white hover:bg-blue-700'
          />
          <Button
            label='Cancel'
            onClick={() => setOpen(false)}
            className='px-5 text-sm font-semibold text-gray-900 border'
          />
        </div>
      </form>
    </ModalWrapper>
  );
};

const TeamCard = ({ team, admin, onEdit, onDelete }) => (
  <div className='card p-5 flex flex-col gap-4'>
    <div className='flex justify-between gap-4'>
      <div>
        <h3 className='text-lg font-semibold text-gray-900'>{team.name}</h3>
        {team.description && <p className='text-sm text-gray-500'>{team.description}</p>}
      </div>
      {admin && (
        <div className='flex gap-3 text-sm'>
          <Button label='Edit' onClick={() => onEdit(team)} className='text-blue-600 font-semibold sm:px-0' />
          <Button label='Delete' onClick={() => onDelete(team)} className='text-red-700 font-semibold sm:px-0' />
        </div>
      )}
    </div>

    <p className='text-sm'>
      <span className='text-gray-500'>Manager: </span>
      <span className='font-medium'>{team.manager?.name || "None"}</span>
    </p>

    <div>
      <p className='text-sm text-gray-500 mb-2'>Members ({team.members.length})</p>
      {team.members.length === 0 ? (
        <p className='text-sm text-gray-400'>No members yet.</p>
      ) : (
        <ul className='flex flex-col gap-2'>
          {team.members.map((m) => (
            <li key={m._id} className='flex items-center gap-3'>
              <div className='w-8 h-8 rounded-full bg-blue-700 text-white text-xs flex items-center justify-center'>
                {getInitials(m.name)}
              </div>
              <span className={clsx("flex-1", !m.isActive && "line-through text-gray-400")}>
                {m.name}
              </span>
              <span className={clsx("px-2 rounded-full text-xs", ROLE_STYLES[m.accessRole])}>
                {ROLE_LABELS[m.accessRole]}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  </div>
);

const Teams = () => {
  const { user } = useSelector((state) => state.auth);
  const admin = isAdmin(user);
  const manager = isManager(user);
  const { data: teams = [], isLoading } = useGetTeamsQuery();
  // A manager leads at most one team: they can create it if they have none.
  const canCreate = admin || (manager && teams.length === 0);
  const canEdit = (team) => admin || (manager && team.manager?._id === user?._id);
  const [deleteTeam] = useDeleteTeamMutation();

  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const onEdit = (team) => {
    setSelected(team);
    setOpen(true);
  };
  const onDelete = (team) => {
    setSelected(team);
    setConfirmOpen(true);
  };
  const confirmDelete = async () => {
    try {
      const res = await deleteTeam(selected._id).unwrap();
      toast.success(res?.message);
      setConfirmOpen(false);
    } catch (err) {
      toast.error(err?.data?.message || err.error);
    }
  };

  if (isLoading) return <div className='py-10'><Loading /></div>;

  return (
    <div className='w-full flex flex-col gap-6'>
      <div className='flex items-center justify-between'>
        <Title title={admin ? "Teams" : "My Team"} />
        {canCreate && (
          <Button
            label='New Team'
            icon={<IoMdAdd className='text-lg' />}
            className='flex flex-row-reverse gap-1 items-center bg-blue-600 text-white rounded-md 2xl:py-2.5'
            onClick={() => onEdit(null)}
          />
        )}
      </div>

      {teams.length === 0 ? (
        <p className='py-10 text-center text-gray-500'>
          {admin ? "No teams yet. Create one to group staff under a manager." : "You don't lead a team yet. Create one with New Team, then add your staff."}
        </p>
      ) : (
        <div className='grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5'>
          {teams.map((t) => (
            <TeamCard key={t._id} team={t} admin={canEdit(t)} onEdit={onEdit} onDelete={onDelete} />
          ))}
        </div>
      )}

      {(admin || manager) && <TeamForm open={open} setOpen={setOpen} team={selected} />}
      <ConfirmatioDialog
        open={confirmOpen}
        setOpen={setConfirmOpen}
        msg={`Delete team "${selected?.name}"? Its members will be left without a team.`}
        onClick={confirmDelete}
      />
    </div>
  );
};

export default Teams;
