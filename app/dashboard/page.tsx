/**
 * Dashboard Page
 *
 * Main application interface after login. Provides:
 * - URL input for Scribd documents
 * - Format selection (PDF / DOCX / TXT)
 * - Real-time progress tracking during download
 * - Document generation (client-side) and download
 *
 * @module app/dashboard/page
 */

"use client";

import { useState, useEffect, FormEvent, useCallback } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Link2,
  Download,
  FileDown,
  CheckCircle2,
  AlertCircle,
  LogOut,
  BookOpen,
  Sparkles,
} from "lucide-react";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import ProgressBar from "@/components/ui/ProgressBar";
import FormatSelector, {
  type ExportFormat,
} from "@/components/ui/FormatSelector";
import type { ScribdExtractionResult } from "@/lib/parserUtils";

/** Stages the download process goes through */
type DownloadStage =
  | "idle"
  | "extracting"
  | "generating"
  | "complete"
  | "error";

export default function DashboardPage() {
  const router = useRouter();

  // Auth state
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  // Form state
  const [url, setUrl] = useState("");
  const [format, setFormat] = useState<ExportFormat>("pdf");

  // Processing state
  const [stage, setStage] = useState<DownloadStage>("idle");
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [extractionResult, setExtractionResult] =
    useState<ScribdExtractionResult | null>(null);

  // Check auth on mount
  useEffect(() => {
    async function checkAuth() {
      try {
        const res = await fetch("/api/auth/check");
        const data = await res.json();
        if (!data.authenticated) {
          router.replace("/");
          return;
        }
      } catch {
        router.replace("/");
        return;
      }
      setIsCheckingAuth(false);
    }
    checkAuth();
  }, [router]);

  /**
   * Generates the document on the client side after extraction.
   * Dynamically imports the heavy document generation libraries.
   */
  const generateDocument = useCallback(
    async (result: ScribdExtractionResult) => {
      setStage("generating");
      setProgress(0);
      setStatusText("Mempersiapkan dokumen...");

      try {
        // Dynamic import to reduce initial bundle size
        const { generatePdf, generateDocx, generateTxt, downloadBlob } =
          await import("@/lib/documentGenerators");

        const sanitizedTitle = result.meta.title
          .replace(/[^a-zA-Z0-9\s-_]/g, "")
          .trim()
          .replace(/\s+/g, "_");

        let blob: Blob;

        switch (format) {
          case "pdf":
            setStatusText("Merangkai halaman PDF...");
            blob = await generatePdf(result.meta, result.pages, (p) => {
              setProgress(p);
              setStatusText(
                `Memproses halaman ${Math.ceil((p / 100) * result.pages.length)} dari ${result.pages.length}...`
              );
            });
            downloadBlob(blob, `${sanitizedTitle}.pdf`);
            break;

          case "docx":
            setStatusText("Membuat dokumen Word...");
            blob = await generateDocx(result.meta, result.pages, (p) => {
              setProgress(p);
              setStatusText(`Menulis konten dokumen... ${p}%`);
            });
            downloadBlob(blob, `${sanitizedTitle}.docx`);
            break;

          case "txt":
            setStatusText("Mengekstrak teks...");
            blob = generateTxt(result.meta, result.pages);
            setProgress(100);
            downloadBlob(blob, `${sanitizedTitle}.txt`);
            break;
        }

        setStage("complete");
        setStatusText("Dokumen berhasil diunduh!");
      } catch (error) {
        console.error("Generation error:", error);
        setStage("error");
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Gagal membuat dokumen."
        );
      }
    },
    [format]
  );

  /**
   * Handles the full download workflow:
   * 1. Send URL to extract API
   * 2. Receive page data
   * 3. Generate document client-side
   * 4. Trigger browser download
   */
  async function handleDownload(e: FormEvent) {
    e.preventDefault();

    if (!url.trim()) return;

    setStage("extracting");
    setProgress(0);
    setErrorMessage("");
    setStatusText("Mengekstrak data dari Scribd...");

    try {
      // Step 1: Extract document data via API
      const res = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim() }),
      });

      const data = await res.json();

      if (!data.success) {
        throw new Error(data.error || "Ekstraksi gagal.");
      }

      const result: ScribdExtractionResult = data.data;
      setExtractionResult(result);
      setProgress(100);
      setStatusText(
        `Ditemukan ${result.pages.length} halaman — "${result.meta.title}"`
      );

      // Step 2: Generate document client-side
      await generateDocument(result);
    } catch (error) {
      console.error("Download error:", error);
      setStage("error");
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan yang tidak diketahui."
      );
    }
  }

  /** Resets the form to try again */
  function handleReset() {
    setStage("idle");
    setProgress(0);
    setStatusText("");
    setErrorMessage("");
    setExtractionResult(null);
    setUrl("");
  }

  // Loading spinner while checking auth
  if (isCheckingAuth) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="flex gap-1.5">
          <div className="w-2 h-2 rounded-full bg-accent-500 pulse-dot" />
          <div className="w-2 h-2 rounded-full bg-accent-500 pulse-dot" />
          <div className="w-2 h-2 rounded-full bg-accent-500 pulse-dot" />
        </div>
      </div>
    );
  }

  const isProcessing = stage === "extracting" || stage === "generating";

  return (
    <main className="flex flex-col flex-1 min-h-screen">
      {/* Header */}
      <header className="shrink-0 border-b border-white/5">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-linear-to-br from-accent-500 to-accent-700 flex items-center justify-center">
              <BookOpen className="w-4 h-4 text-white" />
            </div>
            <div>
              <h1 className="text-sm font-semibold text-white">
                Scribd Downloader
              </h1>
              <p className="text-[11px] text-white/30">
                Personal Cloud Tool
              </p>
            </div>
          </div>

          <Button
            variant="ghost"
            onClick={() => {
              // Clear cookies by navigating to login
              document.cookie =
                "scribd_dl_auth=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
              router.replace("/");
            }}
            icon={<LogOut className="w-4 h-4" />}
          >
            Keluar
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex items-start justify-center pt-12 pb-20 px-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-2xl space-y-6"
        >
          {/* Hero Text */}
          <div className="text-center mb-8">
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent-500/10 border border-accent-500/20 text-accent-400 text-xs font-medium mb-4"
            >
              <Sparkles className="w-3 h-3" />
              Serverless · Cepat · Privat
            </motion.div>

            <h2 className="text-3xl font-bold text-white mb-2">
              Download Dokumen Scribd
            </h2>
            <p className="text-white/40 text-sm max-w-md mx-auto">
              Tempel URL dokumen Scribd, pilih format, dan dokumen akan
              langsung terunduh ke perangkat Anda.
            </p>
          </div>

          {/* Download Form */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="glass-card p-6 space-y-6"
          >
            <form onSubmit={handleDownload} className="space-y-5">
              {/* URL Input */}
              <Input
                label="URL Dokumen Scribd"
                type="url"
                placeholder="https://www.scribd.com/document/123456/judul-dokumen"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                icon={<Link2 className="w-4 h-4" />}
                disabled={isProcessing}
                required
              />

              {/* Format Selector */}
              <FormatSelector
                selected={format}
                onSelect={setFormat}
                disabled={isProcessing}
              />

              {/* Submit Button */}
              <Button
                type="submit"
                isLoading={isProcessing}
                icon={<Download className="w-4 h-4" />}
                className="w-full"
                disabled={isProcessing || !url.trim()}
              >
                {isProcessing
                  ? stage === "extracting"
                    ? "Mengekstrak..."
                    : "Membuat Dokumen..."
                  : `Download ${format.toUpperCase()}`}
              </Button>
            </form>

            {/* Progress Section */}
            <AnimatePresence mode="wait">
              {isProcessing && (
                <motion.div
                  key="progress"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="pt-2"
                >
                  <ProgressBar
                    progress={progress}
                    label={
                      stage === "extracting"
                        ? "Ekstraksi Data"
                        : "Membuat Dokumen"
                    }
                    status={statusText}
                  />
                </motion.div>
              )}

              {stage === "complete" && (
                <motion.div
                  key="complete"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="flex flex-col items-center gap-3 pt-4"
                >
                  <div className="flex items-center gap-2 text-green-400">
                    <CheckCircle2 className="w-5 h-5" />
                    <span className="text-sm font-medium">
                      Download selesai!
                    </span>
                  </div>

                  {extractionResult && (
                    <div className="text-center">
                      <p className="text-xs text-white/40">
                        &quot;{extractionResult.meta.title}&quot; ·{" "}
                        {extractionResult.pages.length} halaman ·{" "}
                        {format.toUpperCase()}
                      </p>
                    </div>
                  )}

                  <div className="flex gap-3 mt-2">
                    <Button variant="secondary" onClick={handleReset}>
                      Download Lagi
                    </Button>
                    {extractionResult && format !== "txt" && (
                      <Button
                        variant="ghost"
                        onClick={() => generateDocument(extractionResult)}
                        icon={<FileDown className="w-4 h-4" />}
                      >
                        Unduh Ulang
                      </Button>
                    )}
                  </div>
                </motion.div>
              )}

              {stage === "error" && (
                <motion.div
                  key="error"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="pt-4"
                >
                  <div className="flex items-start gap-3 p-4 rounded-xl bg-red-500/10 border border-red-500/20">
                    <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-medium text-red-400 mb-1">
                        Gagal
                      </p>
                      <p className="text-xs text-red-300/70">
                        {errorMessage}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex justify-center">
                    <Button variant="secondary" onClick={handleReset}>
                      Coba Lagi
                    </Button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          {/* Info Cards */}
          <div className="grid grid-cols-3 gap-3">
            {[
              {
                title: "Cepat",
                desc: "Proses di bawah 10 detik",
                emoji: "⚡",
              },
              {
                title: "Privat",
                desc: "Dilindungi password",
                emoji: "🔒",
              },
              {
                title: "Ringan",
                desc: "Tanpa headless browser",
                emoji: "☁️",
              },
            ].map((card) => (
              <motion.div
                key={card.title}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
                className="glass-card p-4 text-center"
              >
                <span className="text-xl mb-2 block">{card.emoji}</span>
                <p className="text-xs font-medium text-white/80">
                  {card.title}
                </p>
                <p className="text-[10px] text-white/30 mt-0.5">
                  {card.desc}
                </p>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Footer */}
      <footer className="shrink-0 border-t border-white/5 py-4">
        <p className="text-center text-[11px] text-white/20">
          Scribd Downloader · Personal Edition · Vercel Serverless
        </p>
      </footer>
    </main>
  );
}
