import clsx from "clsx";
import { useEffect, useState } from "react";
import { MdCheck, MdDarkMode, MdLightMode } from "react-icons/md";
import { useDispatch, useSelector } from "react-redux";
import { AddUser, ChangePassword, Title } from "../components";
import { setAccent, setLanguage, setTheme } from "../redux/slices/uiSlice";
import { LANGUAGES, useT } from "../utils/i18n";
import { ROLE_LABELS, roleOf } from "../utils/roles";
import { ACCENT_PRESETS, applyAccent, applyTheme, DEFAULT_ACCENT, isHex, onAccentColor } from "../utils/theme";

const Section = ({ title, children }) => (
  <section className='card p-5 flex flex-col gap-4'>
    <h3 className='text-lg font-semibold text-gray-800'>{title}</h3>
    {children}
  </section>
);

const Settings = () => {
  const t = useT();
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { theme, accent, language } = useSelector((state) => state.ui);
  const [custom, setCustom] = useState(accent);
  const [openProfile, setOpenProfile] = useState(false);
  const [openPassword, setOpenPassword] = useState(false);

  useEffect(() => setCustom(accent), [accent]);

  const chooseTheme = (value) => {
    dispatch(setTheme(value));
    applyTheme(value);
  };
  const chooseAccent = (hex) => {
    if (!isHex(hex)) return;
    dispatch(setAccent(hex));
    applyAccent(hex);
  };

  return (
    <div className='w-full max-w-3xl flex flex-col gap-6'>
      <Title title={t("settings")} />

      <Section title={t("profile")}>
        <div className='flex flex-wrap items-center gap-x-8 gap-y-2 text-sm'>
          <p>
            <span className='text-gray-500'>Name: </span>
            {user?.name}
          </p>
          <p>
            <span className='text-gray-500'>Email: </span>
            {user?.email}
          </p>
          <p>
            <span className='text-gray-500'>Role: </span>
            {ROLE_LABELS[roleOf(user)]}
          </p>
          {user?.team?.name && (
            <p>
              <span className='text-gray-500'>Team: </span>
              {user.team.name}
            </p>
          )}
        </div>
        <div className='flex gap-3'>
          <button
            className='px-4 py-2 rounded bg-blue-600 text-white text-sm font-semibold'
            onClick={() => setOpenProfile(true)}
          >
            {t("edit")} {t("profile")}
          </button>
          <button
            className='px-4 py-2 rounded border text-sm font-semibold'
            onClick={() => setOpenPassword(true)}
          >
            {t("change_password")}
          </button>
        </div>
      </Section>

      <Section title={t("appearance")}>
        <div className='flex gap-3'>
          {[
            ["light", t("light_mode"), <MdLightMode key='l' />],
            ["dark", t("dark_mode"), <MdDarkMode key='d' />],
          ].map(([value, label, icon]) => (
            <button
              key={value}
              onClick={() => chooseTheme(value)}
              className={clsx(
                "flex items-center gap-2 px-4 py-2 rounded border text-sm font-semibold",
                theme === value ? "border-blue-600 bg-blue-50 text-blue-700" : "border-gray-300"
              )}
            >
              {icon}
              {label}
            </button>
          ))}
        </div>

        <div>
          <p className='text-sm text-gray-600 mb-2'>{t("accent_color")}</p>
          <div className='flex flex-wrap gap-3'>
            {ACCENT_PRESETS.map((p) => (
              <button
                key={p.hex}
                title={p.name}
                aria-label={p.name}
                onClick={() => chooseAccent(p.hex)}
                className='w-9 h-9 rounded-full flex items-center justify-center ring-offset-2 focus:ring-2'
                style={{ backgroundColor: p.hex, color: onAccentColor(p.hex) }}
              >
                {accent.toLowerCase() === p.hex && <MdCheck size={20} />}
              </button>
            ))}
          </div>
          <div className='flex items-center gap-3 mt-4'>
            <label className='text-sm text-gray-600'>{t("custom_color")}</label>
            <input
              type='color'
              value={isHex(custom) ? custom : DEFAULT_ACCENT}
              onChange={(e) => chooseAccent(e.target.value)}
              className='w-10 h-9 p-0 border rounded cursor-pointer'
            />
            <input
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              onBlur={() => chooseAccent(custom.trim())}
              onKeyDown={(e) => e.key === "Enter" && chooseAccent(custom.trim())}
              placeholder={DEFAULT_ACCENT}
              className={clsx(
                "w-28 px-2 py-1.5 border rounded text-sm font-mono",
                !isHex(custom) && "border-rose-400"
              )}
            />
          </div>
        </div>
      </Section>

      <Section title={t("language")}>
        <div className='flex gap-3'>
          {LANGUAGES.map((l) => (
            <button
              key={l.code}
              onClick={() => dispatch(setLanguage(l.code))}
              className={clsx(
                "px-4 py-2 rounded border text-sm font-semibold",
                language === l.code ? "border-blue-600 bg-blue-50 text-blue-700" : "border-gray-300"
              )}
            >
              {l.label}
            </button>
          ))}
        </div>
        <p className='text-xs text-gray-500'>
          Menus, dashboard and settings are translated; other pages are in English.
        </p>
      </Section>

      <AddUser open={openProfile} setOpen={setOpenProfile} userData={user} key={String(openProfile)} />
      <ChangePassword open={openPassword} setOpen={setOpenPassword} />
    </div>
  );
};

export default Settings;
