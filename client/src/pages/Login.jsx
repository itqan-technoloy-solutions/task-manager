import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { FaChartPie, FaCheckDouble, FaUsers } from "react-icons/fa";
import { MdOutlineAddTask } from "react-icons/md";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button, Textbox } from "../components";
import { useLoginMutation } from "../redux/slices/api/authApiSlice";
import { setCredentials } from "../redux/slices/authSlice";

const FEATURES = [
  { icon: <FaCheckDouble />, title: "Reviewed work", text: "Every task is approved before work starts and checked when it is done." },
  { icon: <FaChartPie />, title: "Live progress", text: "See each person's and each project's progress as it happens." },
  { icon: <FaUsers />, title: "One place for the team", text: "Projects, finance, payroll and messages together." },
];

const Login = () => {
  const { user } = useSelector((state) => state.auth);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm();

  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [login, { isLoading }] = useLoginMutation();

  const handleLogin = async (data) => {
    try {
      const res = await login(data).unwrap();
      dispatch(setCredentials(res));
      navigate("/");
    } catch (err) {
      toast.error(err?.data?.message || err.error);
    }
  };

  useEffect(() => {
    user && navigate("/dashboard");
  }, [user]);

  return (
    <div className='min-h-screen w-full grid lg:grid-cols-[1.1fr_1fr] bg-page'>
      {/* Brand panel */}
      <div className='relative hidden lg:flex flex-col justify-between overflow-hidden bg-[#0b1020] p-12 text-white'>
        <div className='pointer-events-none absolute -top-40 -left-40 w-[32rem] h-[32rem] rounded-full bg-blue-600/40 blur-3xl' />
        <div className='pointer-events-none absolute bottom-[-10rem] right-[-6rem] w-[28rem] h-[28rem] rounded-full bg-violet-600/30 blur-3xl' />
        <div
          className='pointer-events-none absolute inset-0 opacity-[0.07]'
          style={{
            backgroundImage: "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)",
            backgroundSize: "44px 44px",
          }}
        />

        <div className='relative flex items-center gap-3'>
          <span className='grid place-items-center w-11 h-11 rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 shadow-lg shadow-blue-600/40'>
            <MdOutlineAddTask className='text-2xl' />
          </span>
          <span>
            <span className='block text-xl font-bold leading-tight'>TaskMe</span>
            <span className='block text-xs text-slate-400'>by ITQAN Technology Solutions</span>
          </span>
        </div>

        <div className='relative max-w-lg'>
          <h1 className='text-5xl font-extrabold leading-[1.1] tracking-tight'>
            Plan, review and deliver{" "}
            <span className='bg-gradient-to-r from-blue-400 to-violet-400 bg-clip-text text-transparent'>
              great work
            </span>
            .
          </h1>
          <p className='mt-5 text-slate-400 text-lg'>
            The workspace where managers assign, admins review and every team member knows exactly what to do next.
          </p>

          <div className='mt-10 flex flex-col gap-4'>
            {FEATURES.map((f) => (
              <div key={f.title} className='flex gap-4 items-start rounded-2xl bg-white/[0.04] border border-white/10 p-4 backdrop-blur'>
                <span className='grid place-items-center w-10 h-10 rounded-xl bg-blue-500/15 text-blue-300 shrink-0'>
                  {f.icon}
                </span>
                <span>
                  <span className='block font-semibold'>{f.title}</span>
                  <span className='block text-sm text-slate-400'>{f.text}</span>
                </span>
              </div>
            ))}
          </div>
        </div>

        <p className='relative text-xs text-slate-500'>© {new Date().getFullYear()} ITQAN Technology Solutions</p>
      </div>

      {/* Form */}
      <div className='flex items-center justify-center p-6 sm:p-12'>
        <form onSubmit={handleSubmit(handleLogin)} className='w-full max-w-sm flex flex-col gap-7'>
          <div className='lg:hidden flex items-center gap-3'>
            <span className='grid place-items-center w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 text-white'>
              <MdOutlineAddTask className='text-xl' />
            </span>
            <span className='text-xl font-bold text-slate-900'>TaskMe</span>
          </div>

          <div>
            <h2 className='text-3xl font-bold tracking-tight text-slate-900 dark:text-white'>Welcome back</h2>
            <p className='mt-2 text-sm text-slate-500'>Sign in to your workspace to continue.</p>
          </div>

          <div className='flex flex-col gap-4'>
            <Textbox
              placeholder='you@company.com'
              type='email'
              name='email'
              label='Email address'
              className='w-full'
              register={register("email", { required: "Email address is required." })}
              error={errors.email ? errors.email.message : ""}
            />
            <Textbox
              placeholder='••••••••'
              type='password'
              name='password'
              label='Password'
              className='w-full'
              register={register("password", { required: "Password is required." })}
              error={errors.password ? errors.password?.message : ""}
            />
            <p className='text-xs text-slate-500'>Forgot your password? Ask your administrator to reset it.</p>
          </div>

          <Button
            type='submit'
            disabled={isLoading}
            label={isLoading ? "Signing in..." : "Sign in"}
            className='btn-primary w-full h-11 text-[15px]'
          />
        </form>
      </div>
    </div>
  );
};

export default Login;
