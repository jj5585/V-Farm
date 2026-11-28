"use server";

import { getAuthContext, requireOwnerContext } from "@/lib/auth";
import { revalidateFarmData } from "@/lib/cache";
import { prisma } from "@/lib/prisma";
import { formatINR } from "@/lib/format";

function isManagerialCategory(cat: { isOwnerOnly: boolean; name: string }): boolean {
  return cat.isOwnerOnly || cat.name.toLowerCase().includes("manager");
}

export async function logAttendance(input: {
  workerId: string;
  categoryId?: string;
  plotId?: string | null;
  taskId?: string | null;
  logDate: string;
  attendanceValue: number;
  pieceUnits?: number;
  overtimeHours?: number;
  overtimeAmount?: number;
  notes?: string;
}) {
  const ctx = await getAuthContext();

  const worker = await prisma.worker.findFirst({
    where: { id: input.workerId, farmId: ctx.farm.id },
    include: { category: true },
  });
  if (!worker) throw new Error("Worker not found on this estate.");

  const activeCategoryId = input.categoryId || worker.categoryId;
  const category =
    activeCategoryId === worker.categoryId
      ? worker.category
      : await prisma.workerCategory.findFirst({
          where: { id: activeCategoryId, farmId: ctx.farm.id },
        });
  if (!category) throw new Error("Worker category not found.");

  if (
    ctx.role !== "owner" &&
    (isManagerialCategory(worker.category) || isManagerialCategory(category))
  ) {
    throw new Error("Unauthorized");
  }

  if (input.plotId) {
    const plot = await prisma.plot.findFirst({
      where: { id: input.plotId, farmId: ctx.farm.id },
    });
    if (!plot) throw new Error("Plot not found.");
  }

  const appliedRate =
    activeCategoryId === worker.categoryId && worker.customRateOverride != null
      ? worker.customRateOverride
      : category.defaultRate;

  const pieceUnits = Number(input.pieceUnits) || 0;
  const attendanceValue = Number(input.attendanceValue) || 0;
  const overtimeHours = Number(input.overtimeHours) || 0;
  const overtimeAmount = Number(input.overtimeAmount) || 0;

  const baseWage =
    category.payType === "piece_rate"
      ? pieceUnits * appliedRate
      : attendanceValue * appliedRate;

  const calculatedWage = Math.round((baseWage + overtimeAmount) * 100) / 100;

  await prisma.attendanceLog.create({
    data: {
      farmId: ctx.farm.id,
      workerId: worker.id,
      categoryId: category.id,
      plotId: input.plotId || null,
      taskId: input.taskId || null,
      logDate: input.logDate,
      attendanceValue,
      pieceUnits,
      overtimeHours,
      overtimeAmount,
      appliedRate,
      calculatedWage,
      payrollStatus: "unpaid",
      notes: input.notes?.trim() || null,
      loggedById: ctx.user.id,
    },
  });

  revalidateFarmData(ctx.farm.id);
}

export async function deleteAttendanceLog(id: string) {
  const ctx = await getAuthContext();
  const log = await prisma.attendanceLog.findFirst({
    where: { id, farmId: ctx.farm.id },
    include: { category: true, worker: { include: { category: true } } },
  });
  if (!log) return;

  if (
    ctx.role !== "owner" &&
    (isManagerialCategory(log.category) || isManagerialCategory(log.worker.category))
  ) {
    throw new Error("Unauthorized");
  }

  if (log.payrollStatus === "paid") {
    throw new Error(
      "Cannot delete an attendance log that has already been settled in payroll."
    );
  }
  await prisma.attendanceLog.delete({ where: { id: log.id } });
  revalidateFarmData(ctx.farm.id);
}

export async function createWorkerAdvance(input: {
  workerId: string;
  amount: number;
  givenDate: string;
  notes?: string;
}) {
  const ctx = await getAuthContext();
  const amount = Number(input.amount) || 0;
  if (amount <= 0) {
    throw new Error("Advance amount must be greater than zero.");
  }

  const worker = await prisma.worker.findFirst({
    where: { id: input.workerId, farmId: ctx.farm.id },
    include: { category: true },
  });
  if (!worker) throw new Error("Worker not found on this estate.");

  if (ctx.role !== "owner" && isManagerialCategory(worker.category)) {
    throw new Error("Unauthorized");
  }

  await Promise.all([
    prisma.workerAdvance.create({
      data: {
        farmId: ctx.farm.id,
        workerId: worker.id,
        amount,
        givenDate: input.givenDate,
        isSettled: false,
        notes: input.notes?.trim() || null,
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
              actionType: "advance_logged",
              summary: `Logged ${formatINR(amount)} cash advance for ${worker.name}`,
            },
          }),
        ]
      : []),
  ]);

  revalidateFarmData(ctx.farm.id);
}

