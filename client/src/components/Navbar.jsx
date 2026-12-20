import React, { useEffect, useState } from "react";
import { MdOutlineSearch } from "react-icons/md";
import { useDispatch, useSelector } from "react-redux";
import { setOpenSidebar } from "../redux/slices/authSlice";
import NotificationPanel from "./NotificationPanel";
import { FaEnvelope } from "react-icons/fa";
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
    <Link to='/messages' className='relative p-2 text-gray-600 text-xl' aria-label='Messages'>
      <FaEnvelope />
      {count > 0 && (
        <span className='absolute -top-0.5 -right-0.5 min-w-[1.1rem] h-[1.1rem] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center'>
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
    <div className='flex justify-between items-center bg-white dark:bg-[#1f1f1f] px-4 py-3 2xl:py-4 sticky z-10 top-0'>
      <div className='flex gap-4'>
        <div className=''>
          <button
            onClick={() => dispatch(setOpenSidebar(true))}
            className='text-2xl text-gray-500 block md:hidden'
          >
            ☰
          </button>
        </div>

        {location?.pathname !== "/dashboard" && (
          <form
            onSubmit={handleSubmit}
            className='w-64 2xl:w-[400px] flex items-center py-2 px-3 gap-2 rounded-full bg-[#f3f4f6] dark:bg-[#1c1c1c]'
          >
            <MdOutlineSearch className='text-gray-500 text-xl' />

            <input
              onChange={(e) => setSearchTerm(e.target.value)}
              value={searchTerm}
              type='text'
              placeholder={t("search")}
              className='flex-1 outline-none bg-transparent placeholder:text-gray-500 text-gray-800'
            />
          </form>
        )}
      </div>

      <div className='flex gap-2 items-center'>
        <MessagesLink />
        <NotificationPanel />

        <UserAvatar />
      </div>
    </div>
  );
};

export default Navbar;
