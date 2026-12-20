import { Transition } from "@headlessui/react";
import { Fragment, useEffect, useRef } from "react";
import { IoMdClose } from "react-icons/io";
import { useDispatch, useSelector } from "react-redux";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "sonner";
import { Navbar, Sidebar } from "./components";
import {
  Clients,
  Dashboard,
  Finance,
  Login,
  Payroll,
  PayrollRun,
  Payslips,
  Messages,
  ProjectDetail,
  Projects,
  Reports,
  Reviews,
  Settings,
  StatusPage,
  TaskDetail,
  Tasks,
  Teams,
  Trash,
  Users,
} from "./pages";
import { useGetMeQuery } from "./redux/slices/api/userApiSlice";
import { logout, setCredentials, setOpenSidebar } from "./redux/slices/authSlice";
import { roleOf } from "./utils/roles";

// Renders the page only for the listed roles; others go to the dashboard.
function RequireRole({ roles, children }) {
  const { user } = useSelector((state) => state.auth);
  return roles.includes(roleOf(user)) ? children : <Navigate to='/dashboard' replace />;
}

const TASK_ROLES = ["admin", "manager", "staff"];

function Layout() {
  const { user } = useSelector((state) => state.auth);
  const location = useLocation();
  const dispatch = useDispatch();

  // Refresh the stored user (role, team) from the server; an expired or
  // revoked session logs out instead of showing empty pages.
  const { data: me, error } = useGetMeQuery(undefined, { skip: !user });
  useEffect(() => {
    if (me) dispatch(setCredentials(me));
  }, [me, dispatch]);
  useEffect(() => {
    if (error?.status === 401) dispatch(logout());
  }, [error, dispatch]);

  return user ? (
    <div className='w-full h-screen flex flex-col md:flex-row'>
      <div className='w-1/5 h-screen bg-white dark:bg-[#1f1f1f] sticky top-0 hidden md:block'>
        <Sidebar />
      </div>

      <MobileSidebar />

      <div className='flex-1 overflow-y-auto'>
        <Navbar />

        <div className='p-4 2xl:px-10'>
          <Outlet />
        </div>
      </div>
    </div>
  ) : (
    <Navigate to='/log-in' state={{ from: location }} replace />
  );
}

const MobileSidebar = () => {
  const { isSidebarOpen } = useSelector((state) => state.auth);
  const mobileMenuRef = useRef(null);
  const dispatch = useDispatch();

  const closeSidebar = () => {
    dispatch(setOpenSidebar(false));
  };

  return (
    <>
      <Transition
        show={isSidebarOpen}
        as={Fragment}
        enter='transition-opacity duration-700'
        enterFrom='opacity-x-10'
        enterTo='opacity-x-100'
        leave='transition-opacity duration-700'
        leaveFrom='opacity-x-100'
        leaveTo='opacity-x-0'
      >
        {(ref) => (
          <div
            ref={(node) => (mobileMenuRef.current = node)}
            className={`md:hidden w-full h-full bg-black/40 transition-transform duration-700 transform
             ${isSidebarOpen ? "translate-x-0" : "-translate-x-full"}`}
            onClick={() => closeSidebar()}
          >
            <div className='bg-white w-3/4 h-full'>
              <div className='w-full flex justify-end px-5 pt-5'>
                <button
                  onClick={() => closeSidebar()}
                  className='flex justify-end items-end'
                >
                  <IoMdClose size={25} />
                </button>
              </div>

              <div className='-mt-10'>
                <Sidebar />
              </div>
            </div>
          </div>
        )}
      </Transition>
    </>
  );
};

const App = () => {
  return (
    <main>
      <div className='w-full min-h-screen bg-[#f3f4f6] dark:bg-[#0d0d0df4]'>
        <Routes>
          <Route element={<Layout />}>
            <Route index path='/' element={<Navigate to='/dashboard' />} />
            <Route path='/dashboard' element={<Dashboard />} />
            {[
              ["/tasks", <Tasks />],
              ["/completed/:status?", <Tasks />],
              ["/in-progress/:status?", <Tasks />],
              ["/todo/:status?", <Tasks />],
              ["/task/:id", <TaskDetail />],
            ].map(([path, el]) => (
              <Route
                key={path}
                path={path}
                element={<RequireRole roles={TASK_ROLES}>{el}</RequireRole>}
              />
            ))}
            <Route
              path='/reviews'
              element={<RequireRole roles={["admin"]}><Reviews /></RequireRole>}
            />
            <Route
              path='/trashed'
              element={<RequireRole roles={["admin"]}><Trash /></RequireRole>}
            />
            <Route
              path='/team'
              element={<RequireRole roles={["admin"]}><Users /></RequireRole>}
            />
            <Route
              path='/teams'
              element={<RequireRole roles={["admin", "manager"]}><Teams /></RequireRole>}
            />
            <Route path='/projects' element={<Projects />} />
            <Route path='/projects/:id' element={<ProjectDetail />} />
            <Route path='/messages' element={<Messages />} />
            <Route path='/settings' element={<Settings />} />
            <Route path='/payslips' element={<Payslips />} />
            <Route
              path='/clients'
              element={<RequireRole roles={["admin", "finance"]}><Clients /></RequireRole>}
            />
            <Route
              path='/finance'
              element={<RequireRole roles={["admin", "finance"]}><Finance /></RequireRole>}
            />
            <Route
              path='/payroll'
              element={<RequireRole roles={["admin", "finance"]}><Payroll /></RequireRole>}
            />
            <Route
              path='/payroll/:id'
              element={<RequireRole roles={["admin", "finance"]}><PayrollRun /></RequireRole>}
            />
            <Route
              path='/reports'
              element={<RequireRole roles={["admin", "manager", "finance"]}><Reports /></RequireRole>}
            />
            <Route
              path='/status'
              element={<RequireRole roles={["admin", "manager"]}><StatusPage /></RequireRole>}
            />
          </Route>

          <Route path='/log-in' element={<Login />} />
        </Routes>
      </div>

      <Toaster richColors position='top-center' />
    </main>
  );
};

export default App;