export async function deleteWorkerAdvance(id: string) {
  const ctx = await getAuthContext();
  const adv = await prisma.workerAdvance.findFirst({
    where: { id, farmId: ctx.farm.id },
    include: { worker: { include: { category: true } } },
  });
  if (!adv) return;

  if (ctx.role !== "owner" && isManagerialCategory(adv.worker.category)) {
    throw new Error("Unauthorized");
  }

  if (adv.isSettled) {
    throw new Error("Cannot delete a settled advance.");
  }
  await prisma.workerAdvance.delete({ where: { id: adv.id } });
  revalidateFarmData(ctx.farm.id);
}

export async function settleWorkerPayroll(input: {
  workerId: string;
  notes?: string;
}) {
  const ctx = await requireOwnerContext();
  const now = new Date();

  await prisma.$transaction(
    async (tx) => {
      const worker = await tx.worker.findFirst({
        where: { id: input.workerId, farmId: ctx.farm.id },
      });
      if (!worker) throw new Error("Worker not found on this estate.");

      const unpaidLogs = await tx.attendanceLog.findMany({
        where: {
          farmId: ctx.farm.id,
          workerId: worker.id,
          payrollStatus: "unpaid",
        },
        orderBy: { logDate: "asc" },
      });

      const openAdvances = await tx.workerAdvance.findMany({
        where: {
          farmId: ctx.farm.id,
          workerId: worker.id,
          isSettled: false,
        },
        orderBy: { givenDate: "asc" },
      });

      if (unpaidLogs.length === 0 && openAdvances.length === 0) {
        throw new Error(
          "No unpaid attendance or open advances to settle for this worker."
        );
      }

      const grossWages = unpaidLogs.reduce((acc, l) => acc + l.calculatedWage, 0);
      const advancesDeducted = openAdvances.reduce((acc, a) => acc + a.amount, 0);
      const netPaid = grossWages - advancesDeducted;

      const allDates = [
        ...unpaidLogs.map((l) => l.logDate),
        ...openAdvances.map((a) => a.givenDate),
      ].sort();

      const periodStart = allDates[0] ?? now.toISOString().slice(0, 10);
      const periodEnd = allDates[allDates.length - 1] ?? periodStart;

      if (unpaidLogs.length > 0) {
        await tx.attendanceLog.updateMany({
          where: { id: { in: unpaidLogs.map((l) => l.id) } },
          data: { payrollStatus: "paid", paidAt: now },
        });
      }

      if (openAdvances.length > 0) {
        await tx.workerAdvance.updateMany({
          where: { id: { in: openAdvances.map((a) => a.id) } },
          data: { isSettled: true, settledAt: now },
        });
      }

      await tx.payrollPayout.create({
        data: {
          farmId: ctx.farm.id,
          workerId: worker.id,
          periodStart,
          periodEnd,
          grossWages,
          advancesDeducted,
          netPaid,
          paidAt: now,
          approvedById: ctx.user.id,
          notes: input.notes?.trim() || "Weekly payroll settlement",
        },
      });

      await tx.auditEvent.create({
        data: {
          farmId: ctx.farm.id,
          actorId: ctx.user.id,
          actorRole: "owner",
          actionType: "payroll_paid",
          summary: `Settled payroll for ${worker.name}: Gross ${formatINR(grossWages)} − Advances ${formatINR(advancesDeducted)} = Net ${formatINR(netPaid)}`,
        },
      });
    },
    { maxWait: 10000, timeout: 20000 }
  );

  revalidateFarmData(ctx.farm.id);
}

export async function settleAllPendingPayroll() {
  const ctx = await requireOwnerContext();
  const unpaidWorkerIds = await prisma.attendanceLog.findMany({
    where: { farmId: ctx.farm.id, payrollStatus: "unpaid" },
    select: { workerId: true },
    distinct: ["workerId"],
  });

  for (const row of unpaidWorkerIds) {
    await settleWorkerPayroll({
      workerId: row.workerId,
      notes: "Batch weekly payroll settlement",
    });
  }

  revalidateFarmData(ctx.farm.id);
}
