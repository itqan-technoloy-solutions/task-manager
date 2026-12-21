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
      className={clsx("btn outline-none hover:brightness-105", className)}
      onClick={onClick}
    >
      <span>{label}</span>

      {icon && icon}
    </button>
  );
};

export default Button;
