import { NextResponse, type NextRequest } from "next/server";
import { revalidateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { syncPrismaUserFromSupabase } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function sanitizeNext(nextParam: string | null): string | null {
  if (!nextParam) return null;
  if (!nextParam.startsWith("/") || nextParam.startsWith("//")) return null;
  return nextParam;
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const nextPath = sanitizeNext(searchParams.get("next"));

  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=missing_code`);
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.redirect(`${origin}/login?error=supabase_not_configured`);
  }

  const { error: exchangeError } =
    await supabase.auth.exchangeCodeForSession(code);

  if (exchangeError) {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent(exchangeError.message)}`
    );
  }

  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  if (!authUser) {
    return NextResponse.redirect(`${origin}/login?error=no_user_session`);
  }

  const prismaUser = await syncPrismaUserFromSupabase(authUser);

  // 1. Explicit invite link takes precedence
  if (nextPath && nextPath.startsWith("/invite/")) {
    return NextResponse.redirect(`${origin}${nextPath}`);
  }

  // 2. Auto-accept matching PENDING invite by email if not already a member
  if (prismaUser.email) {
    const matchingInvite = await prisma.farmInvite.findFirst({
      where: {
        email: { equals: prismaUser.email, mode: "insensitive" },
        status: "PENDING",
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });

    if (matchingInvite) {
      await prisma.$transaction(async (tx) => {
        await tx.farmMember.upsert({
          where: {
            farmId_userId: {
              farmId: matchingInvite.farmId,
              userId: prismaUser.id,
            },
          },
          update: {},
          create: {
            farmId: matchingInvite.farmId,
            userId: prismaUser.id,
            role: matchingInvite.role,
          },
        });

        await tx.farmInvite.update({
          where: { id: matchingInvite.id },
          data: { status: "ACCEPTED" },
        });

        await tx.auditEvent.create({
          data: {
            farmId: matchingInvite.farmId,
            actorId: prismaUser.id,
            actorRole: matchingInvite.role === "OWNER" ? "owner" : "manager",
            actionType: "invite_accepted",
            summary: `${prismaUser.name} (${prismaUser.email}) joined the estate via invite`,
          },
        });
      }, { maxWait: 10000, timeout: 20000 });

      revalidateTag(`user-${authUser.id}`);
      revalidateTag(`farm-${matchingInvite.farmId}`);
      return NextResponse.redirect(`${origin}/`);
    }
  }

  // 3. Existing farm member -> /
  const membership = await prisma.farmMember.findFirst({
    where: { userId: prismaUser.id },
  });

  if (membership) {
    return NextResponse.redirect(`${origin}${nextPath ?? "/"}`);
  }

  // 4. New user with no farm -> /onboarding
  return NextResponse.redirect(`${origin}/onboarding`);
}
