import { Dialog } from "@headlessui/react";
import React, { useEffect } from "react";
import { useForm } from "react-hook-form";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "sonner";
import { useRegisterMutation } from "../redux/slices/api/authApiSlice";
import { useGetTeamsQuery } from "../redux/slices/api/teamApiSlice";
import { useUpdateUserMutation } from "../redux/slices/api/userApiSlice";
import { setCredentials } from "../redux/slices/authSlice";
import { ROLE_LABELS, isAdmin, isManager } from "../utils/roles";
import { Button, Loading, ModalWrapper, Textbox } from "./";

const selectClass =
  "w-full bg-transparent px-3 py-2.5 border border-gray-300 dark:border-gray-600 text-gray-900 outline-none focus:ring-2 ring-blue-300";

const AddUser = ({ open, setOpen, userData }) => {
  const { user } = useSelector((state) => state.auth);
  const admin = isAdmin(user);
  const manager = isManager(user);
  const isNew = !userData;
  // Admins edit everything. Managers add staff and edit staff accounts, but
  // never their own role or team.
  const manage = admin || (manager && (isNew || userData?._id !== user?._id));
  const roleOptions = admin ? Object.entries(ROLE_LABELS) : [["staff", ROLE_LABELS.staff]];

  const defaultValues = {
    name: userData?.name || "",
    title: userData?.title || "",
    email: userData?.email || "",
    role: userData?.role || "",
    phone: userData?.phone || "",
    bio: userData?.bio || "",
    accessRole: userData?.accessRole || "staff",
    team: userData?.team?._id || userData?.team || "",
    password: "",
  };

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm({ defaultValues });

  const dispatch = useDispatch();
  const { data: teams = [] } = useGetTeamsQuery(undefined, { skip: !manage || !open });
  // A manager only gets their own team; keep the user's current team listed.
  const teamOptions =
    userData?.team?._id && !teams.some((x) => x._id === userData.team._id)
      ? [...teams, userData.team]
      : teams;

  // New staff added by a manager go into the manager's team by default.
  useEffect(() => {
    if (open && isNew && manager && teams[0]) setValue("team", teams[0]._id);
  }, [open, isNew, manager, teams, setValue]);

  const [addNewUser, { isLoading }] = useRegisterMutation();
  const [updateUser, { isLoading: isUpdating }] = useUpdateUserMutation();

  const handleOnSubmit = async (data) => {
    const payload = { ...data, team: data.team || null };
    if (manager && manage) payload.accessRole = "staff";
    if (!manage) {
      delete payload.email;
      delete payload.accessRole;
      delete payload.team;
      delete payload.role;
    }
    try {
      if (!isNew) {
        const res = await updateUser({ ...payload, _id: userData._id }).unwrap();
        toast.success(res?.message);
        if (manage && payload.email && payload.email.toLowerCase().trim() !== userData.email) {
          toast.info(`${res?.user?.name || "The user"} now signs in with ${res?.user?.email}.`);
        }
        if (userData?._id === user?._id) {
          dispatch(setCredentials({ ...res?.user }));
        }
      } else {
        const res = await addNewUser(payload).unwrap();
        toast.success(res?.message || "New user added successfully");
      }
      setOpen(false);
    } catch (err) {
      toast.error(err?.data?.message || err.error);
    }
  };

  return (
    <ModalWrapper open={open} setOpen={setOpen}>
      <form onSubmit={handleSubmit(handleOnSubmit)}>
        <Dialog.Title as='h2' className='text-lg font-semibold text-slate-900 mb-4'>
          {isNew ? "ADD NEW USER" : "UPDATE PROFILE"}
        </Dialog.Title>
        <div className='mt-2 flex flex-col gap-5'>
          <Textbox
            placeholder='Full name'
            name='name'
            label='Full Name'
            className='w-full rounded'
            register={register("name", { required: "Full name is required!" })}
            error={errors.name?.message}
          />
          <Textbox
            placeholder='Title'
            name='title'
            label='Title'
            className='w-full rounded'
            register={register("title", { required: "Title is required!" })}
            error={errors.title?.message}
          />
          <Textbox
            placeholder='Email Address'
            type='email'
            name='email'
            label={isNew || manage ? "Email Address" : "Email Address (only an admin can change it)"}
            className='w-full rounded disabled:text-gray-500'
            register={register("email", {
              required: "Email Address is required!",
              disabled: !isNew && !manage,
            })}
            error={errors.email?.message}
          />

          {isNew && (
            <Textbox
              placeholder='At least 6 characters'
              type='password'
              name='password'
              label='Initial Password'
              className='w-full rounded'
              register={register("password", {
                required: "Password is required!",
                minLength: { value: 6, message: "At least 6 characters." },
              })}
              error={errors.password?.message}
            />
          )}

          {manage && (
            <>
              <Textbox
                placeholder='e.g. Developer, Designer'
                name='role'
                label='Job Role'
                className='w-full rounded'
                register={register("role", { required: "Job role is required!" })}
                error={errors.role?.message}
              />
              <div className='flex gap-4'>
                <label className='w-full flex flex-col gap-1'>
                  <span className='text-slate-900'>Access Role</span>
                  <select className={selectClass} {...register("accessRole")}>
                    {roleOptions.map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className='w-full flex flex-col gap-1'>
                  <span className='text-slate-900'>Team</span>
                  <select className={selectClass} {...register("team")}>
                    <option value=''>— No team —</option>
                    {teamOptions.map((t) => (
                      <option key={t._id} value={t._id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {manager && (
                <p className='text-xs text-slate-500 -mt-3'>
                  Managers can add staff only, in their own team or no team.
                </p>
              )}
            </>
          )}

          <Textbox
            placeholder='Phone number'
            name='phone'
            label='Phone'
            className='w-full rounded'
            register={register("phone")}
          />
          <label className='flex flex-col gap-1'>
            <span className='text-slate-900'>Bio</span>
            <textarea
              rows={2}
              {...register("bio")}
              className='w-full bg-transparent px-3 py-2 border border-gray-300 outline-none focus:ring-2 ring-blue-300'
            />
          </label>
        </div>

        {isLoading || isUpdating ? (
          <div className='py-5'>
            <Loading />
          </div>
        ) : (
          <div className='py-3 mt-4 sm:flex sm:flex-row-reverse'>
            <Button
              type='submit'
              className='bg-blue-600 px-8 text-sm font-semibold text-white hover:bg-blue-700  sm:w-auto'
              label='Submit'
            />
            <Button
              type='button'
              className='bg-white px-5 text-sm font-semibold text-gray-900 sm:w-auto'
              onClick={() => setOpen(false)}
              label='Cancel'
            />
          </div>
        )}
      </form>
    </ModalWrapper>
  );
};

export default AddUser;
