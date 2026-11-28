"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, LogOut, Sprout, UserCheck } from "lucide-react";
import { acceptFarmInvite, signOutAction } from "@/actions/auth";
import { createClient } from "@/lib/supabase/client";

interface InviteAcceptCardProps {
  token: string;
  farmName: string;
  farmLocation: string;
  inviterName: string;
  restrictedEmail: string | null;
  status: string;
  isExpired: boolean;
  signedInEmail: string | null;
  isConfigured: boolean;
}

export function InviteAcceptCard({
  token,
  farmName,
  farmLocation,
  inviterName,
  restrictedEmail,
  status,
  isExpired,
  signedInEmail,
  isConfigured,
}: InviteAcceptCardProps) {
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [oauthLoading, setOauthLoading] = useState(false);

  const emailMismatch =
    Boolean(restrictedEmail && signedInEmail) &&
    restrictedEmail!.toLowerCase() !== signedInEmail!.toLowerCase();

  const isUnavailable = status !== "PENDING" || isExpired;

  async function handleGoogleSignInForInvite() {
    setErrorMsg(null);
    if (!isConfigured) {
      setErrorMsg("Missing NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.");
      return;
    }
    setOauthLoading(true);
    try {
      const supabase = createClient();
      const callbackUrl = new URL("/auth/callback", window.location.origin);
      callbackUrl.searchParams.set("next", `/invite/${token}`);

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: callbackUrl.toString(),
        },
      });
      if (error) {
        setErrorMsg(error.message);
        setOauthLoading(false);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "OAuth sign-in failed.");
      setOauthLoading(false);
    }
  }

  function handleAccept() {
    setErrorMsg(null);
    startTransition(async () => {
      try {
        await acceptFarmInvite(token);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : "Unable to accept invite."
        );
      }
    });
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F8F7F4] px-4 py-12">
      <div className="card-ledger w-full max-w-md overflow-hidden">
        <div className="bg-[#1F3A2E] px-7 py-6 text-white">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-[#F6DF9F]">
              <Sprout className="h-5 w-5" />
            </div>
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#E6D5A9]">
                Field Manager Invitation
              </span>
              <h1 className="font-editorial text-2xl font-semibold">
                {farmName}
              </h1>
            </div>
          </div>
          <p className="mt-2 text-xs text-[#D5DDD8]">{farmLocation}</p>
        </div>

        <div className="space-y-4 p-7">
          {isUnavailable ? (
            <div className="space-y-4">
              <div className="flex items-start gap-2.5 rounded-lg border border-[#EFC7C1] bg-[#FDF2F0] p-4 text-xs font-medium text-[#B44332]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  {isExpired
                    ? "This invitation link has expired. Ask the Farm Owner to generate a fresh link."
                    : `This invitation has been ${status.toLowerCase()}.`}
                </span>
              </div>
              <Link
                href="/"
                className="btn-secondary flex min-h-[46px] w-full items-center justify-center text-sm"
              >
                Go to V Farm
              </Link>
            </div>
          ) : (
            <>
              <div className="rounded-lg border border-[#E2DFD7] bg-[#F8F7F4] p-4 text-sm text-[#161A17]">
                <strong>{inviterName}</strong> invited you to join{" "}
                <strong>{farmName}</strong> as a <strong>Field Manager</strong>.
                {restrictedEmail && (
                  <p className="mt-1.5 text-xs text-[#525852]">
                    Issued for email:{" "}
                    <strong className="text-[#161A17]">{restrictedEmail}</strong>
                  </p>
                )}
              </div>

              {errorMsg && (
                <div className="flex items-start gap-2 rounded-lg border border-[#EFC7C1] bg-[#FDF2F0] p-3 text-xs font-medium text-[#B44332]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {!signedInEmail ? (
                <button
                  type="button"
                  disabled={oauthLoading}
                  onClick={handleGoogleSignInForInvite}
                  className="btn-primary flex min-h-[50px] w-full items-center justify-center gap-2.5 text-sm"
                >
                  <UserCheck className="h-4 w-4" />
                  {oauthLoading
                    ? "Redirecting to Google..."
                    : "Continue with Google to Join Estate"}
                </button>
              ) : emailMismatch ? (
                <div className="space-y-3">
                  <div className="rounded-lg border border-[#EFC7C1] bg-[#FDF2F0] p-3 text-xs text-[#B44332]">
                    You are currently signed in as{" "}
                    <strong>{signedInEmail}</strong>, which does not match{" "}
                    <strong>{restrictedEmail}</strong>.
                  </div>
                  <form action={signOutAction}>
                    <button
                      type="submit"
                      className="btn-secondary flex min-h-[46px] w-full items-center justify-center gap-2 text-sm"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign Out &amp; Switch Google Account
                    </button>
                  </form>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="text-xs text-[#525852]">
                    Signed in as <strong className="text-[#161A17]">{signedInEmail}</strong>
                  </div>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={handleAccept}
                    className="btn-primary flex min-h-[50px] w-full items-center justify-center gap-2 text-sm"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {isPending
                      ? "Joining Estate..."
                      : "Accept & Open Field Console"}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </main>
  );
}
