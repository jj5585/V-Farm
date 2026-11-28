import { cache } from "react";
import { redirect } from "next/navigation";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import type { FarmDTO, Role, UserDTO } from "@/lib/types";

export interface AuthContext {
  user: UserDTO;
  farm: FarmDTO;
  role: Role;
}

export const getSupabaseAuthUser = cache(
  async (): Promise<SupabaseUser | null> => {
    const supabase = await createClient();
    if (!supabase) return null;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return user ?? null;
  }
);

export async function syncPrismaUserFromSupabase(
  authUser: SupabaseUser
): Promise<UserDTO> {
  const email = (authUser.email ?? "").trim().toLowerCase();
  const metaName =
    (authUser.user_metadata?.full_name as string | undefined) ??
    (authUser.user_metadata?.name as string | undefined) ??
    (email ? email.split("@")[0] : "Estate User");
  const avatarUrl =
    (authUser.user_metadata?.avatar_url as string | undefined) ??
    (authUser.user_metadata?.picture as string | undefined) ??
    null;

  let user = await prisma.user.findUnique({
    where: { authId: authUser.id },
  });

  if (!user && email) {
    user = await prisma.user.findUnique({
      where: { email },
    });
    if (user) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          authId: authUser.id,
          avatarUrl: avatarUrl ?? user.avatarUrl,
        },
      });
    }
  }

  if (!user) {
    user = await prisma.user.create({
      data: {
        authId: authUser.id,
        email: email || `${authUser.id}@users.vfarm.local`,
        name: metaName,
        avatarUrl,
        role: "owner",
      },
    });
  } else if (avatarUrl && user.avatarUrl !== avatarUrl) {
    user = await prisma.user.update({
      where: { id: user.id },
      data: { avatarUrl },
    });
  }

  return {
    id: user.id,
    authId: user.authId,
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl,
    phone: user.phone,
    role: user.role === "manager" ? "manager" : "owner",
  };
}

/**
 * Strict server-side authentication & tenant membership guard.
 * Deduplicated per request via React.cache() and combines User + FarmMember lookup into one Prisma query.
 */
export const getAuthContext = cache(async (): Promise<AuthContext> => {
  const t0 = Date.now();
  const authUser = await getSupabaseAuthUser();
  if (!authUser) {
    redirect("/login");
  }

  // Fast path: single Prisma query loading User + first FarmMember + Farm
  let dbUser = await prisma.user.findUnique({
    where: { authId: authUser.id },
    include: {
      farmMemberships: {
        include: { farm: true },
        orderBy: { joinedAt: "asc" },
        take: 1,
      },
    },
  });

  // Fallback for first-time Google sign-in or email-linked user
  if (!dbUser) {
    const synced = await syncPrismaUserFromSupabase(authUser);
    dbUser = await prisma.user.findUnique({
      where: { id: synced.id },
      include: {
        farmMemberships: {
          include: { farm: true },
          orderBy: { joinedAt: "asc" },
          take: 1,
        },
      },
    });
  }

  const membership = dbUser?.farmMemberships[0];
  if (!dbUser || !membership) {
    console.log(`[perf] getAuthContext (redirect onboarding): ${Date.now() - t0}ms`);
    redirect("/onboarding");
  }

  const role: Role =
    membership.role.toUpperCase() === "OWNER" ? "owner" : "manager";

  console.log(`[perf] getAuthContext: ${Date.now() - t0}ms`);

  return {
    user: {
      id: dbUser.id,
      authId: dbUser.authId,
      email: dbUser.email,
      name: dbUser.name,
      avatarUrl: dbUser.avatarUrl,
      phone: dbUser.phone,
      role,
    },
    farm: {
      id: membership.farm.id,
      ownerId: membership.farm.ownerId,
      name: membership.farm.name,
      location: membership.farm.location,
      totalAreaAcres: membership.farm.totalAreaAcres,
      primaryCrops: membership.farm.primaryCrops,
      currency: membership.farm.currency,
      paydayOfWeek: membership.farm.paydayOfWeek,
    },
    role,
  };
});

/**
 * Enforces Farm Owner RBAC on sensitive financial/setup mutations.
 */
export async function requireOwnerContext(): Promise<AuthContext> {
  const ctx = await getAuthContext();
  if (ctx.role !== "owner") {
    throw new Error("Forbidden: Only Farm Owners can perform this action.");
  }
  return ctx;
}
