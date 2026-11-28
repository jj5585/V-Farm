"use server";

import { getAuthContext, requireOwnerContext } from "@/lib/auth";
import { revalidateFarmData, revalidateUserAuth } from "@/lib/cache";
import { prisma } from "@/lib/prisma";
import { formatINR } from "@/lib/format";
import type { PayType, TaskStatus } from "@/lib/types";

function isManagerialCategory(cat: { isOwnerOnly?: boolean; name: string }): boolean {
  return Boolean(cat.isOwnerOnly) || cat.name.toLowerCase().includes("manager");
}

export async function updateFarmProfile(input: {
  name: string;
  location: string;
  totalAreaAcres: number;
  primaryCrops: string;
  paydayOfWeek: number;
}) {
  const ctx = await requireOwnerContext();
  await prisma.farm.update({
    where: { id: ctx.farm.id },
    data: {
      name: input.name.trim(),
      location: input.location.trim(),
      totalAreaAcres: Number(input.totalAreaAcres) || 0,
      primaryCrops: input.primaryCrops.trim(),
      paydayOfWeek: Number(input.paydayOfWeek),
    },
  });
  revalidateUserAuth(ctx.user.authId);
  revalidateFarmData(ctx.farm.id);
}

export async function createPlot(input: {
  name: string;
  cropType: string;
  areaAcres: number;
  notes?: string;
}) {
  const ctx = await requireOwnerContext();
  await prisma.plot.create({
    data: {
      farmId: ctx.farm.id,
      name: input.name.trim(),
      cropType: input.cropType.trim(),
      areaAcres: Number(input.areaAcres) || 0,
      notes: input.notes?.trim() || null,
    },
  });
  revalidateFarmData(ctx.farm.id);
}

export async function updatePlot(input: {
  id: string;
  name: string;
  cropType: string;
  areaAcres: number;
  notes?: string;
}) {
  const ctx = await requireOwnerContext();
  await prisma.plot.updateMany({
    where: { id: input.id, farmId: ctx.farm.id },
    data: {
      name: input.name.trim(),
      cropType: input.cropType.trim(),
      areaAcres: Number(input.areaAcres) || 0,
      notes: input.notes?.trim() || null,
    },
  });
  revalidateFarmData(ctx.farm.id);
}

export async function deletePlot(id: string) {
  const ctx = await requireOwnerContext();
  await prisma.plot.deleteMany({ where: { id, farmId: ctx.farm.id } });
  revalidateFarmData(ctx.farm.id);
}

export async function createWorkerCategory(input: {
  name: string;
  payType: PayType;
  defaultRate: number;
  unitLabel: string;
  isOwnerOnly?: boolean;
}) {
  const ctx = await getAuthContext();
  const rate = Number(input.defaultRate) || 0;
  const cleanName = input.name.trim();
  const cleanUnit =
    input.unitLabel.trim() || (input.payType === "daily" ? "day" : "kg");

  if (
    ctx.role !== "owner" &&
    isManagerialCategory({ isOwnerOnly: input.isOwnerOnly, name: cleanName })
  ) {
    throw new Error("Unauthorized");
  }

  const isOwnerOnly =
    ctx.role === "owner" ? Boolean(input.isOwnerOnly) : false;

  await Promise.all([
    prisma.workerCategory.create({
      data: {
        farmId: ctx.farm.id,
        name: cleanName,
        payType: input.payType,
        defaultRate: rate,
        unitLabel: cleanUnit,
        isOwnerOnly,
        createdById: ctx.user.id,
        createdByRole: ctx.role,
      },
    }),
    ...(ctx.role === "manager"
      ? [
          prisma.auditEvent.create({
            data: {
              farmId: ctx.farm.id,
              actorId: ctx.user.id,
              actorRole: ctx.role,
              actionType: "category_created",
              summary: `Manager created worker tier '${cleanName}' at ${formatINR(rate)}/${cleanUnit}`,
            },
          }),
        ]
      : []),
  ]);
  revalidateFarmData(ctx.farm.id);
}

export async function updateWorkerCategoryRate(input: {
  id: string;
  name: string;
  defaultRate: number;
  unitLabel: string;
  isOwnerOnly?: boolean;
}) {
  const ctx = await getAuthContext();
  const rate = Number(input.defaultRate) || 0;
  const cleanName = input.name.trim();

  const existing = await prisma.workerCategory.findFirst({
    where: { id: input.id, farmId: ctx.farm.id },
  });
  if (!existing) throw new Error("Worker category not found.");

  if (
    ctx.role !== "owner" &&
    (isManagerialCategory(existing) ||
      isManagerialCategory({ isOwnerOnly: input.isOwnerOnly, name: cleanName }))
  ) {
    throw new Error("Unauthorized");
  }

  const nextIsOwnerOnly =
    ctx.role === "owner" && input.isOwnerOnly !== undefined
      ? Boolean(input.isOwnerOnly)
      : existing.isOwnerOnly;

  await Promise.all([
    prisma.workerCategory.update({
      where: { id: existing.id },
      data: {
        name: cleanName,
        defaultRate: rate,
        unitLabel: input.unitLabel.trim(),
        isOwnerOnly: nextIsOwnerOnly,
      },
    }),
    ...(ctx.role === "manager"
      ? [
          prisma.auditEvent.create({
            data: {
              farmId: ctx.farm.id,
              actorId: ctx.user.id,
              actorRole: ctx.role,
              actionType: "category_updated",
              summary: `Manager updated tier '${cleanName}' rate to ${formatINR(rate)}/${input.unitLabel} (historical logs preserved)`,
            },
          }),
        ]
      : []),
  ]);
  revalidateFarmData(ctx.farm.id);
}

