import type { ComponentProps } from "react";
import Icon, { type IconName } from "./Icon";

const STYLES = {
  solid: "bg-action text-on-action hover:opacity-85",
  outline: "border border-line-strong hover:bg-soft",
};

interface ButtonProps extends ComponentProps<"button"> {
  variant?: keyof typeof STYLES;
  icon?: IconName;
}

export function Button({
  variant = "outline",
  icon,
  className = "",
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type="button"
      className={`flex h-10.5 shrink-0 items-center justify-center gap-2 rounded-[9px] px-4 text-[15px] font-semibold whitespace-nowrap transition disabled:cursor-not-allowed disabled:bg-soft disabled:text-ink-3 disabled:opacity-100 ${STYLES[variant]} ${className}`}
      {...rest}
    >
      {icon && <Icon name={icon} size={16} strokeWidth={2} />}
      {children}
    </button>
  );
}

interface IconButtonProps extends ComponentProps<"button"> {
  icon: IconName;
  label: string; // read by screen readers and shown as a tooltip
}

export function IconButton({ icon, label, className = "", ...rest }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`grid size-9 shrink-0 place-items-center rounded-lg text-ink-2 transition-colors hover:bg-soft hover:text-ink pointer-coarse:size-11 ${className}`}
      {...rest}
    >
      <Icon name={icon} />
    </button>
  );
}
