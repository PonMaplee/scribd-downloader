/**
 * Format Selector Component
 *
 * Lets the user choose the output format (PDF, DOCX, TXT).
 * Each option displays as a selectable glass card with an icon.
 *
 * @module components/ui/FormatSelector
 */

"use client";

import { motion } from "framer-motion";
import { FileText, FileType, FileCode } from "lucide-react";

/** Supported export formats */
export type ExportFormat = "pdf" | "docx" | "txt";

interface FormatOption {
  value: ExportFormat;
  label: string;
  description: string;
  icon: React.ReactNode;
}

const FORMAT_OPTIONS: FormatOption[] = [
  {
    value: "pdf",
    label: "PDF",
    description: "Dokumen visual dengan layout asli",
    icon: <FileText className="w-5 h-5" />,
  },
  {
    value: "docx",
    label: "DOCX",
    description: "Dokumen Word yang bisa diedit",
    icon: <FileType className="w-5 h-5" />,
  },
  {
    value: "txt",
    label: "TXT",
    description: "Teks murni tanpa formatting",
    icon: <FileCode className="w-5 h-5" />,
  },
];

interface FormatSelectorProps {
  /** Currently selected format */
  selected: ExportFormat;
  /** Callback when user selects a format */
  onSelect: (format: ExportFormat) => void;
  /** Disable selector during processing */
  disabled?: boolean;
}

export default function FormatSelector({
  selected,
  onSelect,
  disabled = false,
}: FormatSelectorProps) {
  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-white/60">
        Format Output
      </label>

      <div className="grid grid-cols-3 gap-3">
        {FORMAT_OPTIONS.map((option) => {
          const isSelected = selected === option.value;

          return (
            <motion.button
              key={option.value}
              type="button"
              whileHover={{ scale: disabled ? 1 : 1.03 }}
              whileTap={{ scale: disabled ? 1 : 0.97 }}
              onClick={() => !disabled && onSelect(option.value)}
              disabled={disabled}
              className={`
                relative flex flex-col items-center gap-2 p-4
                rounded-xl border transition-all duration-200
                cursor-pointer disabled:cursor-not-allowed
                ${
                  isSelected
                    ? "bg-accent-500/10 border-accent-500/40 text-accent-400"
                    : "bg-white/3 border-white/8 text-white/50 hover:bg-white/5 hover:border-white/12"
                }
              `}
            >
              {/* Glow ring when selected */}
              {isSelected && (
                <motion.div
                  layoutId="format-selector-glow"
                  className="absolute inset-0 rounded-xl border-2 border-accent-500/30"
                  transition={{ type: "spring", stiffness: 300, damping: 30 }}
                />
              )}

              {option.icon}
              <span className="text-sm font-medium">{option.label}</span>
              <span className="text-[10px] text-center leading-tight opacity-60">
                {option.description}
              </span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
