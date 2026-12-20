import clsx from "clsx";

const Button = ({
  className,
  label,
  type,
  onClick = () => {},
  icon,
  disabled = false,
}) => {
  return (
    <button
      type={type || "button"}
      disabled={disabled}
      className={clsx(
        "px-3 py-2 outline-none rounded disabled:opacity-50 disabled:cursor-not-allowed",
        className
      )}
      onClick={onClick}
    >
      <span>{label}</span>

      {icon && icon}
    </button>
  );
};

export default Button;
