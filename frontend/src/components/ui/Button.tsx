import type { ButtonHTMLAttributes } from "react";
import clsx from "clsx";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost";
}

export default function Button({ variant = "primary", className, ...props }: ButtonProps) {
  return (
    <button
      className={clsx(
        "inline-flex items-center justify-center rounded-2xl px-4 py-3 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-slate-600",
        {
          "bg-slate-100 text-slate-950 hover:bg-slate-200": variant === "primary",
          "bg-slate-800 text-slate-100 hover:bg-slate-700": variant === "secondary",
          "bg-transparent text-slate-100 hover:bg-slate-900": variant === "ghost",
        },
        className
      )}
      {...props}
    />
  );
}
