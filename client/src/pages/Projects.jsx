import { Dialog } from "@headlessui/react";
import moment from "moment";
import { useEffect, useState } from "react";
import { IoMdAdd } from "react-icons/io";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Button, ConfirmatioDialog, Loading, ModalWrapper, Title } from "../components";
import {
  Empty,
  Field,
  FormButtons,
  ProgressBar,
  StatusBadge,
  errorText,
  inputClass,
  money,
  toDateInput,
} from "../components/ui";
import {
  useCreateProjectMutation,
  useDeleteProjectMutation,
  useGetClientsQuery,
  useGetProjectsQuery,
  useUpdateProjectMutation,
} from "../redux/slices/api/businessApiSlice";
import { useGetTeamsQuery } from "../redux/slices/api/teamApiSlice";
import { useT } from "../utils/i18n";
import { canManageProjects, canSeeMoney, roleOf } from "../utils/roles";

const STATUSES = ["planning", "active", "on hold", "completed"];

export const ProjectForm = ({ open, setOpen, project }) => {
  const { user } = useSelector((state) => state.auth);
  const money = canSeeMoney(user);
  const { data: clients = [] } = useGetClientsQuery(undefined, { skip: !open });
  const { data: teams = [] } = useGetTeamsQuery(undefined, { skip: !open });
  const [createProject, { isLoading: creating }] = useCreateProjectMutation();
  const [updateProject, { isLoading: updating }] = useUpdateProjectMutation();
  const [form, setForm] = useState({});

  useEffect(() => {
    if (!open) return;
    setForm({
      name: project?.name || "",
      description: project?.description || "",
      status: project?.status || "planning",
      budget: project?.budget ?? "",
      client: project?.client?._id || project?.client || "",
      team: project?.team?._id || project?.team || "",
      startDate: toDateInput(project?.startDate),
      endDate: toDateInput(project?.endDate),
    });
  }, [open, project]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name?.trim()) return toast.error("Project name is required.");
    if (form.startDate && form.endDate && form.endDate < form.startDate)
      return toast.error("End date is before the start date.");
    const body = { ...form, budget: Number(form.budget) || 0 };
    if (!money) delete body.budget; // managers never set the budget
    try {
      const res = project?._id
        ? await updateProject({ _id: project._id, ...body }).unwrap()
        : await createProject(body).unwrap();
      toast.success(res?.message);
      setOpen(false);
    } catch (err) {
      toast.error(errorText(err));
    }
  };

  return (
    <ModalWrapper open={open} setOpen={setOpen}>
      <form onSubmit={submit} className='flex flex-col gap-4'>
        <Dialog.Title as='h2' className='text-lg font-semibold text-slate-900 mb-1'>
          {project ? "EDIT PROJECT" : "NEW PROJECT"}
        </Dialog.Title>
        <Field label='Name'>
          <input className={inputClass} value={form.name || ""} onChange={set("name")} />
        </Field>
        <Field label='Description'>
          <textarea rows={2} className={inputClass} value={form.description || ""} onChange={set("description")} />
        </Field>
        <div className='flex gap-4'>
          <Field label='Status'>
            <select className={inputClass} value={form.status} onChange={set("status")}>
              {STATUSES.map((s) => (
                <option key={s} value={s} className='capitalize'>
                  {s}
                </option>
              ))}
            </select>
          </Field>
          {money && (
            <Field label='Budget (USD)'>
              <input type='number' min='0' step='0.01' className={inputClass} value={form.budget} onChange={set("budget")} />
            </Field>
          )}
        </div>
        <div className='flex gap-4'>
          <Field label='Client'>
            <select className={inputClass} value={form.client} onChange={set("client")}>
              <option value=''>— None —</option>
              {clients.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label='Team' hint="The team's manager can see this project.">
            <select className={inputClass} value={form.team} onChange={set("team")}>
              <option value=''>— None —</option>
              {teams.map((t) => (
                <option key={t._id} value={t._id}>
                  {t.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className='flex gap-4'>
          <Field label='Start date'>
            <input type='date' className={inputClass} value={form.startDate} onChange={set("startDate")} />
          </Field>
          <Field label='End date'>
            <input type='date' className={inputClass} value={form.endDate} onChange={set("endDate")} />
          </Field>
        </div>
        <FormButtons onCancel={() => setOpen(false)} busy={creating || updating} />
      </form>
    </ModalWrapper>
  );
};

const ProjectCard = ({ project, admin, onEdit, onDelete }) => {
  const p = project.progress;
  return (
    <div className='card p-5 flex flex-col gap-3'>
      <div className='flex items-start justify-between gap-3'>
        <div>
          <Link to={`/projects/${project._id}`} className='text-lg font-semibold text-gray-900 hover:underline'>
            {project.name}
          </Link>
          {project.client?.name && <p className='text-sm text-gray-500'>{project.client.name}</p>}
        </div>
        <StatusBadge status={project.status} />
      </div>

      {project.description && <p className='text-sm text-gray-600 line-clamp-2'>{project.description}</p>}

      <div>
        <ProgressBar percent={p.percent} />
        <p className='text-xs text-gray-500 mt-1'>
          {p.accepted} of {p.total} tasks accepted
          {p.pendingReview > 0 && ` · ${p.pendingReview} pending review`}
        </p>
      </div>

      {project.finance && (
        <div className='grid grid-cols-3 gap-2 text-sm'>
          <div>
            <p className='text-gray-500 text-xs'>Budget</p>
            <p className='font-semibold'>{money(project.budget)}</p>
          </div>
          <div>
            <p className='text-gray-500 text-xs'>Income</p>
            <p className='font-semibold text-emerald-700'>{money(project.finance.income)}</p>
          </div>
          <div>
            <p className='text-gray-500 text-xs'>Expense</p>
            <p className='font-semibold text-rose-700'>{money(project.finance.expense)}</p>
          </div>
        </div>
      )}

      <div className='flex items-center justify-between text-xs text-gray-500 mt-auto pt-2 border-t border-gray-200'>
        <span>
          {project.endDate ? `Due ${moment(project.endDate).format("D MMM YYYY")}` : "No end date"}
          {project.team?.name && ` · ${project.team.name}`}
        </span>
        {admin && (
          <span className='flex gap-3 text-sm'>
            <button className='text-blue-600 font-semibold' onClick={() => onEdit(project)}>Edit</button>
            <button className='text-red-700 font-semibold' onClick={() => onDelete(project)}>Delete</button>
          </span>
        )}
      </div>
    </div>
  );
};

const Projects = () => {
  const t = useT();
  const { user } = useSelector((state) => state.auth);
  const admin = canManageProjects(user);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const { data: projects = [], isLoading } = useGetProjectsQuery({ status, search });
  const [deleteProject] = useDeleteProjectMutation();

  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const onEdit = (p) => {
    setSelected(p);
    setOpen(true);
  };
  const onDelete = (p) => {
    setSelected(p);
    setConfirmOpen(true);
  };
  const confirmDelete = async () => {
    try {
      const res = await deleteProject(selected._id).unwrap();
      toast.success(res?.message);
      setConfirmOpen(false);
    } catch (err) {
      toast.error(errorText(err));
    }
  };

  return (
    <div className='w-full flex flex-col gap-5'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <Title title={t("projects")} />
        {admin && (
          <Button
            label='New Project'
            icon={<IoMdAdd className='text-lg' />}
            className='flex flex-row-reverse gap-1 items-center bg-blue-600 text-white rounded-md 2xl:py-2.5'
            onClick={() => onEdit(null)}
          />
        )}
      </div>

      <div className='flex flex-wrap gap-3'>
        <input
          placeholder='Search projects'
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={`${inputClass} max-w-xs bg-white`}
        />
        <select value={status} onChange={(e) => setStatus(e.target.value)} className={`${inputClass} max-w-[10rem] bg-white capitalize`}>
          <option value=''>All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <Loading />
      ) : projects.length === 0 ? (
        <Empty>
          {admin
            ? "No projects yet. Create one, then link tasks to it."
            : roleOf(user) === "finance"
            ? "No projects yet."
            : "You have no tasks in any project yet."}
        </Empty>
      ) : (
        <div className='grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5'>
          {projects.map((p) => (
            <ProjectCard key={p._id} project={p} admin={admin} onEdit={onEdit} onDelete={onDelete} />
          ))}
        </div>
      )}

      {admin && <ProjectForm open={open} setOpen={setOpen} project={selected} />}
      <ConfirmatioDialog
        open={confirmOpen}
        setOpen={setConfirmOpen}
        msg={`Delete project "${selected?.name}"? Its tasks and finance records are kept but unlinked.`}
        onClick={confirmDelete}
      />
    </div>
  );
};

export default Projects;
