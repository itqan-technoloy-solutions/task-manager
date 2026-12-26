import clsx from "clsx";
import {
  FaChartBar,
  FaChartPie,
  FaEnvelope,
  FaFileInvoiceDollar,
  FaFolderOpen,
  FaHandshake,
  FaMoneyCheckAlt,
  FaTasks,
  FaTrashAlt,
  FaUsers,
  FaWallet,
} from "react-icons/fa";
import { HiUserGroup } from "react-icons/hi";
import { IoCheckmarkDoneOutline } from "react-icons/io5";
import {
  MdDashboard,
  MdOutlineAddTask,
  MdOutlinePendingActions,
  MdOutlineRateReview,
  MdSettings,
  MdTaskAlt,
} from "react-icons/md";
import { useDispatch, useSelector } from "react-redux";
import { Link, useLocation } from "react-router-dom";
import { setOpenSidebar } from "../redux/slices/authSlice";
import { getInitials } from "../utils";
import { useT } from "../utils/i18n";
import { ROLE_LABELS, roleOf } from "../utils/roles";

// `roles` lists who sees each link; `section` groups them in the menu.
// Pages are also guarded in App.jsx and, above all, on the server.
export const linkData = [
  { section: "sec_overview", label: "dashboard", link: "dashboard", icon: <MdDashboard />, roles: ["admin", "manager", "staff", "finance"] },
  { section: "sec_overview", label: "reviews", link: "reviews", icon: <MdOutlineRateReview />, roles: ["admin"] },
  { section: "sec_overview", label: "projects", link: "projects", icon: <FaFolderOpen />, roles: ["admin", "manager", "staff", "finance"] },

  { section: "sec_tasks", label: "tasks", link: "tasks", icon: <FaTasks />, roles: ["admin", "manager", "staff"] },
  { section: "sec_tasks", label: "todo", link: "todo/todo", icon: <IoCheckmarkDoneOutline />, roles: ["admin", "manager", "staff"] },
  { section: "sec_tasks", label: "in_progress", link: "in-progress/in progress", icon: <MdOutlinePendingActions />, roles: ["admin", "manager", "staff"] },
  { section: "sec_tasks", label: "completed", link: "completed/completed", icon: <MdTaskAlt />, roles: ["admin", "manager", "staff"] },

  { section: "sec_people", label: "users", link: "team", icon: <FaUsers />, roles: ["admin", "manager"] },
  { section: "sec_people", label: "teams", link: "teams", icon: <HiUserGroup />, roles: ["admin", "manager"] },
  { section: "sec_people", label: "status", link: "status", icon: <FaChartPie />, roles: ["admin", "manager"] },

  { section: "sec_business", label: "clients", link: "clients", icon: <FaHandshake />, roles: ["admin", "finance"] },
  { section: "sec_business", label: "finance", link: "finance", icon: <FaWallet />, roles: ["admin", "finance"] },
  { section: "sec_business", label: "payroll", link: "payroll", icon: <FaMoneyCheckAlt />, roles: ["admin", "finance"] },
  { section: "sec_business", label: "my_payslips", link: "payslips", icon: <FaFileInvoiceDollar />, roles: ["admin", "staff", "finance"] },
  { section: "sec_business", label: "reports", link: "reports", icon: <FaChartBar />, roles: ["admin", "manager", "finance"] },

  { section: "sec_more", label: "messages", link: "messages", icon: <FaEnvelope />, roles: ["admin", "manager", "staff", "finance"] },
  { section: "sec_more", label: "trash", link: "trashed", icon: <FaTrashAlt />, roles: ["admin"] },
];

const Sidebar = () => {
  const { user } = useSelector((state) => state.auth);
  const t = useT();
  const dispatch = useDispatch();
  const location = useLocation();
  const path = location.pathname.split("/")[1];
  const role = roleOf(user);
  const links = linkData.filter((l) => l.roles.includes(role));
  const sections = [...new Set(links.map((l) => l.section))];

  const closeSidebar = () => dispatch(setOpenSidebar(false));

  const NavItem = ({ el }) => {
    const active = path === el.link.split("/")[0];
    return (
      <Link
        onClick={closeSidebar}
        to={el.link}
        className={clsx(
          "group relative flex items-center gap-3 px-3 py-2 rounded-xl text-[13.5px] font-medium transition",
          active ? "bg-white/10 text-white" : "text-slate-400 hover:text-white hover:bg-white/5"
        )}
      >
        {active && <span className='absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-blue-500' />}
        <span className={clsx("text-base transition", active ? "text-blue-400" : "text-slate-500 group-hover:text-slate-300")}>
          {el.icon}
        </span>
        <span>{el.label === "teams" && role === "manager" ? t("my_team") : t(el.label)}</span>
      </Link>
    );
  };

  return (
    <div className='relative w-full h-full flex flex-col bg-[#0b1020] text-slate-300 overflow-hidden'>
      {/* soft accent glow */}
      <div className='pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-blue-600/25 blur-3xl' />

      <Link to='/dashboard' onClick={closeSidebar} className='relative flex items-center gap-3 px-5 pt-6 pb-5'>
        <span className='grid place-items-center w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 shadow-lg shadow-blue-600/40'>
          <MdOutlineAddTask className='text-white text-xl' />
        </span>
        <span>
          <span className='block text-lg font-bold text-white leading-tight'>TaskMe</span>
          <span className='block text-[11px] text-slate-500'>by ITQAN</span>
        </span>
      </Link>

      <nav className='relative flex-1 overflow-y-auto px-3 pb-4 flex flex-col gap-5'>
        {sections.map((section) => (
          <div key={section} className='flex flex-col gap-0.5'>
            <p className='px-3 pb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-slate-600'>
              {t(section)}
            </p>
            {links
              .filter((l) => l.section === section)
              .map((link) => (
                <NavItem el={link} key={link.label} />
              ))}
          </div>
        ))}
      </nav>

      <div className='relative p-3 border-t border-white/5'>
        <Link
          to='settings'
          onClick={closeSidebar}
          className={clsx(
            "flex items-center gap-3 p-2 rounded-xl transition",
            path === "settings" ? "bg-white/10" : "hover:bg-white/5"
          )}
        >
          <span className='grid place-items-center w-9 h-9 rounded-full bg-gradient-to-br from-blue-400 to-blue-700 text-white text-xs font-bold shrink-0'>
            {getInitials(user?.name)}
          </span>
          <span className='flex-1 min-w-0'>
            <span className='block text-sm font-semibold text-white truncate'>{user?.name}</span>
            <span className='block text-[11px] text-slate-500'>{ROLE_LABELS[role]}</span>
          </span>
          <MdSettings className='text-slate-500 text-lg shrink-0' title={t("settings")} />
        </Link>
      </div>
    </div>
  );
};

export default Sidebar;
