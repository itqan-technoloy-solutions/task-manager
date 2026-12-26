import { Listbox, Transition } from "@headlessui/react";
import { Fragment } from "react";
import { BsChevronExpand } from "react-icons/bs";
import { MdCheck } from "react-icons/md";
import { useGetTeamListsQuery } from "../../redux/slices/api/userApiSlice.js";
import { getInitials } from "../../utils/index.js";

// team: array of user ids. With scope=assignable the server returns everyone
// for an admin and only the manager's own team for a manager.
export default function UserList({ team, setTeam }) {
  const { data = [] } = useGetTeamListsQuery({ search: "", scope: "assignable" });

  const assignable = data.filter(
    (u) => u.isActive && ["staff", "manager"].includes(u.accessRole)
  );
  const selectedUsers = assignable.filter((u) => team.includes(u._id));

  const handleChange = (list) => setTeam(list.map((u) => u._id));

  return (
    <div className=''>
      <p className='text-slate-900 dark:text-gray-500'>Assign Task To:</p>
      <Listbox value={selectedUsers} by='_id' onChange={handleChange} multiple>
        <div className='relative mt-1'>
          <Listbox.Button className='relative w-full cursor-default rounded bg-white pl-3 pr-10 text-left px-3 py-2.5 2xl:py-3 border border-gray-300 dark:border-gray-600 sm:text-sm'>
            <span className='block truncate'>
              {selectedUsers.length
                ? selectedUsers.map((user) => user.name).join(", ")
                : "Select people"}
            </span>

            <span className='pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2'>
              <BsChevronExpand className='h-5 w-5 text-gray-400' aria-hidden='true' />
            </span>
          </Listbox.Button>
          <Transition
            as={Fragment}
            leave='transition ease-in duration-100'
            leaveFrom='opacity-100'
            leaveTo='opacity-0'
          >
            <Listbox.Options className='z-50 absolute mt-1 max-h-60 w-full overflow-auto rounded-md bg-white py-1 text-base shadow-lg ring-1 ring-black/5 focus:outline-none sm:text-sm'>
              {assignable.length === 0 && (
                <p className='px-4 py-2 text-gray-500'>
                  No one to assign. Add staff to your team first.
                </p>
              )}
              {assignable.map((user) => (
                <Listbox.Option
                  key={user._id}
                  className={({ active }) =>
                    `relative cursor-default select-none py-2 pl-10 pr-4 ${
                      active ? "bg-amber-100 text-amber-900" : "text-gray-900"
                    }`
                  }
                  value={user}
                >
                  {({ selected }) => (
                    <>
                      <div
                        className={`flex items-center gap-2 truncate ${
                          selected ? "font-medium" : "font-normal"
                        }`}
                      >
                        <div className='w-6 h-6 rounded-full text-white flex items-center justify-center bg-violet-600'>
                          <span className='text-center text-[10px]'>
                            {getInitials(user.name)}
                          </span>
                        </div>
                        <span>{user.name}</span>
                        {user.team?.name && (
                          <span className='text-xs text-gray-400'>{user.team.name}</span>
                        )}
                      </div>
                      {selected ? (
                        <span className='absolute inset-y-0 left-0 flex items-center pl-3 text-amber-600'>
                          <MdCheck className='h-5 w-5' aria-hidden='true' />
                        </span>
                      ) : null}
                    </>
                  )}
                </Listbox.Option>
              ))}
            </Listbox.Options>
          </Transition>
        </div>
      </Listbox>
    </div>
  );
}
