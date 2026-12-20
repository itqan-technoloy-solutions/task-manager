import clsx from "clsx";
import React from "react";
import {
  FaChartBar,
  FaEnvelope,
  FaFolderOpen,
  FaFileInvoiceDollar,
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
import { useT } from "../utils/i18n";
import { ROLE_LABELS, roleOf } from "../utils/roles";

// `roles` lists who sees each link. Pages are also guarded in App.jsx and,
// above all, on the server.
export const linkData = [
  {
    label: "dashboard",
    link: "dashboard",
    icon: <MdDashboard />,
    roles: ["admin", "manager", "staff", "finance"],
  },
  {
    label: "reviews",
    link: "reviews",
    icon: <MdOutlineRateReview />,
    roles: ["admin"],
  },
  {
    label: "projects",
    link: "projects",
    icon: <FaFolderOpen />,
    roles: ["admin", "manager", "staff", "finance"],
  },
  {
    label: "tasks",
    link: "tasks",
    icon: <FaTasks />,
    roles: ["admin", "manager", "staff"],
  },
  {
    label: "completed",
    link: "completed/completed",
    icon: <MdTaskAlt />,
    roles: ["admin", "manager", "staff"],
  },
  {
    label: "in_progress",
    link: "in-progress/in progress",
    icon: <MdOutlinePendingActions />,
    roles: ["admin", "manager", "staff"],
  },
  {
    label: "todo",
    link: "todo/todo",
    icon: <MdOutlinePendingActions />,
    roles: ["admin", "manager", "staff"],
  },
  {
    label: "users",
    link: "team",
    icon: <FaUsers />,
    roles: ["admin"],
  },
  {
    label: "teams",
    link: "teams",
    icon: <HiUserGroup />,
    roles: ["admin", "manager"],
  },
  {
    label: "status",
    link: "status",
    icon: <IoCheckmarkDoneOutline />,
    roles: ["admin", "manager"],
  },
  {
    label: "clients",
    link: "clients",
    icon: <FaHandshake />,
    roles: ["admin", "finance"],
  },
  {
    label: "finance",
    link: "finance",
    icon: <FaWallet />,
    roles: ["admin", "finance"],
  },
  {
    label: "payroll",
    link: "payroll",
    icon: <FaMoneyCheckAlt />,
    roles: ["admin", "finance"],
  },
  {
    label: "my_payslips",
    link: "payslips",
    icon: <FaFileInvoiceDollar />,
    roles: ["admin", "manager", "staff", "finance"],
  },
  {
    label: "reports",
    link: "reports",
    icon: <FaChartBar />,
    roles: ["admin", "manager", "finance"],
  },
  {
    label: "messages",
    link: "messages",
    icon: <FaEnvelope />,
    roles: ["admin", "manager", "staff", "finance"],
  },
  {
    label: "trash",
    link: "trashed",
    icon: <FaTrashAlt />,
    roles: ["admin"],
  },
];

const Sidebar = () => {
  const { user } = useSelector((state) => state.auth);
  const t = useT();

  const dispatch = useDispatch();
  const location = useLocation();
  const path = location.pathname.split("/")[1];
  const role = roleOf(user);
  const sidebarLinks = linkData.filter((l) => l.roles.includes(role));

  const closeSidebar = () => {
    dispatch(setOpenSidebar(false));
  };

  const NavLink = ({ el }) => {
    return (
      <Link
        onClick={closeSidebar}
        to={el.link}
        className={clsx(
          "w-full lg:w-3/4 flex gap-2 px-3 py-2 rounded-full items-center text-gray-800 dark:text-gray-400 text-base hover:bg-blue-600/20",
          path === el.link.split("/")[0] ? "bg-blue-700 text-white" : ""
        )}
      >
        {el.icon}
        <span className='hover:text-blue-600'>
          {el.label === "teams" && role === "manager" ? t("my_team") : t(el.label)}
        </span>
      </Link>
    );
  };

  return (
    <div className='w-full h-full flex flex-col gap-6 p-5'>
      <h1 className='flex gap-1 items-center'>
        <p className='bg-blue-600 p-2 rounded-full'>
          <MdOutlineAddTask className='text-white text-2xl font-black' />
        </p>
        <span className='text-2xl font-bold text-black dark:text-white'>
          TaskMe
        </span>
      </h1>

      <p className='-mt-3 text-xs font-semibold uppercase tracking-wide text-gray-500'>
        {ROLE_LABELS[role]}
      </p>

      <div className='flex-1 flex flex-col gap-y-3 py-2 overflow-y-auto'>
        {sidebarLinks.map((link) => (
          <NavLink el={link} key={link.label} />
        ))}
      </div>

      <div className=''>
        <Link
          to='settings'
          onClick={closeSidebar}
          className={clsx(
            "w-full flex gap-2 p-2 items-center text-lg text-gray-800 dark:text-white rounded-full",
            path === "settings" && "bg-blue-700 text-white"
          )}
        >
          <MdSettings />
          <span>{t("settings")}</span>
        </Link>
      </div>
    </div>
  );
};

export default Sidebar;
