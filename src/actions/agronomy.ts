"use server";

import { getAuthContext, requireOwnerContext } from "@/lib/auth";
import { revalidateFarmData } from "@/lib/cache";
import { prisma } from "@/lib/prisma";
import { formatINR } from "@/lib/format";
import type { InputCategory, RainIntensity } from "@/lib/types";

export async function upsertRainLog(input: {
  logDate: string;
  intensity: RainIntensity;
  rainfallMm?: number | null;
  notes?: string;
}) {
  const ctx = await getAuthContext();
  await prisma.rainLog.upsert({
    where: {
      farmId_logDate: {
        farmId: ctx.farm.id,
        logDate: input.logDate,
      },
    },
    update: {
      intensity: input.intensity,
      rainfallMm:
        input.rainfallMm !== undefined &&
        input.rainfallMm !== null &&
        !Number.isNaN(input.rainfallMm)
          ? Number(input.rainfallMm)
          : null,
      notes: input.notes?.trim() || null,
      loggedById: ctx.user.id,
    },
    create: {
      farmId: ctx.farm.id,
      logDate: input.logDate,
      intensity: input.intensity,
      rainfallMm:
        input.rainfallMm !== undefined &&
        input.rainfallMm !== null &&
        !Number.isNaN(input.rainfallMm)
          ? Number(input.rainfallMm)
          : null,
      notes: input.notes?.trim() || null,
      loggedById: ctx.user.id,
    },
  });

  revalidateFarmData(ctx.farm.id);
}

export async function createInputItem(input: {
  name: string;
  category: InputCategory;
  unit: string;
  currentUnitRate: number;
  currentStock: number;
  lowStockThreshold: number;
}) {
  const ctx = await getAuthContext();
  const rate = Number(input.currentUnitRate) || 0;
  await Promise.all([
    prisma.inputItem.create({
      data: {
        farmId: ctx.farm.id,
        name: input.name.trim(),
        category: input.category,
        unit: input.unit.trim() || "kg",
        currentUnitRate: rate,
        currentStock: Number(input.currentStock) || 0,
        lowStockThreshold: Number(input.lowStockThreshold) || 10,
        updatedById: ctx.user.id,
        updatedByRole: ctx.role,
      },
    }),
    ...(ctx.role === "manager"
      ? [
          prisma.auditEvent.create({
            data: {
              farmId: ctx.farm.id,
              actorId: ctx.user.id,
              actorRole: ctx.role,
              actionType: "input_created",
              summary: `Manager added catalog input '${input.name.trim()}' at ${formatINR(rate)}/${input.unit}`,
            },
          }),
        ]
      : []),
  ]);

  revalidateFarmData(ctx.farm.id);
}

export async function updateInputItem(input: {
  id: string;
  currentUnitRate: number;
  addStock?: number;
  lowStockThreshold?: number;
}) {
  const ctx = await getAuthContext();
  const existing = await prisma.inputItem.findFirst({
    where: { id: input.id, farmId: ctx.farm.id },
  });
  if (!existing) throw new Error("Input item not found.");

  const newRate = Number(input.currentUnitRate) || 0;
  const stockDelta = Number(input.addStock) || 0;

  await Promise.all([
    prisma.inputItem.update({
      where: { id: existing.id },
      data: {
        currentUnitRate: newRate,
        currentStock: existing.currentStock + stockDelta,
        lowStockThreshold:
          input.lowStockThreshold !== undefined
            ? Number(input.lowStockThreshold)
            : existing.lowStockThreshold,
        updatedById: ctx.user.id,
        updatedByRole: ctx.role,
      },
    }),
    ...(ctx.role === "manager" && newRate !== existing.currentUnitRate
      ? [
          prisma.auditEvent.create({
            data: {
              farmId: ctx.farm.id,
              actorId: ctx.user.id,
              actorRole: ctx.role,
              actionType: "rate_updated",
              summary: `Manager updated '${existing.name}' unit rate from ${formatINR(existing.currentUnitRate)} to ${formatINR(newRate)}/${existing.unit}`,
            },
          }),
        ]
      : []),
  ]);

  revalidateFarmData(ctx.farm.id);
}

export async function deleteInputItem(id: string) {
  const ctx = await requireOwnerContext();
  await prisma.inputItem.deleteMany({ where: { id, farmId: ctx.farm.id } });
  revalidateFarmData(ctx.farm.id);
}

