import { cache } from "react";
import { revalidateTag, unstable_cache } from "next/cache";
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

async function fetchUserAndFarmByAuthId(
  authId: string
): Promise<AuthContext | null> {
  const dbUser = await prisma.user.findUnique({
    where: { authId },
    select: {
      id: true,
      authId: true,
      email: true,
      name: true,
      avatarUrl: true,
      phone: true,
      farmMemberships: {
        select: {
          role: true,
          farm: {
            select: {
              id: true,
              ownerId: true,
              name: true,
              location: true,
              totalAreaAcres: true,
              primaryCrops: true,
              currency: true,
              paydayOfWeek: true,
            },
          },
        },
        orderBy: { joinedAt: "asc" },
        take: 1,
      },
    },
  });

  const membership = dbUser?.farmMemberships[0];
  if (!dbUser || !membership) return null;

  const role: Role =
    membership.role.toUpperCase() === "OWNER" ? "owner" : "manager";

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
    farm: membership.farm,
    role,
  };
}

function getCachedUserAndFarm(authId: string): Promise<AuthContext | null> {
  return unstable_cache(
    () => fetchUserAndFarmByAuthId(authId),
    ["auth-context-v1", authId],
    { tags: [`user-${authId}`], revalidate: 300 }
  )();
}

/**
 * Strict server-side authentication & tenant membership guard.
 * Deduplicated per request via React.cache() and caches the Prisma User+Farm lookup via unstable_cache.
 */
export const getAuthContext = cache(async (): Promise<AuthContext> => {
  const t0 = Date.now();
  const authUser = await getSupabaseAuthUser();
  if (!authUser) {
    redirect("/login");
  }

  let ctx = await getCachedUserAndFarm(authUser.id);

  // Fallback for brand-new user or email-linked account not yet keyed by authId
  if (!ctx) {
    await syncPrismaUserFromSupabase(authUser);
    ctx = await fetchUserAndFarmByAuthId(authUser.id);
    if (ctx) {
      try {
        revalidateTag(`user-${authUser.id}`);
      } catch {
        // Ignore if called during pure Server Component render before mutation
      }
    }
  }

  if (!ctx) {
    console.log(
      `[perf] getAuthContext (redirect onboarding): ${Date.now() - t0}ms`
    );
    redirect("/onboarding");
  }

  console.log(`[perf] getAuthContext: ${Date.now() - t0}ms`);
  return ctx;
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
