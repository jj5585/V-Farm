"use client";

import { useMemo, useState, useTransition } from "react";
import {
  Check,
  CloudDrizzle,
  CloudRain,
  Plus,
  ReceiptIndianRupee,
  Sprout,
  Sun,
  Users,
  Wallet,
} from "lucide-react";
import { logAttendance, createWorkerAdvance } from "@/actions/labor";
import { upsertRainLog } from "@/actions/agronomy";
import { updateTaskStatus } from "@/actions/setup";
import { formatINR, formatReadableDate } from "@/lib/format";
import type { FarmBootstrapData, RainIntensity, TabKey, WorkerDTO } from "@/lib/types";

interface ManagerFieldConsoleProps {
  data: FarmBootstrapData;
  today: string;
  onNavigateTab: (tab: TabKey) => void;
  onOpenWhatsApp: () => void;
}

export function ManagerFieldConsole({
  data,
  today,
  onNavigateTab,
  onOpenWhatsApp,
}: ManagerFieldConsoleProps) {
  const managerUser =
    data.users.find((u) => u.role === "manager") ?? data.users[0];

  const [selectedDate, setSelectedDate] = useState(today);
  const [selectedPlotId, setSelectedPlotId] = useState(data.plots[0]?.id ?? "");
  const [pieceUnitsMap, setPieceUnitsMap] = useState<Record<string, string>>({});
  const [rainMm, setRainMm] = useState("");
  const [advWorkerId, setAdvWorkerId] = useState(data.workers[0]?.id ?? "");
  const [advAmount, setAdvAmount] = useState("");
  const [advNote, setAdvNote] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const currentRain = useMemo(
    () => data.rainLogs.find((r) => r.logDate === selectedDate),
    [data.rainLogs, selectedDate]
  );

  const dayAttendance = useMemo(
    () => data.attendanceLogs.filter((a) => a.logDate === selectedDate),
    [data.attendanceLogs, selectedDate]
  );

  const dayTasks = useMemo(
    () => data.tasks.filter((t) => t.scheduledDate === selectedDate),
    [data.tasks, selectedDate]
  );

  const activeWorkers = useMemo(
    () => data.workers.filter((w) => w.isActive),
    [data.workers]
  );

  const groupedWorkers = useMemo(() => {
    return data.workerCategories.map((cat) => ({
      category: cat,
      workers: activeWorkers.filter((w) => w.categoryId === cat.id),
    }));
  }, [data.workerCategories, activeWorkers]);

  function flash(msg: string) {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 2600);
  }

  function handleRainTap(intensity: RainIntensity) {
    startTransition(async () => {
      await upsertRainLog({
        logDate: selectedDate,
        intensity,
        rainfallMm: rainMm ? Number(rainMm) : intensity === "none" ? 0 : null,
      });
      flash(`Weather saved: ${intensity.toUpperCase()} for ${formatReadableDate(selectedDate)}`);
    });
  }

  function handleQuickAttendance(worker: WorkerDTO, value: number) {
    const isPiece = worker.category?.payType === "piece_rate";
    const units = isPiece ? Number(pieceUnitsMap[worker.id] || 50) : 0;

    startTransition(async () => {
      await logAttendance({
        workerId: worker.id,
        plotId: selectedPlotId || null,
        logDate: selectedDate,
        attendanceValue: value,
        pieceUnits: units,
      });
      flash(
        `Logged ${worker.name} (${
          isPiece ? `${units} ${worker.category?.unitLabel}` : value === 1 ? "Full Day" : "Half Day"
        })`
      );
    });
  }

  function handleQuickAdvance(e: React.FormEvent) {
    e.preventDefault();
    if (!advWorkerId || !advAmount) return;
    startTransition(async () => {
      await createWorkerAdvance({
        workerId: advWorkerId,
        amount: Number(advAmount),
        givenDate: selectedDate,
        notes: advNote || "Field cash advance",
      });
      setAdvAmount("");
      setAdvNote("");
      flash("Cash advance logged & Owner alerted");
    });
  }

  const dayWageTotal = dayAttendance.reduce((s, a) => s + a.calculatedWage, 0);

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* Manager Header Strip */}
      <section className="card-ledger bg-[#1F3A2E] p-5 text-white">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#E6D5A9]">
              Field Manager Console · Outdoor High-Contrast Mode
            </span>
            <h1 className="font-editorial mt-1 text-2xl font-semibold sm:text-3xl">
              {data.farm.name} — Daily Field Log
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="min-h-[48px] rounded-lg border border-white/25 bg-white/10 px-3 text-sm font-semibold text-white"
            />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2.5 border-t border-white/15 pt-4 text-center sm:text-left">
          <div>
            <div className="text-[11px] uppercase text-[#D5DDD8]">Workers Logged</div>
            <div className="font-mono-num text-xl font-bold">{dayAttendance.length}</div>
          </div>
          <div>
            <div className="text-[11px] uppercase text-[#D5DDD8]">Day Wages</div>
            <div className="font-mono-num text-xl font-bold">{formatINR(dayWageTotal)}</div>
          </div>
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={onOpenWhatsApp}
              className="min-h-[48px] w-full rounded-lg bg-[#C89B3C] px-3 text-xs font-bold text-[#161A17] hover:bg-[#D7AB4E] sm:w-auto"
            >
              Send 7 PM Report
            </button>
          </div>
        </div>
      </section>

      {feedback && (
        <div className="flex items-center gap-2 rounded-lg border border-[#1F6E4A] bg-[#E7F4EC] px-4 py-3 text-sm font-semibold text-[#1F6E4A]">
          <Check className="h-4 w-4 shrink-0" />
          {feedback}
        </div>
      )}

      {/* 1. One-Tap Rain Logger */}
      <section className="card-ledger p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-editorial text-xl font-semibold">
            1. Today&apos;s Weather &amp; Rain
          </h2>
          <span className="text-xs font-medium text-[#525852]">
            Current:{" "}
            <strong className="capitalize text-[#161A17]">
              {currentRain?.intensity ?? "Not logged"}
              {currentRain?.rainfallMm ? ` (${currentRain.rainfallMm} mm)` : ""}
            </strong>
          </span>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2.5">
          <button
            type="button"
            disabled={isPending}
            onClick={() => handleRainTap("none")}
            className={`flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
              currentRain?.intensity === "none"
                ? "border-[#1F3A2E] bg-[#1F3A2E] text-white"
                : "border-[#D6D2C8] bg-[#F8F7F4] text-[#161A17] hover:bg-[#F1EFEA]"
            }`}
          >
            <Sun className="h-5 w-5" />
            Clear (None)
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={() => handleRainTap("drizzle")}
            className={`flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
              currentRain?.intensity === "drizzle"
                ? "border-[#1D4ED8] bg-[#DBEAFE] text-[#1E3A8A]"
                : "border-[#D6D2C8] bg-[#F8F7F4] text-[#161A17] hover:bg-[#EFF6FF]"
            }`}
          >
            <CloudDrizzle className="h-5 w-5" />
            Drizzle
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={() => handleRainTap("heavy")}
            className={`flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
              currentRain?.intensity === "heavy"
                ? "border-[#1E3A8A] bg-[#1E3A8A] text-white"
                : "border-[#D6D2C8] bg-[#F8F7F4] text-[#161A17] hover:bg-[#DBEAFE]"
            }`}
          >
            <CloudRain className="h-5 w-5" />
            Heavy Rain
          </button>
        </div>

        <div className="mt-3 flex items-center gap-2">
          <input
            type="number"
            step="0.5"
            placeholder="Optional mm (e.g. 14.5)"
            value={rainMm}
            onChange={(e) => setRainMm(e.target.value)}
            className="input-field !min-h-[48px]"
          />
          <button
            type="button"
            onClick={() => onNavigateTab("rain")}
            className="btn-secondary min-h-[48px] shrink-0 px-4 text-xs"
          >
            Rain Calendar
          </button>
        </div>
      </section>

      {/* 2. Scheduled Tasks Check-Off */}
      <section className="card-ledger p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-editorial text-xl font-semibold">
            2. Tasks for {formatReadableDate(selectedDate)}
          </h2>
          <button
            type="button"
            onClick={() => onNavigateTab("setup")}
            className="text-xs font-semibold text-[#1F3A2E] underline"
          >
            All Tasks
          </button>
        </div>
        <div className="mt-3 space-y-2.5">
          {dayTasks.length === 0 ? (
            <p className="rounded-lg border border-dashed border-[#D6D2C8] p-4 text-center text-xs text-[#525852]">
              No scheduled tasks for this date.
            </p>
          ) : (
            dayTasks.map((task) => {
              const isDone = task.status === "completed";
              return (
                <button
                  key={task.id}
                  type="button"
                  disabled={isPending}
                  onClick={() =>
                    startTransition(async () => {
                      await updateTaskStatus({
                        id: task.id,
                        status: isDone ? "in_progress" : "completed",
                      });
                    })
                  }
                  className={`flex min-h-[54px] w-full items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left transition-colors ${
                    isDone
                      ? "border-[#1F6E4A] bg-[#E7F4EC]"
                      : "border-[#D6D2C8] bg-white hover:bg-[#F8F7F4]"
                  }`}
                >
                  <div>
                    <div className="text-sm font-semibold text-[#161A17]">
                      {task.title}
                    </div>
                    <div className="text-xs text-[#525852]">
                      {task.plot?.name ?? "Estate-wide"} · Status:{" "}
                      <span className="capitalize">{task.status.replace("_", " ")}</span>
                    </div>
                  </div>
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                      isDone
                        ? "border-[#1F6E4A] bg-[#1F6E4A] text-white"
                        : "border-[#CCC7BC] bg-[#F8F7F4] text-transparent"
                    }`}
                  >
                    <Check className="h-5 w-5" />
                  </div>
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* 3. Fast Tap Attendance (Grouped by Pay Tier) */}
      <section className="card-ledger p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-editorial text-xl font-semibold">
              3. Quick Attendance &amp; Work Log
            </h2>
            <p className="text-xs text-[#525852]">
              Tap Full / Half Day or enter piece-rate units. Rate is snapshotted automatically.
            </p>
          </div>
          <select
            value={selectedPlotId}
            onChange={(e) => setSelectedPlotId(e.target.value)}
            className="input-field !min-h-[48px] !w-auto min-w-[200px] font-semibold"
          >
            {data.plots.map((p) => (
              <option key={p.id} value={p.id}>
                Plot: {p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4 space-y-5">
          {groupedWorkers.map(({ category, workers }) => {
            if (workers.length === 0) return null;
            return (
              <div key={category.id} className="space-y-2.5">
                <div className="flex items-center justify-between border-b border-[#E2DFD7] pb-1.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#1F3A2E]">
                    {category.name}
                  </span>
                  <span className="font-mono-num text-xs font-semibold text-[#525852]">
                    {formatINR(category.defaultRate)}/{category.unitLabel}
                  </span>
                </div>

                <div className="space-y-2">
                  {workers.map((w) => {
                    const existingLogs = dayAttendance.filter(
                      (a) => a.workerId === w.id
                    );
                    const effRate = w.customRateOverride ?? category.defaultRate;

                    return (
                      <div
                        key={w.id}
                        className="flex flex-col justify-between gap-3 rounded-lg border border-[#E2DFD7] bg-[#F8F7F4] p-3.5 sm:flex-row sm:items-center"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-[#161A17]">
                              {w.name}
                            </span>
                            {existingLogs.length > 0 && (
                              <span className="rounded bg-[#E7F4EC] px-2 py-0.5 text-[11px] font-bold text-[#1F6E4A]">
                                Logged ({formatINR(existingLogs.reduce((s, l) => s + l.calculatedWage, 0))})
                              </span>
                            )}
                          </div>
                          <div className="font-mono-num text-xs text-[#525852]">
                            Rate: {formatINR(effRate)}/{category.unitLabel}
                            {w.customRateOverride ? " (Custom)" : ""}
                          </div>
                        </div>

                        {category.payType === "piece_rate" ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min="1"
                              placeholder={`Qty (${category.unitLabel})`}
                              value={pieceUnitsMap[w.id] ?? "50"}
                              onChange={(e) =>
                                setPieceUnitsMap((prev) => ({
                                  ...prev,
                                  [w.id]: e.target.value,
                                }))
                              }
                              className="input-field !min-h-[48px] !w-28 font-mono-num"
                            />
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleQuickAttendance(w, 1.0)}
                              className="btn-primary min-h-[48px] px-4 text-xs"
                            >
                              Log {category.unitLabel}
                            </button>
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 gap-2 sm:flex">
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleQuickAttendance(w, 1.0)}
                              className="btn-primary min-h-[48px] px-4 text-xs"
                            >
                              Full Day (1.0)
                            </button>
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleQuickAttendance(w, 0.5)}
                              className="btn-secondary min-h-[48px] px-4 text-xs"
                            >
                              Half (0.5)
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Quick Field Shortcuts + Mid-Week Advance */}
      <section className="grid gap-4 sm:grid-cols-2">
        <div className="card-ledger p-5">
          <h2 className="font-editorial text-lg font-semibold">
            4. Quick Field Modules
          </h2>
          <p className="mt-1 text-xs text-[#525852]">
            Log fertilizer presets, shop bills, or create new worker pay tiers.
          </p>
          <div className="mt-4 grid gap-2.5">
            <button
              type="button"
              onClick={() => onNavigateTab("fertilizers")}
              className="btn-secondary flex min-h-[50px] items-center justify-between px-4 text-sm"
            >
              <span className="flex items-center gap-2">
                <Sprout className="h-4 w-4 text-[#1F3A2E]" />
                Log Fertilizer Preset / Input
              </span>
              <Plus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab("ledger")}
              className="btn-secondary flex min-h-[50px] items-center justify-between px-4 text-sm"
            >
              <span className="flex items-center gap-2">
                <ReceiptIndianRupee className="h-4 w-4 text-[#1F3A2E]" />
                Log Diesel, Repair or Harvest
              </span>
              <Plus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab("setup")}
              className="btn-secondary flex min-h-[50px] items-center justify-between px-4 text-sm"
            >
              <span className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[#1F3A2E]" />
                Create Worker Pay Category
              </span>
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>

        <form onSubmit={handleQuickAdvance} className="card-ledger p-5">
          <div className="flex items-center gap-2">
            <Wallet className="h-4 w-4 text-[#C89B3C]" />
            <h2 className="font-editorial text-lg font-semibold">
              5. Log Cash Advance
            </h2>
          </div>
          <div className="mt-3 space-y-2.5">
            <select
              value={advWorkerId}
              onChange={(e) => setAdvWorkerId(e.target.value)}
              className="input-field !min-h-[48px]"
            >
              {activeWorkers.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({w.category?.name})
                </option>
              ))}
            </select>
            <input
              type="number"
              required
              min="1"
              placeholder="Amount in ₹ (e.g. 500)"
              value={advAmount}
              onChange={(e) => setAdvAmount(e.target.value)}
              className="input-field !min-h-[48px] font-mono-num"
            />
            <input
              type="text"
              placeholder="Note (e.g. Medical advance)"
              value={advNote}
              onChange={(e) => setAdvNote(e.target.value)}
              className="input-field !min-h-[48px]"
            />
            <button
              type="submit"
              disabled={isPending}
              className="btn-primary min-h-[50px] w-full text-sm"
            >
              Save Cash Advance
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