export async function createFertilizerPreset(input: {
  name: string;
  description?: string;
  items: Array<{ inputItemId: string; defaultQuantity: number }>;
}) {
  const ctx = await getAuthContext();
  const validItems = input.items.filter(
    (item) => item.inputItemId && Number(item.defaultQuantity) > 0
  );
  if (validItems.length === 0) {
    throw new Error(
      "A fertilizer preset needs at least one input item with quantity > 0."
    );
  }

  await prisma.fertilizerPreset.create({
    data: {
      farmId: ctx.farm.id,
      name: input.name.trim(),
      description: input.description?.trim() || null,
      createdById: ctx.user.id,
      items: {
        create: validItems.map((i) => ({
          inputItemId: i.inputItemId,
          defaultQuantity: Number(i.defaultQuantity),
        })),
      },
    },
  });

  revalidateFarmData(ctx.farm.id);
}

export async function deleteFertilizerPreset(id: string) {
  const ctx = await getAuthContext();
  await prisma.fertilizerPreset.deleteMany({
    where: { id, farmId: ctx.farm.id },
  });
  revalidateFarmData(ctx.farm.id);
}

export async function createFertilizerLog(input: {
  plotId: string;
  presetId?: string | null;
  appliedDate: string;
  nextReminderDate?: string | null;
  receiptNote?: string;
  notes?: string;
  items: Array<{
    inputItemId: string;
    quantity: number;
    unitRateSnapshot: number;
  }>;
}) {
  const ctx = await getAuthContext();
  const validLines = input.items.filter(
    (item) => item.inputItemId && Number(item.quantity) > 0
  );
  if (validLines.length === 0) {
    throw new Error(
      "Add at least one fertilizer or input item to log an application."
    );
  }

  const plot = await prisma.plot.findFirst({
    where: { id: input.plotId, farmId: ctx.farm.id },
  });
  if (!plot) throw new Error("Plot not found.");

  await prisma.$transaction(async (tx) => {
    const resolvedLines: Array<{
      inputItemId: string;
      itemNameSnapshot: string;
      unitSnapshot: string;
      quantity: number;
      unitRateSnapshot: number;
      lineTotal: number;
    }> = [];

    for (const line of validLines) {
      const catalogItem = await tx.inputItem.findFirst({
        where: { id: line.inputItemId, farmId: ctx.farm.id },
      });
      if (!catalogItem) throw new Error("Catalog input item not found.");

      const qty = Number(line.quantity);
      const rate = Number(line.unitRateSnapshot) || catalogItem.currentUnitRate;
      const lineTotal = Math.round(qty * rate * 100) / 100;

      resolvedLines.push({
        inputItemId: catalogItem.id,
        itemNameSnapshot: catalogItem.name,
        unitSnapshot: catalogItem.unit,
        quantity: qty,
        unitRateSnapshot: rate,
        lineTotal,
      });

      await tx.inputItem.update({
        where: { id: catalogItem.id },
        data: {
          currentStock: Math.max(
            0,
            Math.round((catalogItem.currentStock - qty) * 100) / 100
          ),
        },
      });
    }

    const totalCost = resolvedLines.reduce((sum, l) => sum + l.lineTotal, 0);

    await tx.fertilizerLog.create({
      data: {
        farmId: ctx.farm.id,
        plotId: plot.id,
        presetId: input.presetId || null,
        appliedDate: input.appliedDate,
        totalCost,
        nextReminderDate: input.nextReminderDate || null,
        receiptNote: input.receiptNote?.trim() || null,
        notes: input.notes?.trim() || null,
        loggedById: ctx.user.id,
        items: {
          create: resolvedLines,
        },
      },
    });
  }, { maxWait: 10000, timeout: 20000 });

  revalidateFarmData(ctx.farm.id);
}

export async function deleteFertilizerLog(id: string) {
  const ctx = await getAuthContext();
  await prisma.$transaction(async (tx) => {
    const log = await tx.fertilizerLog.findFirst({
      where: { id, farmId: ctx.farm.id },
      include: { items: true },
    });
    if (!log) return;

    for (const item of log.items) {
      if (item.inputItemId) {
        const existing = await tx.inputItem.findFirst({
          where: { id: item.inputItemId, farmId: ctx.farm.id },
        });
        if (existing) {
          await tx.inputItem.update({
            where: { id: existing.id },
            data: {
              currentStock:
                Math.round((existing.currentStock + item.quantity) * 100) / 100,
            },
          });
        }
      }
    }

    await tx.fertilizerLog.delete({ where: { id: log.id } });
  }, { maxWait: 10000, timeout: 20000 });

  revalidateFarmData(ctx.farm.id);
}
