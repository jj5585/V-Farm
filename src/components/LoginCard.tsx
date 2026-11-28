"use client";

import { useState } from "react";
import { AlertCircle, ShieldCheck, Sprout } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface LoginCardProps {
  nextPath: string | null;
  errorMessage: string | null;
  isConfigured: boolean;
}

export function LoginCard({
  nextPath,
  errorMessage,
  isConfigured,
}: LoginCardProps) {
  const [loading, setLoading] = useState(false);
  const [clientError, setClientError] = useState<string | null>(errorMessage);

  async function handleGoogleLogin() {
    setClientError(null);
    if (!isConfigured) {
      setClientError(
        "Supabase Auth key is missing. Add NEXT_PUBLIC_SUPABASE_ANON_KEY to .env to enable Google OAuth."
      );
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const callbackUrl = new URL("/auth/callback", window.location.origin);
      if (nextPath) {
        callbackUrl.searchParams.set("next", nextPath);
      }

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: callbackUrl.toString(),
        },
      });

      if (error) {
        setClientError(error.message);
        setLoading(false);
      }
    } catch (err) {
      setClientError(
        err instanceof Error ? err.message : "Failed to start Google sign-in."
      );
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#F8F7F4] px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="card-ledger overflow-hidden">
          <div className="bg-[#1F3A2E] px-7 py-7 text-white">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-white/10 text-[#F6DF9F]">
                <Sprout className="h-6 w-6" />
              </div>
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-widest text-[#E6D5A9]">
                  Estate Operating System
                </span>
                <h1 className="font-editorial text-3xl font-semibold tracking-tight">
                  V Farm
                </h1>
              </div>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-[#D5DDD8]">
              One traceable ledger for Farm Owners and Field Managers—daily
              attendance snapshots, fertilizer stock, rain logs, and live plot
              P&amp;L.
            </p>
          </div>

          <div className="space-y-5 p-7">
            {(clientError || !isConfigured) && (
              <div className="flex items-start gap-2.5 rounded-lg border border-[#EFC7C1] bg-[#FDF2F0] p-3.5 text-xs font-medium text-[#B44332]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  {clientError ??
                    "Set NEXT_PUBLIC_SUPABASE_ANON_KEY in .env to enable Google OAuth sign-in."}
                </span>
              </div>
            )}

            {nextPath?.startsWith("/invite/") && (
              <div className="rounded-lg border border-[#E9D7A6] bg-[#FDF8EB] px-3.5 py-2.5 text-xs font-medium text-[#7D5C14]">
                Sign in with Google to accept your Field Manager estate invite.
              </div>
            )}

            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleLogin}
              className="flex min-h-[52px] w-full items-center justify-center gap-3 rounded-lg border border-[#CCC7BC] bg-white px-4 text-sm font-semibold text-[#161A17] transition-colors hover:bg-[#F1EFEA] disabled:opacity-60"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              {loading ? "Redirecting to Google..." : "Continue with Google"}
            </button>

            <div className="flex items-center gap-2 border-t border-[#E2DFD7] pt-4 text-xs text-[#525852]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#1F3A2E]" />
              <span>
                Tenant-isolated workspace with Owner &amp; Field Manager access
                control.
              </span>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
