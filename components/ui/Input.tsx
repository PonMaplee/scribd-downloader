/**
 * Reusable Input Component
 *
 * Premium dark-themed input field with floating label animation,
 * focus glow effects, and error state support.
 *
 * @module components/ui/Input
 */

"use client";

import React from "react";

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  /** Label text shown above the input */
  label?: string;
  /** Error message displayed below the input */
  error?: string;
  /** Icon element shown inside the input (left side) */
  icon?: React.ReactNode;
}

export default function Input({
  label,
  error,
  icon,
  className = "",
  id,
  ...props
}: InputProps) {
  const inputId = id || `input-${label?.toLowerCase().replace(/\s+/g, "-")}`;

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-sm font-medium text-white/60 mb-1"
        >
          {label}
        </label>
      )}

      <div className="relative">
        {icon && (
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40">
            {icon}
          </div>
        )}

        <input
          id={inputId}
          className={`
            w-full px-4 py-3 rounded-xl
            bg-white/5 border border-white/10
            text-white placeholder:text-white/30
            outline-none transition-all duration-200
            focus:border-accent-500/50 focus:bg-white/8
            focus:ring-2 focus:ring-accent-500/20
            ${icon ? "pl-10" : ""}
            ${error ? "border-red-500/50 focus:border-red-500/50 focus:ring-red-500/20" : ""}
            ${className}
          `}
          {...props}
        />
      </div>

      {error && (
        <p className="text-sm text-red-400 mt-1">{error}</p>
      )}
    </div>
  );
}
