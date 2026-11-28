"use server";

import { getAuthContext, requireOwnerContext } from "@/lib/auth";
import { revalidateFarmData } from "@/lib/cache";
import { prisma } from "@/lib/prisma";
import { formatINR } from "@/lib/format";
import type { ExpenseCategory, PaymentMode } from "@/lib/types";

export async function createFarmExpense(input: {
  plotId?: string | null;
  expenseDate: string;
  category: ExpenseCategory;
  description: string;
  quantity: number;
  unitRate: number;
  paymentMode: PaymentMode;
  receiptNote?: string;
}) {
  const ctx = await getAuthContext();
  const qty = Number(input.quantity) || 1;
  const rate = Number(input.unitRate) || 0;
  const totalAmount = Math.round(qty * rate * 100) / 100;

  if (totalAmount <= 0) {
    throw new Error("Expense total must be greater than zero.");
  }

  if (input.plotId) {
    const plot = await prisma.plot.findFirst({
      where: { id: input.plotId, farmId: ctx.farm.id },
    });
    if (!plot) throw new Error("Plot not found.");
  }

  await Promise.all([
    prisma.farmExpense.create({
      data: {
        farmId: ctx.farm.id,
        plotId: input.plotId || null,
        expenseDate: input.expenseDate,
        category: input.category,
        description: input.description.trim(),
        quantity: qty,
        unitRate: rate,
        totalAmount,
        paymentMode: input.paymentMode,
        receiptNote: input.receiptNote?.trim() || null,
        loggedById: ctx.user.id,
      },
    }),
    ...(ctx.role === "manager"
      ? [
          prisma.auditEvent.create({
            data: {
              farmId: ctx.farm.id,
              actorId: ctx.user.id,
              actorRole: ctx.role,
              actionType: "expense_logged",
              summary: `Logged ${formatINR(totalAmount)} expense (${input.description.trim()}) via ${input.paymentMode.toUpperCase()}`,
            },
          }),
        ]
      : []),
  ]);

  revalidateFarmData(ctx.farm.id);
}

export async function deleteFarmExpense(id: string) {
  const ctx = await getAuthContext();
  const ex = await prisma.farmExpense.findFirst({
    where: { id, farmId: ctx.farm.id },
  });
  if (!ex) return;
  if (ctx.role !== "owner" && ex.loggedById !== ctx.user.id) {
    throw new Error("Managers can only remove expenses they logged.");
  }
  await prisma.farmExpense.delete({ where: { id: ex.id } });
  revalidateFarmData(ctx.farm.id);
}

export async function createHarvestSale(input: {
  plotId: string;
  saleDate: string;
  cropType: string;
  quantitySold: number;
  unit: string;
  saleRatePerUnit: number;
  buyerName?: string;
}) {
  const ctx = await getAuthContext();
  const qty = Number(input.quantitySold) || 0;
  const rate = Number(input.saleRatePerUnit) || 0;
  const totalRevenue = Math.round(qty * rate * 100) / 100;

  if (totalRevenue <= 0) {
    throw new Error("Harvest revenue must be greater than zero.");
  }

  const plot = await prisma.plot.findFirst({
    where: { id: input.plotId, farmId: ctx.farm.id },
  });
  if (!plot) throw new Error("Plot not found.");

  const isVerifiedByOwner = ctx.role === "owner";

  await Promise.all([
    prisma.harvestSale.create({
      data: {
        farmId: ctx.farm.id,
        plotId: plot.id,
        saleDate: input.saleDate,
        cropType: input.cropType.trim(),
        quantitySold: qty,
        unit: input.unit.trim() || "kg",
        saleRatePerUnit: rate,
        totalRevenue,
        buyerName: input.buyerName?.trim() || null,
        isVerifiedByOwner,
        loggedById: ctx.user.id,
      },
    }),
    ...(ctx.role === "manager"
      ? [
          prisma.auditEvent.create({
            data: {
              farmId: ctx.farm.id,
              actorId: ctx.user.id,
              actorRole: ctx.role,
              actionType: "harvest_logged",
              summary: `Logged ${input.cropType.trim()} sale (${formatINR(totalRevenue)}) — awaiting Owner verification`,
            },
          }),
        ]
      : []),
  ]);

  revalidateFarmData(ctx.farm.id);
}

export async function toggleHarvestVerification(input: {
  id: string;
  verified: boolean;
}) {
  const ctx = await requireOwnerContext();
  const existing = await prisma.harvestSale.findFirst({
    where: { id: input.id, farmId: ctx.farm.id },
  });
  if (!existing) throw new Error("Harvest sale not found.");

  await Promise.all([
    prisma.harvestSale.update({
      where: { id: existing.id },
      data: { isVerifiedByOwner: input.verified },
    }),
    ...(input.verified
      ? [
          prisma.auditEvent.create({
            data: {
              farmId: ctx.farm.id,
              actorId: ctx.user.id,
              actorRole: "owner",
              actionType: "harvest_verified",
              summary: `Owner verified ${existing.cropType} sale (${formatINR(existing.totalRevenue)})`,
            },
          }),
        ]
      : []),
  ]);

  revalidateFarmData(ctx.farm.id);
}

export async function deleteHarvestSale(id: string) {
  const ctx = await requireOwnerContext();
  await prisma.harvestSale.deleteMany({ where: { id, farmId: ctx.farm.id } });
  revalidateFarmData(ctx.farm.id);
}
