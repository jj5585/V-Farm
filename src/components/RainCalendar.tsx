"use client";

import { useMemo, useState, useTransition } from "react";
import {
  ChevronLeft,
  ChevronRight,
  CloudDrizzle,
  CloudRain,
  Sun,
} from "lucide-react";
import { upsertRainLog } from "@/actions/agronomy";
import {
  EXPENSE_CATEGORY_LABELS,
  formatINR,
  formatNumberIN,
  formatReadableDate,
} from "@/lib/format";
import type { FarmBootstrapData, RainIntensity, Role } from "@/lib/types";

interface RainCalendarProps {
  data: FarmBootstrapData;
  today: string;
  role: Role;
}

export function RainCalendar({ data, today, role }: RainCalendarProps) {
  const activeActor = data.users.find((u) => u.role === role) ?? data.users[0];

  const [selectedDate, setSelectedDate] = useState(today);
  const [viewYearMonth, setViewYearMonth] = useState(() => {
    const [y, m] = today.split("-").map(Number);
    return { year: y, month: m }; // 1-indexed month
  });
  const [mmInput, setMmInput] = useState("");
  const [noteInput, setNoteInput] = useState("");
  const [isPending, startTransition] = useTransition();

  const calendarGrid = useMemo(() => {
    const { year, month } = viewYearMonth;
    const firstDay = new Date(Date.UTC(year, month - 1, 1));
    const startWeekday = firstDay.getUTCDay(); // 0=Sun
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

    const cells: Array<{ ymd: string; day: number } | null> = [];
    for (let i = 0; i < startWeekday; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const mStr = String(month).padStart(2, "0");
      const dStr = String(d).padStart(2, "0");
      cells.push({ ymd: `${year}-${mStr}-${dStr}`, day: d });
    }
    return cells;
  }, [viewYearMonth]);

  const monthTitle = useMemo(() => {
    const dt = new Date(Date.UTC(viewYearMonth.year, viewYearMonth.month - 1, 1));
    return new Intl.DateTimeFormat("en-IN", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(dt);
  }, [viewYearMonth]);

  const monthRainSummary = useMemo(() => {
    const prefix = `${viewYearMonth.year}-${String(viewYearMonth.month).padStart(2, "0")}`;
    const logs = data.rainLogs.filter((r) => r.logDate.startsWith(prefix));
    const totalMm = logs.reduce((s, r) => s + (r.rainfallMm ?? 0), 0);
    const heavyDays = logs.filter((r) => r.intensity === "heavy").length;
    const drizzleDays = logs.filter((r) => r.intensity === "drizzle").length;
    return { totalMm, heavyDays, drizzleDays };
  }, [data.rainLogs, viewYearMonth]);

  const inspector = useMemo(() => {
    const rain = data.rainLogs.find((r) => r.logDate === selectedDate) ?? null;
    const attendance = data.attendanceLogs.filter(
      (a) => a.logDate === selectedDate
    );
    const tasks = data.tasks.filter((t) => t.scheduledDate === selectedDate);
    const fertilizers = data.fertilizerLogs.filter(
      (f) => f.appliedDate === selectedDate
    );
    const expenses = data.expenses.filter((e) => e.expenseDate === selectedDate);
    const harvests = data.harvestSales.filter(
      (h) => h.saleDate === selectedDate
    );

    const byCat = new Map<string, { count: number; wage: number }>();
    for (const row of attendance) {
      const key = row.category?.name ?? "Worker";
      const prev = byCat.get(key) ?? { count: 0, wage: 0 };
      byCat.set(key, {
        count: prev.count + 1,
        wage: prev.wage + row.calculatedWage,
      });
    }

    const totalWages = attendance.reduce((s, a) => s + a.calculatedWage, 0);
    const totalFert = fertilizers.reduce((s, f) => s + f.totalCost, 0);
    const totalExp = expenses.reduce((s, e) => s + e.totalAmount, 0);

    return {
      rain,
      attendance,
      workerGroups: Array.from(byCat.entries()),
      tasks,
      fertilizers,
      expenses,
      harvests,
      totalWages,
      totalFert,
      totalExp,
      totalDaySpend: totalWages + totalFert + totalExp,
    };
  }, [data, selectedDate]);

  function shiftMonth(delta: number) {
    setViewYearMonth((prev) => {
      const dt = new Date(Date.UTC(prev.year, prev.month - 1 + delta, 1));
      return { year: dt.getUTCFullYear(), month: dt.getUTCMonth() + 1 };
    });
  }

  function handleSaveRain(intensity: RainIntensity) {
    startTransition(async () => {
      await upsertRainLog({
        logDate: selectedDate,
        intensity,
        rainfallMm: mmInput !== "" ? Number(mmInput) : intensity === "none" ? 0 : null,
        notes: noteInput || undefined,
      });
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Visual Monthly Calendar */}
      <section className="card-ledger p-5 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2DFD7] pb-4">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[#161A17]">
              Rain &amp; Activity Calendar
            </h2>
            <p className="font-mono-num text-xs text-[#525852]">
              {monthTitle}: {formatNumberIN(monthRainSummary.totalMm)} mm total ·{" "}
              {monthRainSummary.heavyDays} heavy · {monthRainSummary.drizzleDays} drizzle days
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="btn-secondary flex h-10 w-10 items-center justify-center"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[130px] text-center text-sm font-semibold">
              {monthTitle}
            </span>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="btn-secondary flex h-10 w-10 items-center justify-center"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Legend */}
        <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-[#525852]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded border border-[#D6D2C8] bg-[#F8F7F4]" />
            None (Clear)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded border border-[#93C5FD] bg-[#DBEAFE]" />
            Drizzle / Light
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded bg-[#1E3A8A]" />
            Heavy Rain
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#C89B3C]" />
            Work / Inputs Logged
          </span>
        </div>

        {/* Weekday Headers */}
        <div className="mt-4 grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold uppercase tracking-wider text-[#525852]">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((wd) => (
            <div key={wd} className="py-1">
              {wd}
            </div>
          ))}
        </div>

        {/* Calendar Cells */}
        <div className="mt-1 grid grid-cols-7 gap-1.5">
          {calendarGrid.map((cell, idx) => {
            if (!cell) {
              return <div key={`empty-${idx}`} className="h-16 sm:h-20" />;
            }

            const rain = data.rainLogs.find((r) => r.logDate === cell.ymd);
            const hasActivity =
              data.attendanceLogs.some((a) => a.logDate === cell.ymd) ||
              data.fertilizerLogs.some((f) => f.appliedDate === cell.ymd) ||
              data.expenses.some((e) => e.expenseDate === cell.ymd);

            const isSelected = selectedDate === cell.ymd;
            const isToday = today === cell.ymd;

            let bgStyle = "bg-[#F8F7F4] text-[#161A17] border-[#E2DFD7]";
            if (rain?.intensity === "drizzle") {
              bgStyle = "bg-[#DBEAFE] text-[#1E3A8A] border-[#93C5FD]";
            } else if (rain?.intensity === "heavy") {
              bgStyle = "bg-[#1E3A8A] text-white border-[#1E3A8A]";
            }

            return (
              <button
                key={cell.ymd}
                type="button"
                onClick={() => {
                  setSelectedDate(cell.ymd);
                  setMmInput(
                    rain?.rainfallMm != null ? String(rain.rainfallMm) : ""
                  );
                  setNoteInput(rain?.notes ?? "");
                }}
                className={`relative flex h-16 flex-col justify-between rounded-lg border p-2 text-left transition-all sm:h-20 ${bgStyle} ${
                  isSelected
                    ? "ring-2 ring-[#1F3A2E] ring-offset-1"
                    : "hover:opacity-90"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`font-mono-num text-xs font-bold ${
                      isToday ? "underline decoration-2 underline-offset-2" : ""
                    }`}
                  >
                    {cell.day}
                  </span>
                  {hasActivity && (
                    <span
                      className="h-2 w-2 rounded-full bg-[#C89B3C]"
                      title="Activity logged"
                    />
                  )}
                </div>

                <div className="font-mono-num text-[10px] font-semibold opacity-90">
                  {rain?.rainfallMm != null && rain.rainfallMm > 0
                    ? `${rain.rainfallMm}mm`
                    : rain?.intensity === "none"
                    ? "Clear"
                    : ""}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Unified Day Inspector */}
      <section className="card-ledger space-y-5 p-5 lg:col-span-5">
        <div className="border-b border-[#E2DFD7] pb-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#525852]">
              Unified Day Inspector
            </span>
            <span className="font-mono-num rounded bg-[#1F3A2E] px-2.5 py-0.5 text-xs font-bold text-white">
              Day Spend: {formatINR(inspector.totalDaySpend)}
            </span>
          </div>
          <h3 className="font-editorial mt-1 text-2xl font-semibold text-[#161A17]">
            {formatReadableDate(selectedDate)}
          </h3>
        </div>

        {/* 1. Rain Status & Quick Edit */}
        <div className="rounded-lg border border-[#E2DFD7] bg-[#F8F7F4] p-3.5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#525852]">
            <span>1. Weather &amp; Rain</span>
            <span className="capitalize text-[#161A17]">
              {inspector.rain?.intensity ?? "Not logged"}
              {inspector.rain?.rainfallMm != null
                ? ` (${inspector.rain.rainfallMm} mm)`
                : ""}
            </span>
          </div>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={isPending}
              onClick={() => handleSaveRain("none")}
              className={`flex min-h-[42px] items-center justify-center gap-1 rounded border text-xs font-semibold ${
                inspector.rain?.intensity === "none"
                  ? "border-[#1F3A2E] bg-[#1F3A2E] text-white"
                  : "border-[#CCC7BC] bg-white"
              }`}
            >
              <Sun className="h-3.5 w-3.5" /> None
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => handleSaveRain("drizzle")}
              className={`flex min-h-[42px] items-center justify-center gap-1 rounded border text-xs font-semibold ${
                inspector.rain?.intensity === "drizzle"
                  ? "border-[#1D4ED8] bg-[#DBEAFE] text-[#1E3A8A]"
                  : "border-[#CCC7BC] bg-white"
              }`}
            >
              <CloudDrizzle className="h-3.5 w-3.5" /> Drizzle
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => handleSaveRain("heavy")}
              className={`flex min-h-[42px] items-center justify-center gap-1 rounded border text-xs font-semibold ${
                inspector.rain?.intensity === "heavy"
                  ? "border-[#1E3A8A] bg-[#1E3A8A] text-white"
                  : "border-[#CCC7BC] bg-white"
              }`}
            >
              <CloudRain className="h-3.5 w-3.5" /> Heavy
            </button>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <input
              type="number"
              step="0.5"
              placeholder="Rainfall (mm)"
              value={mmInput}
              onChange={(e) => setMmInput(e.target.value)}
              className="input-field !min-h-[38px] !py-1 text-xs font-mono-num"
            />
            <input
              type="text"
              placeholder="Weather note"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              className="input-field !min-h-[38px] !py-1 text-xs"
            />
          </div>
        </div>

        {/* 2. Workers Present */}
        <div>
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#525852]">
            <span>2. Workers Present ({inspector.attendance.length})</span>
            <span className="font-mono-num text-[#161A17]">
              {formatINR(inspector.totalWages)}
            </span>
          </div>
          {inspector.workerGroups.length === 0 ? (
            <p className="mt-1.5 text-xs text-[#767C75]">No attendance logged.</p>
          ) : (
            <div className="mt-2 space-y-1.5">
              {inspector.workerGroups.map(([cat, info]) => (
                <div
                  key={cat}
                  className="flex items-center justify-between rounded border border-[#E2DFD7] px-3 py-2 text-xs"
                >
                  <span>
                    <strong>{info.count}</strong> × {cat}
                  </span>
                  <span className="font-mono-num font-semibold">
                    {formatINR(info.wage)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 3. Tasks */}
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-[#525852]">
            3. Tasks ({inspector.tasks.length})
          </div>
          {inspector.tasks.length === 0 ? (
            <p className="mt-1.5 text-xs text-[#767C75]">No tasks scheduled.</p>
          ) : (
            <ul className="mt-2 space-y-1.5 text-xs">
              {inspector.tasks.map((t) => (
                <li
                  key={t.id}
                  className="flex items-center justify-between rounded border border-[#E2DFD7] px-3 py-2"
                >
                  <span className="font-medium">{t.title}</span>
                  <span className="rounded bg-[#F1EFEA] px-2 py-0.5 text-[10px] font-bold uppercase">
                    {t.status.replace("_", " ")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* 4. Fertilizers Applied */}
        <div>
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#525852]">
            <span>4. Fertilizers &amp; Inputs ({inspector.fertilizers.length})</span>
            <span className="font-mono-num text-[#161A17]">
              {formatINR(inspector.totalFert)}
            </span>
          </div>
          {inspector.fertilizers.length === 0 ? (
            <p className="mt-1.5 text-xs text-[#767C75]">No inputs applied.</p>
          ) : (
            <div className="mt-2 space-y-2">
              {inspector.fertilizers.map((f) => (
                <div
                  key={f.id}
                  className="rounded border border-[#E2DFD7] bg-[#F8F7F4] p-2.5 text-xs"
                >
                  <div className="flex justify-between font-semibold">
                    <span>{f.plot?.name}</span>
                    <span className="font-mono-num">{formatINR(f.totalCost)}</span>
                  </div>
                  <div className="mt-1 space-y-0.5 text-[11px] text-[#525852] font-mono-num">
                    {f.items.map((it) => (
                      <div key={it.id}>
                        {it.itemNameSnapshot}: {formatNumberIN(it.quantity)}{" "}
                        {it.unitSnapshot} @ {formatINR(it.unitRateSnapshot)} ={" "}
                        {formatINR(it.lineTotal)}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 5. Other Expenses & Sales */}
        <div>
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#525852]">
            <span>5. Expenses &amp; Sales</span>
            <span className="font-mono-num text-[#161A17]">
              {formatINR(inspector.totalExp)}
            </span>
          </div>
          {inspector.expenses.length === 0 && inspector.harvests.length === 0 ? (
            <p className="mt-1.5 text-xs text-[#767C75]">No expenses or sales.</p>
          ) : (
            <div className="mt-2 space-y-1.5 text-xs">
              {inspector.expenses.map((ex) => (
                <div
                  key={ex.id}
                  className="flex items-center justify-between rounded border border-[#E2DFD7] px-3 py-2"
                >
                  <span>
                    {EXPENSE_CATEGORY_LABELS[ex.category]}: {ex.description}
                  </span>
                  <span className="font-mono-num font-semibold">
                    {formatINR(ex.totalAmount)}
                  </span>
                </div>
              ))}
              {inspector.harvests.map((hs) => (
                <div
                  key={hs.id}
                  className="flex items-center justify-between rounded border border-[#D4E6DA] bg-[#F3FAF5] px-3 py-2 text-[#1F6E4A]"
                >
                  <span>Sale: {hs.cropType}</span>
                  <span className="font-mono-num font-bold">
                    +{formatINR(hs.totalRevenue)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
