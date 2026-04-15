/**
 * Reusable Button Component
 *
 * Premium styled button with loading state, glow effects,
 * and smooth hover animations using Framer Motion.
 *
 * @module components/ui/Button
 */

"use client";

import { motion, HTMLMotionProps } from "framer-motion";
import { Loader2 } from "lucide-react";
import React from "react";

interface ButtonProps extends HTMLMotionProps<"button"> {
  /** Visual variant */
  variant?: "primary" | "secondary" | "ghost";
  /** Show loading spinner and disable interaction */
  isLoading?: boolean;
  /** Icon element to display before the label */
  icon?: React.ReactNode;
  /** Button content */
  children: React.ReactNode;
}

const variantStyles: Record<string, string> = {
  primary:
    "bg-gradient-to-r from-accent-500 to-accent-600 text-white hover:from-accent-400 hover:to-accent-500 glow-accent",
  secondary:
    "bg-white/5 border border-white/10 text-white/90 hover:bg-white/10 hover:border-white/20",
  ghost:
    "bg-transparent text-white/60 hover:text-white hover:bg-white/5",
};

export default function Button({
  variant = "primary",
  isLoading = false,
  icon,
  children,
  className = "",
  disabled,
  ...props
}: ButtonProps) {
  return (
    <motion.button
      whileHover={{ scale: disabled || isLoading ? 1 : 1.02 }}
      whileTap={{ scale: disabled || isLoading ? 1 : 0.98 }}
      transition={{ type: "spring", stiffness: 400, damping: 17 }}
      className={`
        relative inline-flex items-center justify-center gap-2
        px-6 py-3 rounded-xl font-medium text-sm
        transition-all duration-200 ease-out
        disabled:opacity-50 disabled:cursor-not-allowed
        cursor-pointer
        ${variantStyles[variant]}
        ${className}
      `}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : icon ? (
        <span className="w-4 h-4">{icon}</span>
      ) : null}
      {children}
    </motion.button>
  );
}
