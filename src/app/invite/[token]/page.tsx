import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSupabaseAuthUser } from "@/lib/auth";
import { getSupabaseEnv } from "@/lib/supabase/server";
import { InviteAcceptCard } from "@/components/InviteAcceptCard";

export const dynamic = "force-dynamic";

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const invite = await prisma.farmInvite.findUnique({
    where: { token },
    include: { farm: true, invitedBy: true },
  });

  if (!invite) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F8F7F4] px-4">
        <div className="card-ledger w-full max-w-md space-y-4 p-7 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FDF2F0] text-[#B44332]">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h1 className="font-editorial text-2xl font-semibold text-[#161A17]">
            Invalid Invite Link
          </h1>
          <p className="text-xs text-[#525852]">
            This estate invitation link does not exist or has been removed.
          </p>
          <Link
            href="/login"
            className="btn-primary flex min-h-[44px] w-full items-center justify-center text-sm"
          >
            Go to Sign In
          </Link>
        </div>
      </main>
    );
  }

  const authUser = await getSupabaseAuthUser();
  const { isConfigured } = getSupabaseEnv();

  return (
    <InviteAcceptCard
      token={invite.token}
      farmName={invite.farm.name}
      farmLocation={invite.farm.location}
      inviterName={invite.invitedBy.name}
      restrictedEmail={invite.email}
      status={invite.status}
      isExpired={invite.expiresAt < new Date()}
      signedInEmail={authUser?.email ?? null}
      isConfigured={isConfigured}
    />
  );
}
