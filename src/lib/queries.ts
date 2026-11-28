import { unstable_cache } from "next/cache";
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
  UserDTO,
  PlotDTO,
  WorkerCategoryDTO,
  WorkerDTO,
  InputItemDTO,
  FertilizerPresetItemDTO,
  FertilizerLogItemDTO,
} from "./types";

function isManagerialCategory(cat: {
  isOwnerOnly: boolean;
  name: string;
}): boolean {
  return cat.isOwnerOnly || cat.name.toLowerCase().includes("manager");
}

async function fetchFarmBootstrapDataUncached(
  farmId: string,
  viewerRole: Role
): Promise<FarmBootstrapData | null> {
  const t0 = Date.now();
  const isOwner = viewerRole === "owner";

  // Single flat parallel wave: zero nested includes on large log tables.
  // Relations are joined in memory via Maps below.
  const [
    farm,
    members,
    invites,
    plots,
    workerCategories,
    workers,
    tasks,
    attendanceLogs,
    advances,
    payouts,
    rainLogs,
    inputItems,
    presets,
    presetItems,
    fertilizerLogs,
    fertilizerLogItems,
    expenses,
    harvestSales,
    auditEvents,
  ] = await Promise.all([
    prisma.farm.findUnique({
      where: { id: farmId },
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
    }),
    prisma.farmMember.findMany({
      where: { farmId },
      select: {
        id: true,
        farmId: true,
        userId: true,
        role: true,
        joinedAt: true,
        user: {
          select: {
            id: true,
            authId: true,
            email: true,
            name: true,
            avatarUrl: true,
            phone: true,
            role: true,
          },
        },
      },
      orderBy: { joinedAt: "asc" },
    }),
    isOwner
      ? prisma.farmInvite.findMany({
          where: { farmId },
          select: {
            id: true,
            farmId: true,
            email: true,
            token: true,
            role: true,
            status: true,
            invitedById: true,
            expiresAt: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
        })
      : Promise.resolve([]),
    prisma.plot.findMany({
      where: { farmId },
      select: {
        id: true,
        farmId: true,
        name: true,
        cropType: true,
        areaAcres: true,
        notes: true,
      },
      orderBy: { name: "asc" },
    }),
    prisma.workerCategory.findMany({
      where: { farmId },
      select: {
        id: true,
        farmId: true,
        name: true,
        payType: true,
        defaultRate: true,
        unitLabel: true,
        isOwnerOnly: true,
        createdById: true,
        createdByRole: true,
        createdAt: true,
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.worker.findMany({
      where: { farmId },
      select: {
        id: true,
        farmId: true,
        categoryId: true,
        name: true,
        phone: true,
        customRateOverride: true,
        isActive: true,
      },
      orderBy: { name: "asc" },
    }),
    prisma.task.findMany({
      where: { farmId },
      select: {
        id: true,
        farmId: true,
        plotId: true,
        title: true,
        scheduledDate: true,
        status: true,
        notes: true,
      },
      orderBy: [{ scheduledDate: "desc" }, { createdAt: "desc" }],
    }),
    prisma.attendanceLog.findMany({
      where: { farmId },
      select: {
        id: true,
        farmId: true,
        workerId: true,
        categoryId: true,
        plotId: true,
        taskId: true,
        logDate: true,
        attendanceValue: true,
        pieceUnits: true,
        overtimeHours: true,
        overtimeAmount: true,
        appliedRate: true,
        calculatedWage: true,
        payrollStatus: true,
        paidAt: true,
        notes: true,
        loggedById: true,
      },
      orderBy: [{ logDate: "desc" }, { createdAt: "desc" }],
    }),
    prisma.workerAdvance.findMany({
      where: { farmId },
      select: {
        id: true,
        farmId: true,
        workerId: true,
        amount: true,
        givenDate: true,
        isSettled: true,
        settledAt: true,
        notes: true,
        loggedById: true,
      },
      orderBy: [{ givenDate: "desc" }, { createdAt: "desc" }],
    }),
    prisma.payrollPayout.findMany({
      where: { farmId },
      select: {
        id: true,
        farmId: true,
        workerId: true,
        periodStart: true,
        periodEnd: true,
        grossWages: true,
        advancesDeducted: true,
        netPaid: true,
        paidAt: true,
        approvedById: true,
        notes: true,
      },
      orderBy: { paidAt: "desc" },
    }),
    prisma.rainLog.findMany({
      where: { farmId },
      select: {
        id: true,
        farmId: true,
        logDate: true,
        intensity: true,
        rainfallMm: true,
        notes: true,
        loggedById: true,
      },
      orderBy: { logDate: "desc" },
    }),
    prisma.inputItem.findMany({
      where: { farmId },
      select: {
        id: true,
        farmId: true,
        name: true,
        category: true,
        unit: true,
        currentUnitRate: true,
        currentStock: true,
        lowStockThreshold: true,
        updatedById: true,
        updatedByRole: true,
        updatedAt: true,
      },
      orderBy: { name: "asc" },
    }),
    prisma.fertilizerPreset.findMany({
      where: { farmId },
      select: {
        id: true,
        farmId: true,
        name: true,
        description: true,
        createdById: true,
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.fertilizerPresetItem.findMany({
      where: { preset: { farmId } },
      select: {
        id: true,
        presetId: true,
        inputItemId: true,
        defaultQuantity: true,
      },
    }),
    prisma.fertilizerLog.findMany({
      where: { farmId },
      select: {
        id: true,
        farmId: true,
        plotId: true,
        presetId: true,
        appliedDate: true,
        totalCost: true,
        nextReminderDate: true,
        receiptNote: true,
        notes: true,
        loggedById: true,
      },
      orderBy: [{ appliedDate: "desc" }, { createdAt: "desc" }],
    }),
    prisma.fertilizerLogItem.findMany({
      where: { fertilizerLog: { farmId } },
      select: {
        id: true,
        fertilizerLogId: true,
        inputItemId: true,
        itemNameSnapshot: true,
        unitSnapshot: true,
        quantity: true,
        unitRateSnapshot: true,
        lineTotal: true,
      },
    }),
    prisma.farmExpense.findMany({
      where: { farmId },
      select: {
        id: true,
        farmId: true,
        plotId: true,
        expenseDate: true,
        category: true,
        description: true,
        quantity: true,
        unitRate: true,
        totalAmount: true,
        paymentMode: true,
        receiptNote: true,
        loggedById: true,
      },
      orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
    }),
    prisma.harvestSale.findMany({
      where: { farmId },
      select: {
        id: true,
        farmId: true,
        plotId: true,
        saleDate: true,
        cropType: true,
        quantitySold: true,
        unit: true,
        saleRatePerUnit: true,
        totalRevenue: true,
        buyerName: true,
        isVerifiedByOwner: true,
        loggedById: true,
      },
      orderBy: [{ saleDate: "desc" }, { createdAt: "desc" }],
    }),
    prisma.auditEvent.findMany({
      where: { farmId },
      select: {
        id: true,
        farmId: true,
        actorId: true,
        actorRole: true,
        actionType: true,
        summary: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
  ]);

  console.log(
    `[perf] getFarmBootstrapData (${viewerRole}, uncached): ${Date.now() - t0}ms`
  );

  if (!farm) return null;

  // Build in-memory lookup Maps
  const userById = new Map<string, UserDTO>();
  for (const m of members) {
    userById.set(m.user.id, {
      id: m.user.id,
      authId: m.user.authId,
      email: m.user.email,
      name: m.user.name,
      avatarUrl: m.user.avatarUrl,
      phone: m.user.phone,
      role: (m.role === "OWNER" ? "owner" : "manager") as Role,
    });
  }

  const plotById = new Map<string, PlotDTO>();
  const plotDTOs: PlotDTO[] = plots.map((p) => {
    const dto: PlotDTO = {
      id: p.id,
      farmId: p.farmId,
      name: p.name,
      cropType: p.cropType,
      areaAcres: p.areaAcres,
      notes: p.notes,
    };
    plotById.set(dto.id, dto);
    return dto;
  });

  // Strict server-side filtering for MANAGER users
  const restrictedCategoryIds = new Set<string>(
    isOwner
      ? []
      : workerCategories
          .filter((c) => isManagerialCategory(c))
          .map((c) => c.id)
  );

  const categoryById = new Map<string, WorkerCategoryDTO>();
  const visibleCategoryDTOs: WorkerCategoryDTO[] = [];
  for (const c of workerCategories) {
    if (!isOwner && restrictedCategoryIds.has(c.id)) continue;
    const dto: WorkerCategoryDTO = {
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
    };
    categoryById.set(dto.id, dto);
    visibleCategoryDTOs.push(dto);
  }

  const restrictedWorkerIds = new Set<string>(
    isOwner
      ? []
      : workers
          .filter((w) => restrictedCategoryIds.has(w.categoryId))
          .map((w) => w.id)
  );

  const workerById = new Map<string, WorkerDTO>();
  const visibleWorkerDTOs: WorkerDTO[] = [];
  for (const w of workers) {
    if (!isOwner && restrictedWorkerIds.has(w.id)) continue;
    const dto: WorkerDTO = {
      id: w.id,
      farmId: w.farmId,
      categoryId: w.categoryId,
      name: w.name,
      phone: w.phone,
      customRateOverride: w.customRateOverride,
      isActive: w.isActive,
      category: categoryById.get(w.categoryId),
    };
    workerById.set(dto.id, {
      id: w.id,
      farmId: w.farmId,
      categoryId: w.categoryId,
      name: w.name,
      phone: w.phone,
      customRateOverride: w.customRateOverride,
      isActive: w.isActive,
    });
    visibleWorkerDTOs.push(dto);
  }

  const inputItemById = new Map<string, InputItemDTO>();
  const inputItemDTOs: InputItemDTO[] = inputItems.map((i) => {
    const dto: InputItemDTO = {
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
    };
    inputItemById.set(dto.id, dto);
    return dto;
  });

  const presetItemsByPresetId = new Map<string, FertilizerPresetItemDTO[]>();
  for (const pi of presetItems) {
    const list = presetItemsByPresetId.get(pi.presetId) ?? [];
    list.push({
      id: pi.id,
      presetId: pi.presetId,
      inputItemId: pi.inputItemId,
      defaultQuantity: pi.defaultQuantity,
      inputItem: inputItemById.get(pi.inputItemId),
    });
    presetItemsByPresetId.set(pi.presetId, list);
  }

  const presetSummaryById = new Map<string, { id: string; name: string }>();
  for (const pr of presets) {
    presetSummaryById.set(pr.id, { id: pr.id, name: pr.name });
  }

  const logItemsByLogId = new Map<string, FertilizerLogItemDTO[]>();
  for (const li of fertilizerLogItems) {
    const list = logItemsByLogId.get(li.fertilizerLogId) ?? [];
    list.push({
      id: li.id,
      fertilizerLogId: li.fertilizerLogId,
      inputItemId: li.inputItemId,
      itemNameSnapshot: li.itemNameSnapshot,
      unitSnapshot: li.unitSnapshot,
      quantity: li.quantity,
      unitRateSnapshot: li.unitRateSnapshot,
      lineTotal: li.lineTotal,
    });
    logItemsByLogId.set(li.fertilizerLogId, list);
  }

  const visibleAttendance = isOwner
    ? attendanceLogs
    : attendanceLogs.filter(
        (a) =>
          !restrictedWorkerIds.has(a.workerId) &&
          !restrictedCategoryIds.has(a.categoryId)
      );

  const visibleAdvances = isOwner
    ? advances
    : advances.filter((adv) => !restrictedWorkerIds.has(adv.workerId));

  const visiblePayouts = isOwner
    ? payouts
    : payouts.filter((p) => !restrictedWorkerIds.has(p.workerId));

  return {
    farm,
    users: isOwner ? Array.from(userById.values()) : [],
    members: isOwner
      ? members.map((m) => ({
          id: m.id,
          farmId: m.farmId,
          userId: m.userId,
          role: (m.role === "OWNER" ? "OWNER" : "MANAGER") as "OWNER" | "MANAGER",
          joinedAt: m.joinedAt.toISOString(),
          user: userById.get(m.user.id)!,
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
          invitedBy: userById.get(inv.invitedById),
        }))
      : [],
    plots: plotDTOs,
    workerCategories: visibleCategoryDTOs,
    workers: visibleWorkerDTOs,
    tasks: tasks.map((t) => ({
      id: t.id,
      farmId: t.farmId,
      plotId: t.plotId,
      title: t.title,
      scheduledDate: t.scheduledDate,
      status: t.status as TaskStatus,
      notes: t.notes,
      plot: t.plotId ? plotById.get(t.plotId) ?? null : null,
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
      worker: workerById.get(a.workerId),
      category: categoryById.get(a.categoryId),
      plot: a.plotId ? plotById.get(a.plotId) ?? null : null,
      loggedBy: userById.get(a.loggedById),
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
      worker: workerById.get(adv.workerId),
      loggedBy: userById.get(adv.loggedById),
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
      worker: workerById.get(p.workerId),
      approvedBy: userById.get(p.approvedById),
    })),
    rainLogs: rainLogs.map((r) => ({
      id: r.id,
      farmId: r.farmId,
      logDate: r.logDate,
      intensity: r.intensity as RainIntensity,
      rainfallMm: r.rainfallMm,
      notes: r.notes,
      loggedById: r.loggedById,
    })),
    inputItems: inputItemDTOs,
    presets: presets.map((pr) => ({
      id: pr.id,
      farmId: pr.farmId,
      name: pr.name,
      description: pr.description,
      createdById: pr.createdById,
      items: presetItemsByPresetId.get(pr.id) ?? [],
    })),
    fertilizerLogs: fertilizerLogs.map((fl) => ({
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
      plot: plotById.get(fl.plotId),
      preset: fl.presetId ? presetSummaryById.get(fl.presetId) ?? null : null,
      loggedBy: userById.get(fl.loggedById),
      items: logItemsByLogId.get(fl.id) ?? [],
    })),
    expenses: expenses.map((ex) => ({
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
      plot: ex.plotId ? plotById.get(ex.plotId) ?? null : null,
      loggedBy: userById.get(ex.loggedById),
    })),
    harvestSales: harvestSales.map((hs) => ({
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
      plot: plotById.get(hs.plotId),
      loggedBy: userById.get(hs.loggedById),
    })),
    auditEvents: auditEvents.map((ae) => ({
      id: ae.id,
      farmId: ae.farmId,
      actorId: ae.actorId,
      actorRole: ae.actorRole as Role,
      actionType: ae.actionType,
      summary: ae.summary,
      createdAt: ae.createdAt.toISOString(),
      actor: userById.get(ae.actorId),
    })),
  };
}

export async function getFarmBootstrapData(
  farmId: string,
  viewerRole: Role
): Promise<FarmBootstrapData | null> {
  const t0 = Date.now();
  const data = await unstable_cache(
    () => fetchFarmBootstrapDataUncached(farmId, viewerRole),
    ["farm-bootstrap-v1", farmId, viewerRole],
    { tags: [`farm-${farmId}`], revalidate: 60 }
  )();
  console.log(`[perf] getFarmBootstrapData (${viewerRole}): ${Date.now() - t0}ms`);
  return data;
}
