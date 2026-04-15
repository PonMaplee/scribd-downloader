/**
 * Progress Bar Component
 *
 * Animated progress bar with shimmer effect and percentage label.
 * Used during document generation to show real-time progress.
 *
 * @module components/ui/ProgressBar
 */

"use client";

import { motion } from "framer-motion";

interface ProgressBarProps {
  /** Current progress value (0-100) */
  progress: number;
  /** Optional label text shown above the bar */
  label?: string;
  /** What stage the process is in */
  status?: string;
}

export default function ProgressBar({
  progress,
  label,
  status,
}: ProgressBarProps) {
  const clampedProgress = Math.min(100, Math.max(0, progress));

  return (
    <div className="w-full space-y-2">
      {/* Header row: label and percentage */}
      <div className="flex items-center justify-between text-sm">
        <span className="text-white/60">{label || "Memproses..."}</span>
        <span className="text-accent-400 font-mono font-medium">
          {clampedProgress}%
        </span>
      </div>

      {/* Bar track */}
      <div className="w-full h-2 bg-white/5 rounded-full overflow-hidden">
        <motion.div
          className="h-full rounded-full progress-bar-fill"
          initial={{ width: 0 }}
          animate={{ width: `${clampedProgress}%` }}
          transition={{ duration: 0.3, ease: "easeOut" }}
        />
      </div>

      {/* Status text */}
      {status && (
        <p className="text-xs text-white/40">{status}</p>
      )}
    </div>
  );
}
