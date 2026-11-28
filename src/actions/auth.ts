"use server";

import crypto from "crypto";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  getSupabaseAuthUser,
  requireOwnerContext,
  syncPrismaUserFromSupabase,
} from "@/lib/auth";
import { revalidateFarmData, revalidateUserAuth } from "@/lib/cache";
import { prisma } from "@/lib/prisma";
import type { PayType } from "@/lib/types";

export async function signOutAction() {
  const supabase = await createClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  redirect("/login");
}

export async function completeOnboarding(input: {
  ownerName: string;
  farmName: string;
  location: string;
  primaryCrops: string;
  totalAreaAcres: number;
  plotName: string;
  plotCropType: string;
  plotAreaAcres: number;
  starterCategories: Array<{
    name: string;
    payType: PayType;
    defaultRate: number;
    unitLabel: string;
  }>;
}) {
  const authUser = await getSupabaseAuthUser();
  if (!authUser) {
    redirect("/login");
  }

  const user = await syncPrismaUserFromSupabase(authUser);

  const existingMembership = await prisma.farmMember.findFirst({
    where: { userId: user.id },
  });
  if (existingMembership) {
    revalidateUserAuth(authUser.id);
    redirect("/");
  }

  const farmName = input.farmName.trim();
  const location = input.location.trim();
  const primaryCrops = input.primaryCrops.trim();
  const plotName = input.plotName.trim();
  const plotCropType = input.plotCropType.trim();

  if (!farmName || !location || !plotName || !plotCropType) {
    throw new Error("Please complete all required estate and plot fields.");
  }

  const trimmedOwnerName = input.ownerName.trim();
  if (trimmedOwnerName && trimmedOwnerName !== user.name) {
    await prisma.user.update({
      where: { id: user.id },
      data: { name: trimmedOwnerName },
    });
  }

  const validStarterCategories = input.starterCategories
    .filter((cat) => cat.name.trim().length > 0)
    .map((cat) => ({
      name: cat.name.trim(),
      payType: cat.payType,
      defaultRate: Number(cat.defaultRate) || 0,
      unitLabel: cat.unitLabel,
      createdById: user.id,
      createdByRole: "owner",
    }));

  const farm = await prisma.farm.create({
    data: {
      ownerId: user.id,
      name: farmName,
      location,
      primaryCrops: primaryCrops || plotCropType,
      totalAreaAcres:
        Number(input.totalAreaAcres) || Number(input.plotAreaAcres) || 1,
      currency: "INR",
      paydayOfWeek: 6,
      members: {
        create: {
          userId: user.id,
          role: "OWNER",
        },
      },
      plots: {
        create: {
          name: plotName,
          cropType: plotCropType,
          areaAcres: Number(input.plotAreaAcres) || 1,
        },
      },
      ...(validStarterCategories.length > 0
        ? {
            workerCategories: {
              create: validStarterCategories,
            },
          }
        : {}),
      auditEvents: {
        create: {
          actorId: user.id,
          actorRole: "owner",
          actionType: "farm_created",
          summary: `${farmName} initialized with ${plotName}`,
        },
      },
    },
  });

  revalidateUserAuth(authUser.id);
  revalidateFarmData(farm.id);
  redirect("/");
}

export async function createFarmInvite(input: { email?: string }) {
  const ctx = await requireOwnerContext();
  const token = crypto.randomBytes(16).toString("hex");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const cleanEmail = input.email?.trim().toLowerCase() || null;

  const [invite] = await Promise.all([
    prisma.farmInvite.create({
      data: {
        farmId: ctx.farm.id,
        email: cleanEmail,
        token,
        role: "MANAGER",
        status: "PENDING",
        invitedById: ctx.user.id,
        expiresAt,
      },
    }),
    prisma.auditEvent.create({
      data: {
        farmId: ctx.farm.id,
        actorId: ctx.user.id,
        actorRole: "owner",
        actionType: "invite_created",
        summary: cleanEmail
          ? `Generated Manager invite link for ${cleanEmail}`
          : "Generated shareable Manager invite link",
      },
    }),
  ]);

  revalidateFarmData(ctx.farm.id);
  return { token: invite.token, id: invite.id };
}

export async function revokeFarmInvite(inviteId: string) {
  const ctx = await requireOwnerContext();
  await prisma.farmInvite.updateMany({
    where: { id: inviteId, farmId: ctx.farm.id, status: "PENDING" },
    data: { status: "REVOKED" },
  });
  revalidateFarmData(ctx.farm.id);
}

export async function removeFarmMember(memberId: string) {
  const ctx = await requireOwnerContext();
  const target = await prisma.farmMember.findFirst({
    where: { id: memberId, farmId: ctx.farm.id },
    include: { user: true },
  });

  if (!target) {
    throw new Error("Team member not found.");
  }
  if (target.userId === ctx.user.id || target.role === "OWNER") {
    throw new Error("The Farm Owner cannot be removed.");
  }

  await Promise.all([
    prisma.farmMember.delete({ where: { id: target.id } }),
    prisma.auditEvent.create({
      data: {
        farmId: ctx.farm.id,
        actorId: ctx.user.id,
        actorRole: "owner",
        actionType: "member_removed",
        summary: `Removed ${target.user.name} (${target.user.email}) from estate managers`,
      },
    }),
  ]);

  revalidateUserAuth(target.user.authId);
  revalidateFarmData(ctx.farm.id);
}

export async function acceptFarmInvite(token: string) {
  const authUser = await getSupabaseAuthUser();
  if (!authUser) {
    redirect(`/login?next=${encodeURIComponent(`/invite/${token}`)}`);
  }

  const user = await syncPrismaUserFromSupabase(authUser);

  const invite = await prisma.farmInvite.findUnique({
    where: { token },
  });

  if (!invite) {
    throw new Error("Invite link is invalid.");
  }
  if (invite.status !== "PENDING") {
    throw new Error(`This invite has already been ${invite.status.toLowerCase()}.`);
  }
  if (invite.expiresAt < new Date()) {
    throw new Error("This invite link has expired.");
  }
  if (
    invite.email &&
    invite.email.toLowerCase() !== user.email.toLowerCase()
  ) {
    throw new Error(
      `This invite was issued for ${invite.email}, but you are signed in as ${user.email}.`
    );
  }

  await prisma.$transaction(
    async (tx) => {
      await tx.farmMember.upsert({
        where: {
          farmId_userId: {
            farmId: invite.farmId,
            userId: user.id,
          },
        },
        update: {},
        create: {
          farmId: invite.farmId,
          userId: user.id,
          role: invite.role,
        },
      });

      await tx.farmInvite.update({
        where: { id: invite.id },
        data: { status: "ACCEPTED" },
      });

      await tx.auditEvent.create({
        data: {
          farmId: invite.farmId,
          actorId: user.id,
          actorRole: invite.role === "OWNER" ? "owner" : "manager",
          actionType: "invite_accepted",
          summary: `${user.name} (${user.email}) accepted invite as Field Manager`,
        },
      });
    },
    { maxWait: 10000, timeout: 20000 }
  );

  revalidateUserAuth(authUser.id);
  revalidateFarmData(invite.farmId);
  redirect("/");
}
