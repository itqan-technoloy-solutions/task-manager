import clsx from "clsx";

const Title = ({ title, subtitle, className }) => {
  return (
    <div className={clsx("flex flex-col gap-1", className)}>
      <h2 className='text-2xl md:text-[28px] font-bold tracking-tight text-slate-900 dark:text-white capitalize'>
        {title}
      </h2>
      {subtitle && <p className='text-sm text-slate-500'>{subtitle}</p>}
    </div>
  );
};

export default Title;
