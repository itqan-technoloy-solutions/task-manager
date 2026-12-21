import React, { useEffect, useState } from "react";
import { MdOutlineSearch } from "react-icons/md";
import { useDispatch, useSelector } from "react-redux";
import { setOpenSidebar } from "../redux/slices/authSlice";
import NotificationPanel from "./NotificationPanel";
import { FaRegEnvelope } from "react-icons/fa";
import { HiMenuAlt2 } from "react-icons/hi";
import { Link } from "react-router-dom";
import { useGetUnreadMessagesQuery } from "../redux/slices/api/messageApiSlice";
import { useT } from "../utils/i18n";
import UserAvatar from "./UserAvatar";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { updateURL } from "../utils";

const MessagesLink = () => {
  // Re-checked every minute so new messages show up without a refresh.
  const { data } = useGetUnreadMessagesQuery(undefined, { pollingInterval: 60000 });
  const count = data?.count || 0;
  return (
    <Link to='/messages' className='icon-btn text-lg' aria-label='Messages'>
      <FaRegEnvelope />
      {count > 0 && (
        <span className='absolute top-1 right-1 min-w-[1.1rem] h-[1.1rem] px-1 rounded-full bg-rose-500 ring-2 ring-white dark:ring-[#111625] text-white text-[10px] font-bold flex items-center justify-center'>
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
};

const Navbar = () => {
  const t = useT();
  const dispatch = useDispatch();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [searchTerm, setSearchTerm] = useState(
    searchParams.get("search") || ""
  );

  useEffect(() => {
    updateURL({ searchTerm, navigate, location });
  }, [searchTerm]);

  const handleSubmit = (e) => {
    e.preventDefault();
    window.location.reload();
  };

  return (
    <div className='sticky z-20 top-0 flex justify-between items-center gap-3 px-4 md:px-8 h-16 bg-page/75 backdrop-blur-xl border-b border-line'>
      <div className='flex items-center gap-3 flex-1 min-w-0'>
        <button
          onClick={() => dispatch(setOpenSidebar(true))}
          aria-label='Open menu'
          className='icon-btn text-xl md:hidden'
        >
          <HiMenuAlt2 />
        </button>

        {location?.pathname !== "/dashboard" && (
          <form
            onSubmit={handleSubmit}
            className='w-full max-w-md flex items-center h-10 px-3 gap-2 rounded-xl bg-card border border-line focus-within:ring-4 focus-within:ring-blue-500/10 focus-within:border-blue-400 transition'
          >
            <MdOutlineSearch className='text-slate-400 text-xl shrink-0' />

            <input
              onChange={(e) => setSearchTerm(e.target.value)}
              value={searchTerm}
              type='text'
              placeholder={t("search")}
              className='flex-1 min-w-0 outline-none bg-transparent text-sm placeholder:text-slate-400 text-slate-800 dark:!bg-transparent'
            />
          </form>
        )}
      </div>

      <div className='flex gap-1 items-center'>
        <MessagesLink />
        <NotificationPanel />

        <UserAvatar />
      </div>
    </div>
  );
};

export default Navbar;
