"use client";

import { useMemo, useState } from "react";
import { Check, Copy, MessageSquareShare, X } from "lucide-react";
import { formatINR, formatNumberIN, formatReadableDate, EXPENSE_CATEGORY_LABELS } from "@/lib/format";
import type { FarmBootstrapData } from "@/lib/types";

interface WhatsAppModalProps {
  open: boolean;
  onClose: () => void;
  data: FarmBootstrapData;
  defaultDate: string;
}

export function WhatsAppModal({
  open,
  onClose,
  data,
  defaultDate,
}: WhatsAppModalProps) {
  const [selectedDate, setSelectedDate] = useState(defaultDate);
  const [copied, setCopied] = useState(false);

  const reportText = useMemo(() => {
    const dayAttendance = data.attendanceLogs.filter(
      (a) => a.logDate === selectedDate && (a.attendanceValue > 0 || a.pieceUnits > 0)
    );
    const totalWages = dayAttendance.reduce((sum, a) => sum + a.calculatedWage, 0);

    // Group workers by category
    const byCat = new Map<string, number>();
    for (const row of dayAttendance) {
      const catName = row.category?.name ?? "Worker";
      byCat.set(catName, (byCat.get(catName) ?? 0) + 1);
    }
    const catSummary =
      byCat.size > 0
        ? ` (${Array.from(byCat.entries())
            .map(([name, count]) => `${count} ${name}`)
            .join(", ")})`
        : "";

    const dayTasks = data.tasks.filter((t) => t.scheduledDate === selectedDate);
    const taskLines =
      dayTasks.length > 0
        ? dayTasks
            .map(
              (t) =>
                `  • ${t.title}${t.plot ? ` (${t.plot.name})` : ""} — ${t.status.replace("_", " ").toUpperCase()}`
            )
            .join("\n")
        : "  • No scheduled tasks logged";

    const dayFertilizers = data.fertilizerLogs.filter(
      (f) => f.appliedDate === selectedDate
    );
    const totalFertCost = dayFertilizers.reduce((sum, f) => sum + f.totalCost, 0);
    const fertLines =
      dayFertilizers.length > 0
        ? dayFertilizers
            .map((f) => {
              const itemsStr = f.items
                .map(
                  (it) =>
                    `${it.itemNameSnapshot} ${formatNumberIN(it.quantity)} ${it.unitSnapshot} @ ${formatINR(it.unitRateSnapshot)}/${it.unitSnapshot} (${formatINR(it.lineTotal)})`
                )
                .join(" + ");
              return `  • ${f.plot?.name ?? "Plot"}: ${itemsStr} = *${formatINR(f.totalCost)}*`;
            })
            .join("\n")
        : "  • None applied";

    const dayExpenses = data.expenses.filter((e) => e.expenseDate === selectedDate);
    const totalExpenseCost = dayExpenses.reduce((sum, e) => sum + e.totalAmount, 0);
    const expenseLines =
      dayExpenses.length > 0
        ? dayExpenses
            .map(
              (e) =>
                `  • ${EXPENSE_CATEGORY_LABELS[e.category] ?? e.category}: ${e.description} (${formatNumberIN(e.quantity)} × ${formatINR(e.unitRate)}) = *${formatINR(e.totalAmount)}* [${e.paymentMode.toUpperCase()}${e.receiptNote ? ` · ${e.receiptNote}` : ""}]`
            )
            .join("\n")
        : "  • None logged";

    const rain = data.rainLogs.find((r) => r.logDate === selectedDate);
    const rainLabel = rain
      ? `${rain.intensity === "none" ? "Clear (None)" : rain.intensity === "drizzle" ? "Light / Drizzle" : "Heavy Rain"}${
          rain.rainfallMm != null && rain.rainfallMm > 0 ? ` (${rain.rainfallMm} mm)` : ""
        }`
      : "Not logged";

    const totalDaySpend = totalWages + totalFertCost + totalExpenseCost;

    return [
      `*${data.farm.name} — 7:00 PM Daily Farm Report*`,
      `📅 *Date:* ${formatReadableDate(selectedDate)}`,
      `🌧️ *Weather:* ${rainLabel}`,
      ``,
      `👷 *Workers:* ${dayAttendance.length} present${catSummary} | *Wages:* ${formatINR(totalWages)}`,
      ``,
      `📋 *Work & Tasks:*`,
      taskLines,
      ``,
      `🌱 *Fertilizers & Inputs:* (${formatINR(totalFertCost)})`,
      fertLines,
      ``,
      `🧾 *Other Spend:* (${formatINR(totalExpenseCost)})`,
      expenseLines,
      ``,
      `💰 *Total Day Spend:* *${formatINR(totalDaySpend)}*`,
      `_Generated via V Farm OS_`,
    ].join("\n");
  }, [data, selectedDate]);

  if (!open) return null;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(reportText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
      <div className="card-ledger w-full max-w-2xl overflow-hidden bg-[#FFFFFF]">
        <div className="flex items-center justify-between border-b border-[#E2DFD7] bg-[#F1EFEA] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1F3A2E] text-white">
              <MessageSquareShare className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-editorial text-xl font-semibold text-[#161A17]">
                7:00 PM WhatsApp Summary
              </h2>
              <p className="text-xs text-[#525852]">
                Verified daily labor, rain, inputs & traceable spend digest
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#D6D2C8] bg-white text-[#525852] hover:text-[#161A17]"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-sm font-medium text-[#161A17]">
              <span>Report Date:</span>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="input-field !w-auto !py-1.5"
              />
            </label>
            <span className="rounded-md bg-[#FDF8EB] px-2.5 py-1 text-xs font-medium text-[#7D5C14] border border-[#E9D7A6]">
              WhatsApp Markdown Ready
            </span>
          </div>

          <pre className="max-h-[380px] overflow-y-auto whitespace-pre-wrap rounded-lg border border-[#E2DFD7] bg-[#F8F7F4] p-4 font-mono-num text-xs leading-relaxed text-[#161A17]">
            {reportText}
          </pre>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary min-h-[44px] px-4 text-sm"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="btn-primary flex min-h-[44px] items-center gap-2 px-5 text-sm"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4" />
                  Copied to Clipboard
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Copy WhatsApp Message
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
