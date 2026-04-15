/**
 * Login Page (Home Route)
 *
 * Entry point of the application. Displays a premium-styled
 * password gate to protect the tool from unauthorized access.
 * Automatically redirects to dashboard if already authenticated.
 *
 * @module app/page
 */

"use client";

import { useState, useEffect, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Lock, ArrowRight, Shield } from "lucide-react";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";

export default function LoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(true);

  // Check if already authenticated
  useEffect(() => {
    async function checkAuth() {
      try {
        const res = await fetch("/api/auth/check");
        const data = await res.json();
        if (data.authenticated) {
          router.replace("/dashboard");
        }
      } catch {
        // Not authenticated, stay on login
      } finally {
        setIsCheckingSession(false);
      }
    }
    checkAuth();
  }, [router]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      const data = await res.json();

      if (data.success) {
        router.push("/dashboard");
      } else {
        setError(data.error || "Login gagal.");
        setPassword("");
      }
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setIsLoading(false);
    }
  }

  // Show nothing while checking session
  if (isCheckingSession) {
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

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="w-full max-w-md"
      >
        {/* Logo & Branding */}
        <div className="text-center mb-10">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
            className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-linear-to-br from-accent-500 to-accent-700 mb-5 glow-accent-strong"
          >
            <Shield className="w-8 h-8 text-white" />
          </motion.div>

          <h1 className="text-2xl font-bold text-white mb-2">
            Scribd Downloader
          </h1>
          <p className="text-sm text-white/40">
            Private utility tool — masukkan password untuk melanjutkan
          </p>
        </div>

        {/* Login Card */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="glass-card p-8"
        >
          <form onSubmit={handleSubmit} className="space-y-6">
            <Input
              label="Password"
              type="password"
              placeholder="Masukkan password akses"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              icon={<Lock className="w-4 h-4" />}
              error={error}
              autoFocus
              required
            />

            <Button
              type="submit"
              isLoading={isLoading}
              icon={<ArrowRight className="w-4 h-4" />}
              className="w-full"
            >
              Masuk
            </Button>
          </form>

          {/* Error Message Animation */}
          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-4 p-3 rounded-lg bg-red-500/10 border border-red-500/20"
              >
                <p className="text-sm text-red-400">{error}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* Footer */}
        <p className="text-center text-xs text-white/20 mt-8">
          Dilindungi oleh password ·{" "}
          <span className="text-white/30">Vercel Serverless</span>
        </p>
      </motion.div>
    </main>
  );
}
