import { useSelector } from "react-redux";

// English / Af-Soomaali. Menu and shared labels come from the Taskora
// dictionary; add a key to both languages when you add one.
export const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "so", label: "Af-Soomaali" },
];

const translations = {
  en: {
    dashboard: "Dashboard",
    reviews: "Reviews",
    tasks: "Tasks",
    completed: "Completed",
    in_progress: "In Progress",
    todo: "To Do",
    users: "Users",
    teams: "Teams",
    my_team: "My Team",
    status: "Status",
    trash: "Trash",
    projects: "Projects",
    clients: "Clients",
    finance: "Finance",
    payroll: "Payroll",
    my_payslips: "My Payslips",
    reports: "Reports",
    messages: "Messages",
    settings: "Settings",
    profile: "Profile",
    change_password: "Change Password",
    logout: "Logout",

    save: "Save",
    cancel: "Cancel",
    search: "Search...",
    add: "Add",
    edit: "Edit",
    delete: "Delete",

    appearance: "Appearance",
    light_mode: "Light Mode",
    dark_mode: "Dark Mode",
    language: "Language",
    accent_color: "Accent Color",
    custom_color: "Custom color (hex)",

    welcome_back: "Welcome back",
    total_tasks: "Total Tasks",
    completed_tasks: "Completed Tasks",
    tasks_in_progress: "Tasks In Progress",
    todos: "To Do",
    pending_approval: "Pending approval",
    awaiting_acceptance: "Awaiting acceptance",
    accepted: "Accepted",
    overall_progress: "Overall progress",
    chart_by_priority: "Chart by Priority",
    total_projects: "Total Projects",
    net_profit: "Net Profit",
    income: "Income",
    expense: "Expense",

    approve: "Approve",
    reject: "Reject",
    accept_work: "Accept work",
    return_work: "Return work",
    start_work: "Start work",
    mark_completed: "Mark completed",
  },
  so: {
    dashboard: "Dashboard-ka",
    reviews: "Dib-u-eegis",
    tasks: "Shaqooyinka",
    completed: "Dhammaystiran",
    in_progress: "Socda",
    todo: "La qabanayo",
    users: "Isticmaalayaasha",
    teams: "Kooxaha",
    my_team: "Kooxdayda",
    status: "Xaaladda",
    trash: "Qashinka",
    projects: "Mashaariicda",
    clients: "Macaamiisha",
    finance: "Maaliyadda",
    payroll: "Mushaharka",
    my_payslips: "Warqadaha Mushaharkayga",
    reports: "Warbixinnada",
    messages: "Fariimaha",
    settings: "Settings-ka",
    profile: "Profile-ka",
    change_password: "Beddel Furaha",
    logout: "Ka bax",

    save: "Keydi",
    cancel: "Jooji",
    search: "Raadi...",
    add: "Ku dar",
    edit: "Wax ka beddel",
    delete: "Tirtir",

    appearance: "Muuqaalka",
    light_mode: "Muuqaal Cad",
    dark_mode: "Muuqaal Madow",
    language: "Luqadda",
    accent_color: "Midabka Koowaad",
    custom_color: "Midab gaar ah (hex)",

    welcome_back: "Ku soo dhawaaw",
    total_tasks: "Wajibaadka Guud",
    completed_tasks: "Shaqooyinka Dhammaystiran",
    tasks_in_progress: "Shaqooyinka Socda",
    todos: "La qabanayo",
    pending_approval: "Sugaya oggolaansho",
    awaiting_acceptance: "Sugaya aqbalaad",
    accepted: "La aqbalay",
    overall_progress: "Horumarka guud",
    chart_by_priority: "Jaantus mudnaanta",
    total_projects: "Mashaariicda Guud",
    net_profit: "Faa'iidada Safiga",
    income: "Dakhli",
    expense: "Kharash",

    approve: "Oggolow",
    reject: "Diid",
    accept_work: "Aqbal shaqada",
    return_work: "Celi shaqada",
    start_work: "Bilow shaqada",
    mark_completed: "Calaamadee dhammaad",
  },
};

export const translate = (language, key) =>
  translations[language]?.[key] ?? translations.en[key] ?? key;

// const t = useT(); t("dashboard")
export const useT = () => {
  const language = useSelector((state) => state.ui.language);
  return (key) => translate(language, key);
};