export async function deleteWorkerCategory(id: string) {
  const ctx = await requireOwnerContext();
  const workerCount = await prisma.worker.count({
    where: { categoryId: id, farmId: ctx.farm.id },
  });
  if (workerCount > 0) {
    throw new Error("Cannot delete a pay tier that still has assigned workers.");
  }
  await prisma.workerCategory.deleteMany({
    where: { id, farmId: ctx.farm.id },
  });
  revalidateFarmData(ctx.farm.id);
}

export async function createWorker(input: {
  categoryId: string;
  name: string;
  phone?: string;
  customRateOverride?: number | null;
}) {
  const ctx = await getAuthContext();
  const category = await prisma.workerCategory.findFirst({
    where: { id: input.categoryId, farmId: ctx.farm.id },
  });
  if (!category) throw new Error("Invalid worker category.");

  if (ctx.role !== "owner" && isManagerialCategory(category)) {
    throw new Error("Unauthorized");
  }

  await prisma.worker.create({
    data: {
      farmId: ctx.farm.id,
      categoryId: category.id,
      name: input.name.trim(),
      phone: input.phone?.trim() || null,
      customRateOverride:
        input.customRateOverride && input.customRateOverride > 0
          ? Number(input.customRateOverride)
          : null,
      isActive: true,
    },
  });
  revalidateFarmData(ctx.farm.id);
}

export async function updateWorker(input: {
  id: string;
  categoryId: string;
  name: string;
  phone?: string;
  customRateOverride?: number | null;
  isActive: boolean;
}) {
  const ctx = await getAuthContext();
  const [existing, targetCategory] = await Promise.all([
    prisma.worker.findFirst({
      where: { id: input.id, farmId: ctx.farm.id },
      include: { category: true },
    }),
    prisma.workerCategory.findFirst({
      where: { id: input.categoryId, farmId: ctx.farm.id },
    }),
  ]);
  if (!existing) throw new Error("Worker not found.");
  if (!targetCategory) throw new Error("Invalid worker category.");

  if (
    ctx.role !== "owner" &&
    (isManagerialCategory(existing.category) ||
      isManagerialCategory(targetCategory))
  ) {
    throw new Error("Unauthorized");
  }

  await prisma.worker.update({
    where: { id: existing.id },
    data: {
      categoryId: targetCategory.id,
      name: input.name.trim(),
      phone: input.phone?.trim() || null,
      customRateOverride:
        input.customRateOverride && input.customRateOverride > 0
          ? Number(input.customRateOverride)
          : null,
      isActive: input.isActive,
    },
  });
  revalidateFarmData(ctx.farm.id);
}

export async function deleteWorker(id: string) {
  const ctx = await requireOwnerContext();
  await prisma.worker.deleteMany({ where: { id, farmId: ctx.farm.id } });
  revalidateFarmData(ctx.farm.id);
}

export async function createTask(input: {
  plotId?: string | null;
  title: string;
  scheduledDate: string;
  status?: TaskStatus;
  notes?: string;
}) {
  const ctx = await getAuthContext();
  if (input.plotId) {
    const plot = await prisma.plot.findFirst({
      where: { id: input.plotId, farmId: ctx.farm.id },
    });
    if (!plot) throw new Error("Plot not found.");
  }

  await prisma.task.create({
    data: {
      farmId: ctx.farm.id,
      plotId: input.plotId || null,
      title: input.title.trim(),
      scheduledDate: input.scheduledDate,
      status: input.status ?? "planned",
      notes: input.notes?.trim() || null,
      createdById: ctx.user.id,
    },
  });
  revalidateFarmData(ctx.farm.id);
}

export async function updateTaskStatus(input: {
  id: string;
  status: TaskStatus;
}) {
  const ctx = await getAuthContext();
  await prisma.task.updateMany({
    where: { id: input.id, farmId: ctx.farm.id },
    data: { status: input.status },
  });
  revalidateFarmData(ctx.farm.id);
}

export async function deleteTask(id: string) {
  const ctx = await requireOwnerContext();
  await prisma.task.deleteMany({ where: { id, farmId: ctx.farm.id } });
  revalidateFarmData(ctx.farm.id);
}
