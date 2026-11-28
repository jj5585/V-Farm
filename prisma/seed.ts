import { PrismaClient } from "@prisma/client";
import { addDaysYMD, getTodayIST } from "../src/lib/format";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding V Farm database...");

  // Clear existing data in dependency order
  await prisma.auditEvent.deleteMany();
  await prisma.harvestSale.deleteMany();
  await prisma.farmExpense.deleteMany();
  await prisma.fertilizerLogItem.deleteMany();
  await prisma.fertilizerLog.deleteMany();
  await prisma.fertilizerPresetItem.deleteMany();
  await prisma.fertilizerPreset.deleteMany();
  await prisma.inputItem.deleteMany();
  await prisma.rainLog.deleteMany();
  await prisma.payrollPayout.deleteMany();
  await prisma.workerAdvance.deleteMany();
  await prisma.attendanceLog.deleteMany();
  await prisma.task.deleteMany();
  await prisma.worker.deleteMany();
  await prisma.workerCategory.deleteMany();
  await prisma.plot.deleteMany();
  await prisma.farmInvite.deleteMany();
  await prisma.farmMember.deleteMany();
  await prisma.farm.deleteMany();
  await prisma.user.deleteMany();

  const today = getTodayIST();
  const d = (offset: number) => addDaysYMD(today, offset);

  // 1. Users
  const owner = await prisma.user.create({
    data: {
      authId: "seed-owner-vikram-nair",
      email: "vikram@kaveriestate.example",
      name: "Vikram Nair",
      phone: "+91 98450 11223",
      role: "owner",
    },
  });

  const manager = await prisma.user.create({
    data: {
      authId: "seed-manager-rajan-menon",
      email: "rajan@kaveriestate.example",
      name: "Rajan Menon",
      phone: "+91 94470 55667",
      role: "manager",
    },
  });

  // 2. Farm & Memberships
  const farm = await prisma.farm.create({
    data: {
      ownerId: owner.id,
      name: "Kaveri Estate",
      location: "Kalpetta, Wayanad, Kerala",
      totalAreaAcres: 24.5,
      primaryCrops: "Rubber, Arabica Coffee, Black Pepper",
      currency: "INR",
      paydayOfWeek: 6,
      members: {
        create: [
          { userId: owner.id, role: "OWNER" },
          { userId: manager.id, role: "MANAGER" },
        ],
      },
    },
  });

  // 3. Plots (3 Plots)
  const blockA = await prisma.plot.create({
    data: {
      farmId: farm.id,
      name: "Block A – Rubber",
      cropType: "Natural Rubber (RRII 105)",
      areaAcres: 10.5,
      notes: "1,450 mature trees under S/2 d/2 tapping panel.",
    },
  });

  const blockB = await prisma.plot.create({
    data: {
      farmId: farm.id,
      name: "Block B – Arabica Coffee",
      cropType: "Arabica Coffee",
      areaAcres: 8.0,
      notes: "Shade-grown under silver oak canopy; mid-elevation slope.",
    },
  });

  const blockC = await prisma.plot.create({
    data: {
      farmId: farm.id,
      name: "Block C – Black Pepper",
      cropType: "Panniyur-1 Black Pepper",
      areaAcres: 6.0,
      notes: "Intercropped on erythrina standards along east boundary.",
    },
  });

  // 4. Worker Categories (4 Pay Tiers)
  const catTapper = await prisma.workerCategory.create({
    data: {
      farmId: farm.id,
      name: "Skilled Tapper",
      payType: "daily",
      defaultRate: 900,
      unitLabel: "day",
      createdById: owner.id,
      createdByRole: "owner",
    },
  });

  const catGeneral = await prisma.workerCategory.create({
    data: {
      farmId: farm.id,
      name: "General Labor",
      payType: "daily",
      defaultRate: 650,
      unitLabel: "day",
      createdById: owner.id,
      createdByRole: "owner",
    },
  });

  const catHarvester = await prisma.workerCategory.create({
    data: {
      farmId: farm.id,
      name: "Harvester (Piece-Rate)",
      payType: "piece_rate",
      defaultRate: 14,
      unitLabel: "kg",
      createdById: owner.id,
      createdByRole: "owner",
    },
  });

  const catSprayer = await prisma.workerCategory.create({
    data: {
      farmId: farm.id,
      name: "Mist Sprayer",
      payType: "daily",
      defaultRate: 850,
      unitLabel: "day",
      createdById: manager.id,
      createdByRole: "manager",
    },
  });

  // 5. Workers (8 Workers)
  const wSuresh = await prisma.worker.create({
    data: {
      farmId: farm.id,
      categoryId: catTapper.id,
      name: "Suresh Kumar",
      phone: "+91 94471 22011",
    },
  });
  const wBabu = await prisma.worker.create({
    data: {
      farmId: farm.id,
      categoryId: catTapper.id,
      name: "Babu Thomas",
      phone: "+91 94471 22012",
      customRateOverride: 950,
    },
  });
  const wMeena = await prisma.worker.create({
    data: {
      farmId: farm.id,
      categoryId: catGeneral.id,
      name: "Meena Devi",
      phone: "+91 94471 22013",
    },
  });
  const wLakshmi = await prisma.worker.create({
    data: {
      farmId: farm.id,
      categoryId: catGeneral.id,
      name: "Lakshmi K.",
      phone: "+91 94471 22014",
    },
  });
  const wRavi = await prisma.worker.create({
    data: {
      farmId: farm.id,
      categoryId: catGeneral.id,
      name: "Ravi Shankar",
      phone: "+91 94471 22015",
    },
  });
  const wMani = await prisma.worker.create({
    data: {
      farmId: farm.id,
      categoryId: catHarvester.id,
      name: "Mani Pillai",
      phone: "+91 94471 22016",
    },
  });
  const wKavitha = await prisma.worker.create({
    data: {
      farmId: farm.id,
      categoryId: catHarvester.id,
      name: "Kavitha S.",
      phone: "+91 94471 22017",
    },
  });
  const wPrakashan = await prisma.worker.create({
    data: {
      farmId: farm.id,
      categoryId: catSprayer.id,
      name: "Prakashan M.",
      phone: "+91 94471 22018",
    },
  });

  // 6. Tasks (Past, Today, Upcoming)
  const taskMorningTap = await prisma.task.create({
    data: {
      farmId: farm.id,
      plotId: blockA.id,
      title: "Morning Latex Tapping & Acid Coagulation",
      scheduledDate: d(0),
      status: "completed",
      notes: "Completed 1,420 trees before 10:30 AM drizzle.",
      createdById: owner.id,
    },
  });

  await prisma.task.createMany({
    data: [
      {
        farmId: farm.id,
        plotId: blockB.id,
        title: "Selective Arabica Cherry Picking (Round 2)",
        scheduledDate: d(0),
        status: "in_progress",
        notes: "Focus on lower contour rows 1–12.",
        createdById: owner.id,
      },
      {
        farmId: farm.id,
        plotId: blockC.id,
        title: "Pepper Basin Weeding & Mulching",
        scheduledDate: d(1),
        status: "planned",
        notes: "Clear weeds around 400 standards.",
        createdById: owner.id,
      },
      {
        farmId: farm.id,
        plotId: blockB.id,
        title: "Post-Monsoon NPK Booster Application",
        scheduledDate: d(-2),
        status: "completed",
        notes: "Applied Post-Monsoon Estate Boost across Block B.",
        createdById: owner.id,
      },
      {
        farmId: farm.id,
        plotId: blockA.id,
        title: "Smokehouse Sheet Rolling & Drying",
        scheduledDate: d(-5),
        status: "completed",
        createdById: manager.id,
      },
    ],
  });

  // 7. 14 Days of Rain Logs (offset -13 to 0)
  const rainSchedule: Array<{
    offset: number;
    intensity: "none" | "drizzle" | "heavy";
    mm: number | null;
    notes?: string;
  }> = [
    { offset: -13, intensity: "none", mm: 0 },
    { offset: -12, intensity: "drizzle", mm: 6.5, notes: "Light morning mist" },
    { offset: -11, intensity: "heavy", mm: 42.0, notes: "Afternoon thunderstorm; tapping paused" },
    { offset: -10, intensity: "drizzle", mm: 11.2 },
    { offset: -9, intensity: "none", mm: 0 },
    { offset: -8, intensity: "none", mm: 0 },
    { offset: -7, intensity: "none", mm: 0 },
    { offset: -6, intensity: "drizzle", mm: 8.4 },
    { offset: -5, intensity: "none", mm: 0 },
    { offset: -4, intensity: "heavy", mm: 38.5, notes: "Evening squall across Wayanad" },
    { offset: -3, intensity: "drizzle", mm: 12.0 },
    { offset: -2, intensity: "none", mm: 0, notes: "Clear dry window for fertilizer" },
    { offset: -1, intensity: "none", mm: 0 },
    { offset: 0, intensity: "drizzle", mm: 9.5, notes: "Light post-noon drizzle" },
  ];

  for (const r of rainSchedule) {
    await prisma.rainLog.create({
      data: {
        farmId: farm.id,
        logDate: d(r.offset),
        intensity: r.intensity,
        rainfallMm: r.mm,
        notes: r.notes ?? null,
        loggedById: manager.id,
      },
    });
  }

  // 8. Attendance Logs (14 days: -13..-7 are PAID/settled, -6..0 are UNPAID/active week)
  // Week 1 (-13 to -7) settled
  const week1Workers = [
    { w: wSuresh, cat: catTapper, rate: 900, plot: blockA, val: 1.0, units: 0 },
    { w: wBabu, cat: catTapper, rate: 950, plot: blockA, val: 1.0, units: 0 },
    { w: wMeena, cat: catGeneral, rate: 650, plot: blockB, val: 1.0, units: 0 },
    { w: wLakshmi, cat: catGeneral, rate: 650, plot: blockC, val: 1.0, units: 0 },
    { w: wRavi, cat: catGeneral, rate: 650, plot: blockC, val: 0.5, units: 0 },
    { w: wMani, cat: catHarvester, rate: 14, plot: blockB, val: 1.0, units: 55 },
    { w: wKavitha, cat: catHarvester, rate: 14, plot: blockB, val: 1.0, units: 48 },
  ];

  const paidAtLastWeek = new Date(Date.now() - 6 * 86400000);
  const week1TotalsByWorker: Record<string, number> = {};

  for (let offset = -13; offset <= -7; offset++) {
    // Skip heavy rain day -11 for tappers except half day smokehouse
    for (const item of week1Workers) {
      if (offset === -7 && (item.w.id === wRavi.id || item.w.id === wKavitha.id)) continue;
      const val = offset === -11 && item.cat.payType === "daily" ? 0.5 : item.val;
      const units = offset === -11 ? 30 : item.units;
      const wage =
        item.cat.payType === "piece_rate"
          ? units * item.rate
          : val * item.rate;

      week1TotalsByWorker[item.w.id] = (week1TotalsByWorker[item.w.id] ?? 0) + wage;

      await prisma.attendanceLog.create({
        data: {
          farmId: farm.id,
          workerId: item.w.id,
          categoryId: item.cat.id,
          plotId: item.plot.id,
          logDate: d(offset),
          attendanceValue: val,
          pieceUnits: item.cat.payType === "piece_rate" ? units : 0,
          appliedRate: item.rate,
          calculatedWage: wage,
          payrollStatus: "paid",
          paidAt: paidAtLastWeek,
          loggedById: manager.id,
        },
      });
    }
  }

  // Settled Advances in Week 1
  const settledAdvSuresh = 1000;
  const settledAdvMani = 800;

  await prisma.workerAdvance.create({
    data: {
      farmId: farm.id,
      workerId: wSuresh.id,
      amount: settledAdvSuresh,
      givenDate: d(-10),
      isSettled: true,
      settledAt: paidAtLastWeek,
      notes: "Festival advance settled in last Saturday payroll",
      loggedById: manager.id,
    },
  });

  await prisma.workerAdvance.create({
    data: {
      farmId: farm.id,
      workerId: wMani.id,
      amount: settledAdvMani,
      givenDate: d(-9),
      isSettled: true,
      settledAt: paidAtLastWeek,
      notes: "Medical advance settled",
      loggedById: owner.id,
    },
  });

  // Create PayrollPayout records for Week 1
  for (const item of week1Workers) {
    const gross = week1TotalsByWorker[item.w.id] ?? 0;
    const adv =
      item.w.id === wSuresh.id
        ? settledAdvSuresh
        : item.w.id === wMani.id
        ? settledAdvMani
        : 0;
    await prisma.payrollPayout.create({
      data: {
        farmId: farm.id,
        workerId: item.w.id,
        periodStart: d(-13),
        periodEnd: d(-7),
        grossWages: gross,
        advancesDeducted: adv,
        netPaid: gross - adv,
        paidAt: paidAtLastWeek,
        approvedById: owner.id,
        notes: "Weekly Saturday payout",
      },
    });
  }

  // Week 2 (-6 to 0 = Today) -> UNPAID active payroll
  const week2Rows: Array<{
    offset: number;
    w: typeof wSuresh;
    cat: typeof catTapper;
    rate: number;
    plot: typeof blockA;
    val: number;
    units?: number;
    otHours?: number;
    otAmt?: number;
    taskId?: string;
  }> = [
    // -6
    { offset: -6, w: wSuresh, cat: catTapper, rate: 900, plot: blockA, val: 1.0 },
    { offset: -6, w: wBabu, cat: catTapper, rate: 950, plot: blockA, val: 1.0 },
    { offset: -6, w: wMeena, cat: catGeneral, rate: 650, plot: blockB, val: 1.0 },
    { offset: -6, w: wMani, cat: catHarvester, rate: 14, plot: blockB, val: 1.0, units: 62 },
    // -5
    { offset: -5, w: wSuresh, cat: catTapper, rate: 900, plot: blockA, val: 1.0 },
    { offset: -5, w: wBabu, cat: catTapper, rate: 950, plot: blockA, val: 1.0 },
    { offset: -5, w: wLakshmi, cat: catGeneral, rate: 650, plot: blockC, val: 1.0 },
    { offset: -5, w: wRavi, cat: catGeneral, rate: 650, plot: blockC, val: 1.0 },
    { offset: -5, w: wKavitha, cat: catHarvester, rate: 14, plot: blockB, val: 1.0, units: 58 },
    // -4 (Heavy rain day -> half day / indoor)
    { offset: -4, w: wSuresh, cat: catTapper, rate: 900, plot: blockA, val: 0.5 },
    { offset: -4, w: wMeena, cat: catGeneral, rate: 650, plot: blockA, val: 0.5 },
    // -3
    { offset: -3, w: wSuresh, cat: catTapper, rate: 900, plot: blockA, val: 1.0 },
    { offset: -3, w: wBabu, cat: catTapper, rate: 950, plot: blockA, val: 1.0 },
    { offset: -3, w: wRavi, cat: catGeneral, rate: 650, plot: blockC, val: 1.0 },
    { offset: -3, w: wMani, cat: catHarvester, rate: 14, plot: blockB, val: 1.0, units: 65 },
    { offset: -3, w: wKavitha, cat: catHarvester, rate: 14, plot: blockB, val: 1.0, units: 54 },
    // -2 (Fertilizer application day)
    { offset: -2, w: wSuresh, cat: catTapper, rate: 900, plot: blockA, val: 1.0 },
    { offset: -2, w: wBabu, cat: catTapper, rate: 950, plot: blockA, val: 1.0 },
    { offset: -2, w: wMeena, cat: catGeneral, rate: 650, plot: blockB, val: 1.0 },
    { offset: -2, w: wLakshmi, cat: catGeneral, rate: 650, plot: blockB, val: 1.0 },
    { offset: -2, w: wPrakashan, cat: catSprayer, rate: 850, plot: blockC, val: 1.0 },
    // -1
    { offset: -1, w: wSuresh, cat: catTapper, rate: 900, plot: blockA, val: 1.0, otHours: 1.5, otAmt: 200 },
    { offset: -1, w: wBabu, cat: catTapper, rate: 950, plot: blockA, val: 1.0 },
    { offset: -1, w: wRavi, cat: catGeneral, rate: 650, plot: blockC, val: 1.0 },
    { offset: -1, w: wMani, cat: catHarvester, rate: 14, plot: blockB, val: 1.0, units: 70 },
    { offset: -1, w: wKavitha, cat: catHarvester, rate: 14, plot: blockB, val: 1.0, units: 64 },
    // 0 (Today)
    { offset: 0, w: wSuresh, cat: catTapper, rate: 900, plot: blockA, val: 1.0, taskId: taskMorningTap.id },
    { offset: 0, w: wBabu, cat: catTapper, rate: 950, plot: blockA, val: 1.0, taskId: taskMorningTap.id },
    { offset: 0, w: wMeena, cat: catGeneral, rate: 650, plot: blockB, val: 1.0 },
    { offset: 0, w: wLakshmi, cat: catGeneral, rate: 650, plot: blockB, val: 1.0 },
    { offset: 0, w: wMani, cat: catHarvester, rate: 14, plot: blockB, val: 1.0, units: 68 },
    { offset: 0, w: wPrakashan, cat: catSprayer, rate: 850, plot: blockC, val: 1.0 },
  ];

  for (const row of week2Rows) {
    const units = row.units ?? 0;
    const otAmt = row.otAmt ?? 0;
    const wage =
      (row.cat.payType === "piece_rate" ? units * row.rate : row.val * row.rate) +
      otAmt;

    await prisma.attendanceLog.create({
      data: {
        farmId: farm.id,
        workerId: row.w.id,
        categoryId: row.cat.id,
        plotId: row.plot.id,
        taskId: row.taskId ?? null,
        logDate: d(row.offset),
        attendanceValue: row.val,
        pieceUnits: units,
        overtimeHours: row.otHours ?? 0,
        overtimeAmount: otAmt,
        appliedRate: row.rate,
        calculatedWage: wage,
        payrollStatus: "unpaid",
        loggedById: manager.id,
      },
    });
  }

  // Open mid-week advances for current unpaid week
  await prisma.workerAdvance.createMany({
    data: [
      {
        farmId: farm.id,
        workerId: wBabu.id,
        amount: 1200,
        givenDate: d(-2),
        isSettled: false,
        notes: "Mid-week cash advance (UPI)",
        loggedById: manager.id,
      },
      {
        farmId: farm.id,
        workerId: wMani.id,
        amount: 500,
        givenDate: d(-1),
        isSettled: false,
        notes: "Cash advance at estate gate",
        loggedById: manager.id,
      },
    ],
  });

  // 9. Input Master Catalog
  const urea = await prisma.inputItem.create({
    data: {
      farmId: farm.id,
      name: "Neem Coated Urea",
      category: "fertilizer",
      unit: "kg",
      currentUnitRate: 6.5,
      currentStock: 420,
      lowStockThreshold: 100,
      updatedById: owner.id,
      updatedByRole: "owner",
    },
  });

  const potash = await prisma.inputItem.create({
    data: {
      farmId: farm.id,
      name: "MOP Potash",
      category: "fertilizer",
      unit: "kg",
      currentUnitRate: 34,
      currentStock: 180,
      lowStockThreshold: 50,
      updatedById: owner.id,
      updatedByRole: "owner",
    },
  });

  const neemCake = await prisma.inputItem.create({
    data: {
      farmId: farm.id,
      name: "Neem Cake (Organic)",
      category: "manure",
      unit: "kg",
      currentUnitRate: 25,
      currentStock: 320,
      lowStockThreshold: 80,
      updatedById: owner.id,
      updatedByRole: "owner",
    },
  });

  const npk19 = await prisma.inputItem.create({
    data: {
      farmId: farm.id,
      name: "19:19:19 NPK Soluble",
      category: "fertilizer",
      unit: "kg",
      currentUnitRate: 110,
      currentStock: 18,
      lowStockThreshold: 20,
      updatedById: manager.id,
      updatedByRole: "manager",
    },
  });

  const copper = await prisma.inputItem.create({
    data: {
      farmId: farm.id,
      name: "Copper Oxychloride",
      category: "pesticide",
      unit: "kg",
      currentUnitRate: 680,
      currentStock: 12,
      lowStockThreshold: 5,
      updatedById: owner.id,
      updatedByRole: "owner",
    },
  });

  // 10. Fertilizer Presets (with relational FertilizerPresetItem)
  const presetBoost = await prisma.fertilizerPreset.create({
    data: {
      farmId: farm.id,
      name: "Post-Monsoon Estate Boost",
      description: "Balanced nitrogen, potash & organic neem cake basal dressing",
      createdById: owner.id,
      items: {
        create: [
          { inputItemId: urea.id, defaultQuantity: 50 },
          { inputItemId: potash.id, defaultQuantity: 25 },
          { inputItemId: neemCake.id, defaultQuantity: 100 },
        ],
      },
    },
  });

  const presetFoliar = await prisma.fertilizerPreset.create({
    data: {
      farmId: farm.id,
      name: "Bordeaux & Foliar Shield",
      description: "Foliar micronutrient & fungal spray for pepper/coffee",
      createdById: manager.id,
      items: {
        create: [
          { inputItemId: npk19.id, defaultQuantity: 10 },
          { inputItemId: copper.id, defaultQuantity: 3 },
        ],
      },
    },
  });

  // 11. Fertilizer Application Logs (3 logs across 14 days, including today)
  await prisma.fertilizerLog.create({
    data: {
      farmId: farm.id,
      plotId: blockA.id,
      presetId: presetBoost.id,
      appliedDate: d(-8),
      totalCost: 50 * 6.5 + 25 * 34 + 100 * 25, // 325 + 850 + 2500 = 3675
      nextReminderDate: d(52),
      receiptNote: "Wayanad Agro Co-op Bill #418",
      notes: "Basal dressing across Block A lower terraces",
      loggedById: manager.id,
      items: {
        create: [
          {
            inputItemId: urea.id,
            itemNameSnapshot: urea.name,
            unitSnapshot: urea.unit,
            quantity: 50,
            unitRateSnapshot: 6.5,
            lineTotal: 325,
          },
          {
            inputItemId: potash.id,
            itemNameSnapshot: potash.name,
            unitSnapshot: potash.unit,
            quantity: 25,
            unitRateSnapshot: 34,
            lineTotal: 850,
          },
          {
            inputItemId: neemCake.id,
            itemNameSnapshot: neemCake.name,
            unitSnapshot: neemCake.unit,
            quantity: 100,
            unitRateSnapshot: 25,
            lineTotal: 2500,
          },
        ],
      },
    },
  });

  await prisma.fertilizerLog.create({
    data: {
      farmId: farm.id,
      plotId: blockB.id,
      presetId: presetBoost.id,
      appliedDate: d(-2),
      totalCost: 60 * 6.5 + 30 * 34 + 80 * 25, // 390 + 1020 + 2000 = 3410
      nextReminderDate: d(58),
      receiptNote: "Stock drawn from estate store",
      notes: "Applied post-rain in Arabica shade rows",
      loggedById: manager.id,
      items: {
        create: [
          {
            inputItemId: urea.id,
            itemNameSnapshot: urea.name,
            unitSnapshot: urea.unit,
            quantity: 60,
            unitRateSnapshot: 6.5,
            lineTotal: 390,
          },
          {
            inputItemId: potash.id,
            itemNameSnapshot: potash.name,
            unitSnapshot: potash.unit,
            quantity: 30,
            unitRateSnapshot: 34,
            lineTotal: 1020,
          },
          {
            inputItemId: neemCake.id,
            itemNameSnapshot: neemCake.name,
            unitSnapshot: neemCake.unit,
            quantity: 80,
            unitRateSnapshot: 25,
            lineTotal: 2000,
          },
        ],
      },
    },
  });

  await prisma.fertilizerLog.create({
    data: {
      farmId: farm.id,
      plotId: blockC.id,
      presetId: presetFoliar.id,
      appliedDate: d(0),
      totalCost: 8 * 110 + 2.5 * 680, // 880 + 1700 = 2580
      nextReminderDate: d(30),
      receiptNote: "Store inventory batch #B12",
      notes: "Mist spray on pepper vines along east boundary",
      loggedById: manager.id,
      items: {
        create: [
          {
            inputItemId: npk19.id,
            itemNameSnapshot: npk19.name,
            unitSnapshot: npk19.unit,
            quantity: 8,
            unitRateSnapshot: 110,
            lineTotal: 880,
          },
          {
            inputItemId: copper.id,
            itemNameSnapshot: copper.name,
            unitSnapshot: copper.unit,
            quantity: 2.5,
            unitRateSnapshot: 680,
            lineTotal: 1700,
          },
        ],
      },
    },
  });

  // 12. General Farm Expenses
  await prisma.farmExpense.createMany({
    data: [
      {
        farmId: farm.id,
        plotId: blockA.id,
        expenseDate: d(-12),
        category: "tools",
        description: "Tapping knives & collection cups (25 sets)",
        quantity: 25,
        unitRate: 140,
        totalAmount: 3500,
        paymentMode: "upi",
        receiptNote: "Malabar Hardware Bill #902",
        loggedById: owner.id,
      },
      {
        farmId: farm.id,
        plotId: null, // Farm-wide overhead
        expenseDate: d(-9),
        category: "electricity",
        description: "KSEB Estate Pump & Smokehouse Meter",
        quantity: 1,
        unitRate: 2840,
        totalAmount: 2840,
        paymentMode: "bank",
        receiptNote: "KSEB Ref #WYD-8821",
        loggedById: owner.id,
      },
      {
        farmId: farm.id,
        plotId: blockB.id,
        expenseDate: d(-5),
        category: "transport",
        description: "Pickup tempo hire for cherry sacks to pulper",
        quantity: 2,
        unitRate: 1100,
        totalAmount: 2200,
        paymentMode: "cash",
        receiptNote: "Driver Raju voucher",
        loggedById: manager.id,
      },
      {
        farmId: farm.id,
        plotId: blockC.id,
        expenseDate: d(-3),
        category: "repair",
        description: "Knapsack mist sprayer nozzle & gasket kit",
        quantity: 1,
        unitRate: 780,
        totalAmount: 780,
        paymentMode: "cash",
        receiptNote: "Kalpetta Agro Spares",
        loggedById: manager.id,
      },
      {
        farmId: farm.id,
        plotId: null,
        expenseDate: d(0),
        category: "fuel",
        description: "Tractor & brush-cutter diesel",
        quantity: 12,
        unitRate: 95,
        totalAmount: 1140,
        paymentMode: "upi",
        receiptNote: "IOCL Pump Slip #331",
        loggedById: manager.id,
      },
    ],
  });

  // 13. Harvest Sales (2 Sales: 1 verified, 1 pending verification)
  await prisma.harvestSale.createMany({
    data: [
      {
        farmId: farm.id,
        plotId: blockA.id,
        saleDate: d(-6),
        cropType: "RSS-4 Smoked Rubber Sheets",
        quantitySold: 680,
        unit: "kg",
        saleRatePerUnit: 182,
        totalRevenue: 123760,
        buyerName: "Wayanad Rubber Marketing Society",
        isVerifiedByOwner: true,
        loggedById: owner.id,
      },
      {
        farmId: farm.id,
        plotId: blockB.id,
        saleDate: d(-1),
        cropType: "Arabica Parchment",
        quantitySold: 420,
        unit: "kg",
        saleRatePerUnit: 265,
        totalRevenue: 111300,
        buyerName: "Coorg & Wayanad Coffee Curers",
        isVerifiedByOwner: false,
        loggedById: manager.id,
      },
    ],
  });

  // 14. Audit Events (Owner transparency alerts for Manager actions)
  await prisma.auditEvent.createMany({
    data: [
      {
        farmId: farm.id,
        actorId: manager.id,
        actorRole: "manager",
        actionType: "category_created",
        summary: "Created worker tier 'Mist Sprayer' at ₹850/day",
      },
      {
        farmId: farm.id,
        actorId: manager.id,
        actorRole: "manager",
        actionType: "rate_updated",
        summary: "Updated '19:19:19 NPK Soluble' unit rate to ₹110/kg",
      },
      {
        farmId: farm.id,
        actorId: manager.id,
        actorRole: "manager",
        actionType: "advance_logged",
        summary: "Logged ₹1,200 mid-week advance for Babu Thomas",
      },
      {
        farmId: farm.id,
        actorId: manager.id,
        actorRole: "manager",
        actionType: "harvest_logged",
        summary: "Logged Arabica Parchment sale (₹1,11,300) — awaiting Owner verification",
      },
    ],
  });

  console.log("Seed completed successfully!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
