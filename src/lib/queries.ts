import { prisma } from "./prisma";
import type {
  FarmBootstrapData,
  Role,
  PayType,
  TaskStatus,
  PayrollStatus,
  RainIntensity,
  InputCategory,
  ExpenseCategory,
  PaymentMode,
} from "./types";

function isManagerialCategory(cat: { isOwnerOnly: boolean; name: string }): boolean {
  return cat.isOwnerOnly || cat.name.toLowerCase().includes("manager");
}

export async function getFarmBootstrapData(
  farmId: string,
  viewerRole: Role
): Promise<FarmBootstrapData | null> {
  const t0 = Date.now();
  const isOwner = viewerRole === "owner";

  const [farm, members, invites] = await Promise.all([
    prisma.farm.findUnique({
      where: { id: farmId },
      include: {
        plots: {
          orderBy: { name: "asc" },
        },
        workerCategories: {
          orderBy: { createdAt: "asc" },
        },
        workers: {
          include: { category: true },
          orderBy: { name: "asc" },
        },
        tasks: {
          include: { plot: true },
          orderBy: [{ scheduledDate: "desc" }, { createdAt: "desc" }],
        },
        attendanceLogs: {
          include: { worker: true, category: true, plot: true, loggedBy: true },
          orderBy: [{ logDate: "desc" }, { createdAt: "desc" }],
        },
        advances: {
          include: { worker: true, loggedBy: true },
          orderBy: [{ givenDate: "desc" }, { createdAt: "desc" }],
        },
        payouts: {
          include: { worker: true, approvedBy: true },
          orderBy: { paidAt: "desc" },
        },
        rainLogs: {
          orderBy: { logDate: "desc" },
        },
        inputItems: {
          orderBy: { name: "asc" },
        },
        presets: {
          include: { items: { include: { inputItem: true } } },
          orderBy: { createdAt: "asc" },
        },
        fertilizerLogs: {
          include: {
            plot: true,
            preset: { select: { id: true, name: true } },
            loggedBy: true,
            items: true,
          },
          orderBy: [{ appliedDate: "desc" }, { createdAt: "desc" }],
        },
        expenses: {
          include: { plot: true, loggedBy: true },
          orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
        },
        harvestSales: {
          include: { plot: true, loggedBy: true },
          orderBy: [{ saleDate: "desc" }, { createdAt: "desc" }],
        },
        auditEvents: {
          include: { actor: true },
          orderBy: { createdAt: "desc" },
          take: 30,
        },
      },
    }),
    isOwner
      ? prisma.farmMember.findMany({
          where: { farmId },
          include: { user: true },
          orderBy: { joinedAt: "asc" },
        })
      : Promise.resolve([]),
    isOwner
      ? prisma.farmInvite.findMany({
          where: { farmId },
          include: { invitedBy: true },
          orderBy: { createdAt: "desc" },
        })
      : Promise.resolve([]),
  ]);

  console.log(`[perf] getFarmBootstrapData (${viewerRole}): ${Date.now() - t0}ms`);

  if (!farm) return null;

  // Strict server-side filtering for MANAGER users:
  // Exclude Owner-only / managerial categories, their workers, and all tied labor/payroll rows.
  const restrictedCategoryIds = new Set<string>(
    isOwner
      ? []
      : farm.workerCategories
          .filter((c) => isManagerialCategory(c))
          .map((c) => c.id)
  );

  const visibleCategories = isOwner
    ? farm.workerCategories
    : farm.workerCategories.filter((c) => !restrictedCategoryIds.has(c.id));

  const restrictedWorkerIds = new Set<string>(
    isOwner
      ? []
      : farm.workers
          .filter((w) => restrictedCategoryIds.has(w.categoryId))
          .map((w) => w.id)
  );

  const visibleWorkers = isOwner
    ? farm.workers
    : farm.workers.filter((w) => !restrictedWorkerIds.has(w.id));

  const visibleAttendance = isOwner
    ? farm.attendanceLogs
    : farm.attendanceLogs.filter(
        (a) =>
          !restrictedWorkerIds.has(a.workerId) &&
          !restrictedCategoryIds.has(a.categoryId)
      );

  const visibleAdvances = isOwner
    ? farm.advances
    : farm.advances.filter((adv) => !restrictedWorkerIds.has(adv.workerId));

  const visiblePayouts = isOwner
    ? farm.payouts
    : farm.payouts.filter((p) => !restrictedWorkerIds.has(p.workerId));

  const mapUser = (u: {
    id: string;
    authId: string;
    email: string;
    name: string;
    avatarUrl: string | null;
    phone: string | null;
    role: string;
  }) => ({
    id: u.id,
    authId: u.authId,
    email: u.email,
    name: u.name,
    avatarUrl: u.avatarUrl,
    phone: u.phone,
    role: (u.role === "manager" ? "manager" : "owner") as Role,
  });

  return {
    farm: {
      id: farm.id,
      ownerId: farm.ownerId,
      name: farm.name,
      location: farm.location,
      totalAreaAcres: farm.totalAreaAcres,
      primaryCrops: farm.primaryCrops,
      currency: farm.currency,
      paydayOfWeek: farm.paydayOfWeek,
    },
    users: isOwner
      ? members.map((m) => ({
          ...mapUser(m.user),
          role: (m.role === "OWNER" ? "owner" : "manager") as Role,
        }))
      : [],
    members: isOwner
      ? members.map((m) => ({
          id: m.id,
          farmId: m.farmId,
          userId: m.userId,
          role: (m.role === "OWNER" ? "OWNER" : "MANAGER") as "OWNER" | "MANAGER",
          joinedAt: m.joinedAt.toISOString(),
          user: mapUser(m.user),
        }))
      : [],
    invites: isOwner
      ? invites.map((inv) => ({
          id: inv.id,
          farmId: inv.farmId,
          email: inv.email,
          token: inv.token,
          role: (inv.role === "OWNER" ? "OWNER" : "MANAGER") as "OWNER" | "MANAGER",
          status: inv.status as "PENDING" | "ACCEPTED" | "REVOKED",
          invitedById: inv.invitedById,
          expiresAt: inv.expiresAt.toISOString(),
          createdAt: inv.createdAt.toISOString(),
          invitedBy: inv.invitedBy ? mapUser(inv.invitedBy) : undefined,
        }))
      : [],
    plots: farm.plots.map((p) => ({
      id: p.id,
      farmId: p.farmId,
      name: p.name,
      cropType: p.cropType,
      areaAcres: p.areaAcres,
      notes: p.notes,
    })),
    workerCategories: visibleCategories.map((c) => ({
      id: c.id,
      farmId: c.farmId,
      name: c.name,
      payType: c.payType as PayType,
      defaultRate: c.defaultRate,
      unitLabel: c.unitLabel,
      isOwnerOnly: c.isOwnerOnly,
      createdById: c.createdById,
      createdByRole: c.createdByRole as Role,
      createdAt: c.createdAt.toISOString(),
    })),
    workers: visibleWorkers.map((w) => ({
      id: w.id,
      farmId: w.farmId,
      categoryId: w.categoryId,
      name: w.name,
      phone: w.phone,
      customRateOverride: w.customRateOverride,
      isActive: w.isActive,
      category: w.category
        ? {
            id: w.category.id,
            farmId: w.category.farmId,
            name: w.category.name,
            payType: w.category.payType as PayType,
            defaultRate: w.category.defaultRate,
            unitLabel: w.category.unitLabel,
            isOwnerOnly: w.category.isOwnerOnly,
            createdById: w.category.createdById,
            createdByRole: w.category.createdByRole as Role,
            createdAt: w.category.createdAt.toISOString(),
          }
        : undefined,
    })),
    tasks: farm.tasks.map((t) => ({
      id: t.id,
      farmId: t.farmId,
      plotId: t.plotId,
      title: t.title,
      scheduledDate: t.scheduledDate,
      status: t.status as TaskStatus,
      notes: t.notes,
      plot: t.plot
        ? {
            id: t.plot.id,
            farmId: t.plot.farmId,
            name: t.plot.name,
            cropType: t.plot.cropType,
            areaAcres: t.plot.areaAcres,
            notes: t.plot.notes,
          }
        : null,
    })),
    attendanceLogs: visibleAttendance.map((a) => ({
      id: a.id,
      farmId: a.farmId,
      workerId: a.workerId,
      categoryId: a.categoryId,
      plotId: a.plotId,
      taskId: a.taskId,
      logDate: a.logDate,
      attendanceValue: a.attendanceValue,
      pieceUnits: a.pieceUnits,
      overtimeHours: a.overtimeHours,
      overtimeAmount: a.overtimeAmount,
      appliedRate: a.appliedRate,
      calculatedWage: a.calculatedWage,
      payrollStatus: a.payrollStatus as PayrollStatus,
      paidAt: a.paidAt ? a.paidAt.toISOString() : null,
      notes: a.notes,
      loggedById: a.loggedById,
      worker: a.worker
        ? {
            id: a.worker.id,
            farmId: a.worker.farmId,
            categoryId: a.worker.categoryId,
            name: a.worker.name,
            phone: a.worker.phone,
            customRateOverride: a.worker.customRateOverride,
            isActive: a.worker.isActive,
          }
        : undefined,
      category: a.category
        ? {
            id: a.category.id,
            farmId: a.category.farmId,
            name: a.category.name,
            payType: a.category.payType as PayType,
            defaultRate: a.category.defaultRate,
            unitLabel: a.category.unitLabel,
            isOwnerOnly: a.category.isOwnerOnly,
            createdById: a.category.createdById,
            createdByRole: a.category.createdByRole as Role,
            createdAt: a.category.createdAt.toISOString(),
          }
        : undefined,
      plot: a.plot
        ? {
            id: a.plot.id,
            farmId: a.plot.farmId,
            name: a.plot.name,
            cropType: a.plot.cropType,
            areaAcres: a.plot.areaAcres,
            notes: a.plot.notes,
          }
        : null,
      loggedBy: a.loggedBy ? mapUser(a.loggedBy) : undefined,
    })),
    advances: visibleAdvances.map((adv) => ({
      id: adv.id,
      farmId: adv.farmId,
      workerId: adv.workerId,
      amount: adv.amount,
      givenDate: adv.givenDate,
      isSettled: adv.isSettled,
      settledAt: adv.settledAt ? adv.settledAt.toISOString() : null,
      notes: adv.notes,
      loggedById: adv.loggedById,
      worker: adv.worker
        ? {
            id: adv.worker.id,
            farmId: adv.worker.farmId,
            categoryId: adv.worker.categoryId,
            name: adv.worker.name,
            phone: adv.worker.phone,
            customRateOverride: adv.worker.customRateOverride,
            isActive: adv.worker.isActive,
          }
        : undefined,
      loggedBy: adv.loggedBy ? mapUser(adv.loggedBy) : undefined,
    })),
    payouts: visiblePayouts.map((p) => ({
      id: p.id,
      farmId: p.farmId,
      workerId: p.workerId,
      periodStart: p.periodStart,
      periodEnd: p.periodEnd,
      grossWages: p.grossWages,
      advancesDeducted: p.advancesDeducted,
      netPaid: p.netPaid,
      paidAt: p.paidAt.toISOString(),
      approvedById: p.approvedById,
      notes: p.notes,
      worker: p.worker
        ? {
            id: p.worker.id,
            farmId: p.worker.farmId,
            categoryId: p.worker.categoryId,
            name: p.worker.name,
            phone: p.worker.phone,
            customRateOverride: p.worker.customRateOverride,
            isActive: p.worker.isActive,
          }
        : undefined,
      approvedBy: p.approvedBy ? mapUser(p.approvedBy) : undefined,
    })),
    rainLogs: farm.rainLogs.map((r) => ({
      id: r.id,
      farmId: r.farmId,
      logDate: r.logDate,
      intensity: r.intensity as RainIntensity,
      rainfallMm: r.rainfallMm,
      notes: r.notes,
      loggedById: r.loggedById,
    })),
    inputItems: farm.inputItems.map((i) => ({
      id: i.id,
      farmId: i.farmId,
      name: i.name,
      category: i.category as InputCategory,
      unit: i.unit,
      currentUnitRate: i.currentUnitRate,
      currentStock: i.currentStock,
      lowStockThreshold: i.lowStockThreshold,
      updatedById: i.updatedById,
      updatedByRole: i.updatedByRole as Role,
      updatedAt: i.updatedAt.toISOString(),
    })),
    presets: farm.presets.map((pr) => ({
      id: pr.id,
      farmId: pr.farmId,
      name: pr.name,
      description: pr.description,
      createdById: pr.createdById,
      items: pr.items.map((pi) => ({
        id: pi.id,
        presetId: pi.presetId,
        inputItemId: pi.inputItemId,
        defaultQuantity: pi.defaultQuantity,
        inputItem: pi.inputItem
          ? {
              id: pi.inputItem.id,
              farmId: pi.inputItem.farmId,
              name: pi.inputItem.name,
              category: pi.inputItem.category as InputCategory,
              unit: pi.inputItem.unit,
              currentUnitRate: pi.inputItem.currentUnitRate,
              currentStock: pi.inputItem.currentStock,
              lowStockThreshold: pi.inputItem.lowStockThreshold,
              updatedById: pi.inputItem.updatedById,
              updatedByRole: pi.inputItem.updatedByRole as Role,
              updatedAt: pi.inputItem.updatedAt.toISOString(),
            }
          : undefined,
      })),
    })),
    fertilizerLogs: farm.fertilizerLogs.map((fl) => ({
      id: fl.id,
      farmId: fl.farmId,
      plotId: fl.plotId,
      presetId: fl.presetId,
      appliedDate: fl.appliedDate,
      totalCost: fl.totalCost,
      nextReminderDate: fl.nextReminderDate,
      receiptNote: fl.receiptNote,
      notes: fl.notes,
      loggedById: fl.loggedById,
      plot: fl.plot
        ? {
            id: fl.plot.id,
            farmId: fl.plot.farmId,
            name: fl.plot.name,
            cropType: fl.plot.cropType,
            areaAcres: fl.plot.areaAcres,
            notes: fl.plot.notes,
          }
        : undefined,
      preset: fl.preset,
      loggedBy: fl.loggedBy ? mapUser(fl.loggedBy) : undefined,
      items: fl.items.map((li) => ({
        id: li.id,
        fertilizerLogId: li.fertilizerLogId,
        inputItemId: li.inputItemId,
        itemNameSnapshot: li.itemNameSnapshot,
        unitSnapshot: li.unitSnapshot,
        quantity: li.quantity,
        unitRateSnapshot: li.unitRateSnapshot,
        lineTotal: li.lineTotal,
      })),
    })),
    expenses: farm.expenses.map((ex) => ({
      id: ex.id,
      farmId: ex.farmId,
      plotId: ex.plotId,
      expenseDate: ex.expenseDate,
      category: ex.category as ExpenseCategory,
      description: ex.description,
      quantity: ex.quantity,
      unitRate: ex.unitRate,
      totalAmount: ex.totalAmount,
      paymentMode: ex.paymentMode as PaymentMode,
      receiptNote: ex.receiptNote,
      loggedById: ex.loggedById,
      plot: ex.plot
        ? {
            id: ex.plot.id,
            farmId: ex.plot.farmId,
            name: ex.plot.name,
            cropType: ex.plot.cropType,
            areaAcres: ex.plot.areaAcres,
            notes: ex.plot.notes,
          }
        : null,
      loggedBy: ex.loggedBy ? mapUser(ex.loggedBy) : undefined,
    })),
    harvestSales: farm.harvestSales.map((hs) => ({
      id: hs.id,
      farmId: hs.farmId,
      plotId: hs.plotId,
      saleDate: hs.saleDate,
      cropType: hs.cropType,
      quantitySold: hs.quantitySold,
      unit: hs.unit,
      saleRatePerUnit: hs.saleRatePerUnit,
      totalRevenue: hs.totalRevenue,
      buyerName: hs.buyerName,
      isVerifiedByOwner: hs.isVerifiedByOwner,
      loggedById: hs.loggedById,
      plot: hs.plot
        ? {
            id: hs.plot.id,
            farmId: hs.plot.farmId,
            name: hs.plot.name,
            cropType: hs.plot.cropType,
            areaAcres: hs.plot.areaAcres,
            notes: hs.plot.notes,
          }
        : undefined,
      loggedBy: hs.loggedBy ? mapUser(hs.loggedBy) : undefined,
    })),
    auditEvents: farm.auditEvents.map((ae) => ({
      id: ae.id,
      farmId: ae.farmId,
      actorId: ae.actorId,
      actorRole: ae.actorRole as Role,
      actionType: ae.actionType,
      summary: ae.summary,
      createdAt: ae.createdAt.toISOString(),
      actor: ae.actor ? mapUser(ae.actor) : undefined,
    })),
  };
}
