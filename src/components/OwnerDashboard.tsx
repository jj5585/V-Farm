"use client";

import { useMemo, useState, useTransition } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ClipboardList,
  Droplets,
  IndianRupee,
  Layers,
  ShieldAlert,
  Sprout,
  Users,
  X,
} from "lucide-react";
import { toggleHarvestVerification } from "@/actions/finance";
import {
  EXPENSE_CATEGORY_LABELS,
  formatINR,
  formatNumberIN,
  formatReadableDate,
} from "@/lib/format";
import type { FarmBootstrapData, TabKey } from "@/lib/types";

interface OwnerDashboardProps {
  data: FarmBootstrapData;
  today: string;
  onNavigateTab: (tab: TabKey) => void;
  onOpenWhatsApp: () => void;
}

interface PlotLedgerRow {
  plotId: string | null;
  plotName: string;
  cropType: string;
  areaAcres: number;
  revenue: number;
  laborCost: number;
  fertilizerCost: number;
  expenseCost: number;
  totalSpend: number;
  netPnl: number;
}

export function OwnerDashboard({
  data,
  today,
  onNavigateTab,
  onOpenWhatsApp,
}: OwnerDashboardProps) {
  const [drillPlotId, setDrillPlotId] = useState<string | null | undefined>(undefined);
  const [isPending, startTransition] = useTransition();

  const ownerUser = data.users.find((u) => u.role === "owner") ?? data.users[0];

  const metrics = useMemo(() => {
    const totalRevenue = data.harvestSales.reduce((s, h) => s + h.totalRevenue, 0);
    const totalLabor = data.attendanceLogs.reduce((s, a) => s + a.calculatedWage, 0);
    const totalFertilizer = data.fertilizerLogs.reduce((s, f) => s + f.totalCost, 0);
    const totalOtherExpenses = data.expenses.reduce((s, e) => s + e.totalAmount, 0);
    const totalSpend = totalLabor + totalFertilizer + totalOtherExpenses;
    const netProfit = totalRevenue - totalSpend;

    const unpaidWages = data.attendanceLogs
      .filter((a) => a.payrollStatus === "unpaid")
      .reduce((s, a) => s + a.calculatedWage, 0);
    const openAdvances = data.advances
      .filter((adv) => !adv.isSettled)
      .reduce((s, adv) => s + adv.amount, 0);
    const netPendingPayroll = unpaidWages - openAdvances;

    const pendingHarvests = data.harvestSales.filter((h) => !h.isVerifiedByOwner);
    const lowStockItems = data.inputItems.filter(
      (i) => i.currentStock <= i.lowStockThreshold
    );

    const todayWages = data.attendanceLogs
      .filter((a) => a.logDate === today)
      .reduce((s, a) => s + a.calculatedWage, 0);
    const todayRain = data.rainLogs.find((r) => r.logDate === today);

    // Per-plot breakdown + Farm-Wide Overhead
    const plotRows: PlotLedgerRow[] = data.plots.map((plot) => {
      const revenue = data.harvestSales
        .filter((h) => h.plotId === plot.id)
        .reduce((s, h) => s + h.totalRevenue, 0);
      const laborCost = data.attendanceLogs
        .filter((a) => a.plotId === plot.id)
        .reduce((s, a) => s + a.calculatedWage, 0);
      const fertilizerCost = data.fertilizerLogs
        .filter((f) => f.plotId === plot.id)
        .reduce((s, f) => s + f.totalCost, 0);
      const expenseCost = data.expenses
        .filter((e) => e.plotId === plot.id)
        .reduce((s, e) => s + e.totalAmount, 0);
      const spend = laborCost + fertilizerCost + expenseCost;
      return {
        plotId: plot.id,
        plotName: plot.name,
        cropType: plot.cropType,
        areaAcres: plot.areaAcres,
        revenue,
        laborCost,
        fertilizerCost,
        expenseCost,
        totalSpend: spend,
        netPnl: revenue - spend,
      };
    });

    // Unassigned / Farm-wide overhead
    const overheadLabor = data.attendanceLogs
      .filter((a) => !a.plotId)
      .reduce((s, a) => s + a.calculatedWage, 0);
    const overheadExpenses = data.expenses
      .filter((e) => !e.plotId)
      .reduce((s, e) => s + e.totalAmount, 0);

    if (overheadLabor > 0 || overheadExpenses > 0) {
      const spend = overheadLabor + overheadExpenses;
      plotRows.push({
        plotId: null,
        plotName: "Farm-Wide Overhead",
        cropType: "Shared Estate Operations",
        areaAcres: data.farm.totalAreaAcres,
        revenue: 0,
        laborCost: overheadLabor,
        fertilizerCost: 0,
        expenseCost: overheadExpenses,
        totalSpend: spend,
        netPnl: -spend,
      });
    }

    return {
      totalRevenue,
      totalLabor,
      totalFertilizer,
      totalOtherExpenses,
      totalSpend,
      netProfit,
      netPendingPayroll,
      unpaidWages,
      openAdvances,
      pendingHarvests,
      lowStockItems,
      todayWages,
      todayRain,
      plotRows,
    };
  }, [data, today]);

  const drillDetails = useMemo(() => {
    if (drillPlotId === undefined) return null;
    const isOverhead = drillPlotId === null;
    const plotName = isOverhead
      ? "Farm-Wide Overhead"
      : data.plots.find((p) => p.id === drillPlotId)?.name ?? "Plot";

    const labor = data.attendanceLogs.filter((a) =>
      isOverhead ? !a.plotId : a.plotId === drillPlotId
    );
    const fertilizers = isOverhead
      ? []
      : data.fertilizerLogs.filter((f) => f.plotId === drillPlotId);
    const expenses = data.expenses.filter((e) =>
      isOverhead ? !e.plotId : e.plotId === drillPlotId
    );
    const harvests = isOverhead
      ? []
      : data.harvestSales.filter((h) => h.plotId === drillPlotId);

    return { plotName, labor, fertilizers, expenses, harvests };
  }, [data, drillPlotId]);

  function handleVerifySale(saleId: string) {
    startTransition(async () => {
      await toggleHarvestVerification({
        id: saleId,
        verified: true,
      });
    });
  }

  return (
    <div className="space-y-6">
      {/* Editorial Estate Header Strip */}
      <section className="card-ledger overflow-hidden">
        <div className="grid gap-6 bg-[#1F3A2E] p-6 text-white md:grid-cols-12 md:items-center">
          <div className="md:col-span-7">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium uppercase tracking-wider text-[#E6D5A9]">
              <span>Owner Executive Ledger</span>
              <span>•</span>
              <span>{data.farm.location}</span>
              <span>•</span>
              <span>{data.farm.totalAreaAcres} Acres</span>
            </div>
            <h1 className="font-editorial mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
              {data.farm.name}
            </h1>
            <p className="mt-1.5 text-sm text-[#D5DDD8]">
              Primary Crops: {data.farm.primaryCrops} · Today&apos;s Field Spend:{" "}
              <span className="font-mono-num font-semibold text-white">
                {formatINR(metrics.todayWages)}
              </span>{" "}
              labor · Rain:{" "}
              <span className="font-semibold text-white capitalize">
                {metrics.todayRain?.intensity ?? "Not logged"}
                {metrics.todayRain?.rainfallMm
                  ? ` (${metrics.todayRain.rainfallMm} mm)`
                  : ""}
              </span>
            </p>
          </div>

          <div className="flex flex-col justify-between gap-3 rounded-lg border border-white/15 bg-white/10 p-4 md:col-span-5">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-[#D5DDD8]">
                Net Estate P&amp;L (Live)
              </span>
              <span className="rounded bg-[#C89B3C]/20 px-2 py-0.5 text-[11px] font-semibold text-[#F6DF9F]">
                100% Traceable
              </span>
            </div>
            <div className="font-mono-num text-3xl font-bold tracking-tight text-white">
              {formatINR(metrics.netProfit)}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-2.5 text-xs text-[#D5DDD8]">
              <span>
                Rev {formatINR(metrics.totalRevenue)} − Spend{" "}
                {formatINR(metrics.totalSpend)}
              </span>
              <button
                type="button"
                onClick={onOpenWhatsApp}
                className="inline-flex items-center gap-1 rounded bg-[#C89B3C] px-2.5 py-1 text-xs font-semibold text-[#161A17] hover:bg-[#D5AA4D]"
              >
                7:00 PM WhatsApp Digest
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 4 Core KPI Tiles */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card-ledger p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#525852]">
            <span>Harvest Revenue</span>
            <IndianRupee className="h-4 w-4 text-[#1F6E4A]" />
          </div>
          <div className="font-mono-num mt-2.5 text-2xl font-bold text-[#161A17]">
            {formatINR(metrics.totalRevenue)}
          </div>
          <div className="mt-2 text-xs text-[#525852]">
            {data.harvestSales.length} sales logged ·{" "}
            <span
              className={
                metrics.pendingHarvests.length > 0
                  ? "font-semibold text-[#B44332]"
                  : "text-[#1F6E4A]"
              }
            >
              {metrics.pendingHarvests.length} pending verify
            </span>
          </div>
        </div>

        <div className="card-ledger p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#525852]">
            <span>Total Spend (3 Pillars)</span>
            <Layers className="h-4 w-4 text-[#1F3A2E]" />
          </div>
          <div className="font-mono-num mt-2.5 text-2xl font-bold text-[#161A17]">
            {formatINR(metrics.totalSpend)}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-2 text-xs text-[#525852]">
            <span>Labor {formatINR(metrics.totalLabor)}</span>
            <span>·</span>
            <span>Inputs {formatINR(metrics.totalFertilizer)}</span>
            <span>·</span>
            <span>Ops {formatINR(metrics.totalOtherExpenses)}</span>
          </div>
        </div>

        <div className="card-ledger p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#525852]">
            <span>Pending Weekly Payroll</span>
            <Users className="h-4 w-4 text-[#C89B3C]" />
          </div>
          <div className="font-mono-num mt-2.5 text-2xl font-bold text-[#161A17]">
            {formatINR(metrics.netPendingPayroll)}
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-[#525852]">
            <span>
              Gross {formatINR(metrics.unpaidWages)} − Adv{" "}
              {formatINR(metrics.openAdvances)}
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab("attendance")}
              className="font-semibold text-[#1F3A2E] underline underline-offset-2"
            >
              Settle
            </button>
          </div>
        </div>

        <div className="card-ledger p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#525852]">
            <span>Store &amp; Weather Watch</span>
            <Sprout className="h-4 w-4 text-[#1F3A2E]" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span
              className={`font-mono-num text-2xl font-bold ${
                metrics.lowStockItems.length > 0
                  ? "text-[#B44332]"
                  : "text-[#1F6E4A]"
              }`}
            >
              {metrics.lowStockItems.length}
            </span>
            <span className="text-sm font-medium text-[#525852]">
              low-stock inputs
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-[#525852]">
            <span>
              {metrics.lowStockItems.length > 0
                ? metrics.lowStockItems.map((i) => i.name).join(", ")
                : "All store stock healthy"}
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab("fertilizers")}
              className="shrink-0 font-semibold text-[#1F3A2E] underline underline-offset-2"
            >
              Store
            </button>
          </div>
        </div>
      </section>

      {/* Plot-by-Plot Live P&L Table */}
      <section className="card-ledger overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2DFD7] px-5 py-4">
          <div>
            <h2 className="font-editorial text-xl font-semibold text-[#161A17]">
              Plot-Level Profit &amp; Loss Ledger
            </h2>
            <p className="text-xs text-[#525852]">
              Click any plot row to inspect itemized attendance wages, fertilizer rate snapshots, and receipts.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab("ledger")}
            className="btn-secondary min-h-[40px] px-3.5 text-xs"
          >
            Log Expense / Sale
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-[#E2DFD7] bg-[#F1EFEA] text-xs font-semibold uppercase tracking-wider text-[#525852]">
              <tr>
                <th className="px-5 py-3">Plot / Block</th>
                <th className="px-4 py-3 text-right">Area</th>
                <th className="px-4 py-3 text-right">Harvest Rev</th>
                <th className="px-4 py-3 text-right">Labor</th>
                <th className="px-4 py-3 text-right">Fertilizers</th>
                <th className="px-4 py-3 text-right">Other Ops</th>
                <th className="px-4 py-3 text-right">Total Spend</th>
                <th className="px-5 py-3 text-right">Net P&amp;L</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2DFD7]">
              {metrics.plotRows.map((row) => {
                const isSelected = drillPlotId === row.plotId;
                return (
                  <tr
                    key={row.plotId ?? "overhead"}
                    onClick={() =>
                      setDrillPlotId(isSelected ? undefined : row.plotId)
                    }
                    className={`cursor-pointer transition-colors ${
                      isSelected ? "bg-[#FDF8EB]" : "hover:bg-[#F8F7F4]"
                    }`}
                  >
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-[#161A17]">
                        {row.plotName}
                      </div>
                      <div className="text-xs text-[#525852]">{row.cropType}</div>
                    </td>
                    <td className="font-mono-num px-4 py-3.5 text-right text-xs text-[#525852]">
                      {row.areaAcres} ac
                    </td>
                    <td className="font-mono-num px-4 py-3.5 text-right font-medium text-[#1F6E4A]">
                      {formatINR(row.revenue)}
                    </td>
                    <td className="font-mono-num px-4 py-3.5 text-right text-[#161A17]">
                      {formatINR(row.laborCost)}
                    </td>
                    <td className="font-mono-num px-4 py-3.5 text-right text-[#161A17]">
                      {formatINR(row.fertilizerCost)}
                    </td>
                    <td className="font-mono-num px-4 py-3.5 text-right text-[#161A17]">
                      {formatINR(row.expenseCost)}
                    </td>
                    <td className="font-mono-num px-4 py-3.5 text-right font-semibold text-[#161A17]">
                      {formatINR(row.totalSpend)}
                    </td>
                    <td
                      className={`font-mono-num px-5 py-3.5 text-right font-bold ${
                        row.netPnl >= 0 ? "text-[#1F6E4A]" : "text-[#B44332]"
                      }`}
                    >
                      {formatINR(row.netPnl)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Drill-Down Traceability Drawer */}
        {drillDetails && (
          <div className="border-t border-[#D6D2C8] bg-[#FAF9F6] p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="font-editorial text-lg font-semibold text-[#1F3A2E]">
                  Traceability Drill-Down: {drillDetails.plotName}
                </h3>
                <p className="text-xs text-[#525852]">
                  Every rupee linked to this unit with rate snapshots and audit attribution
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrillPlotId(undefined)}
                className="btn-secondary flex min-h-[36px] items-center gap-1 px-3 text-xs"
              >
                <X className="h-3.5 w-3.5" /> Close
              </button>
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              {/* Fertilizers */}
              <div className="rounded-lg border border-[#E2DFD7] bg-white p-4">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#525852]">
                  Fertilizer Applications ({drillDetails.fertilizers.length})
                </h4>
                <div className="mt-3 space-y-2.5">
                  {drillDetails.fertilizers.length === 0 ? (
                    <p className="text-xs text-[#767C75]">No applications logged.</p>
                  ) : (
                    drillDetails.fertilizers.map((f) => (
                      <div
                        key={f.id}
                        className="border-b border-[#F1EFEA] pb-2 last:border-none last:pb-0"
                      >
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span>{formatReadableDate(f.appliedDate)}</span>
                          <span className="font-mono-num text-[#161A17]">
                            {formatINR(f.totalCost)}
                          </span>
                        </div>
                        <ul className="mt-1 space-y-0.5 text-[11px] text-[#525852]">
                          {f.items.map((it) => (
                            <li key={it.id} className="font-mono-num">
                              {it.itemNameSnapshot}: {formatNumberIN(it.quantity)}{" "}
                              {it.unitSnapshot} × {formatINR(it.unitRateSnapshot)} ={" "}
                              {formatINR(it.lineTotal)}
                            </li>
                          ))}
                        </ul>
                        {f.receiptNote && (
                          <div className="mt-1 text-[11px] text-[#7D5C14]">
                            Bill: {f.receiptNote} · By {f.loggedBy?.name}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Other Expenses */}
              <div className="rounded-lg border border-[#E2DFD7] bg-white p-4">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#525852]">
                  Operational Expenses ({drillDetails.expenses.length})
                </h4>
                <div className="mt-3 space-y-2.5">
                  {drillDetails.expenses.length === 0 ? (
                    <p className="text-xs text-[#767C75]">No other expenses logged.</p>
                  ) : (
                    drillDetails.expenses.map((ex) => (
                      <div
                        key={ex.id}
                        className="border-b border-[#F1EFEA] pb-2 last:border-none last:pb-0"
                      >
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span>{EXPENSE_CATEGORY_LABELS[ex.category]}</span>
                          <span className="font-mono-num">{formatINR(ex.totalAmount)}</span>
                        </div>
                        <p className="text-xs text-[#525852]">{ex.description}</p>
                        <div className="mt-0.5 text-[11px] text-[#767C75]">
                          {formatReadableDate(ex.expenseDate)} · {ex.paymentMode.toUpperCase()} · Logged by {ex.loggedBy?.name}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Labor & Harvest */}
              <div className="rounded-lg border border-[#E2DFD7] bg-white p-4">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#525852]">
                  Labor &amp; Harvests
                </h4>
                <div className="mt-3 space-y-2.5">
                  <div className="rounded bg-[#F8F7F4] p-2.5 text-xs">
                    <div className="font-semibold text-[#161A17]">
                      {drillDetails.labor.length} Attendance Entries
                    </div>
                    <div className="font-mono-num mt-0.5 text-[#525852]">
                      Total Labor:{" "}
                      {formatINR(
                        drillDetails.labor.reduce((s, l) => s + l.calculatedWage, 0)
                      )}
                    </div>
                  </div>
                  {drillDetails.harvests.map((hs) => (
                    <div
                      key={hs.id}
                      className="rounded border border-[#D4E6DA] bg-[#F3FAF5] p-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between font-semibold text-[#1F6E4A]">
                        <span>{hs.cropType}</span>
                        <span className="font-mono-num">
                          +{formatINR(hs.totalRevenue)}
                        </span>
                      </div>
                      <div className="mt-0.5 font-mono-num text-[11px] text-[#525852]">
                        {formatNumberIN(hs.quantitySold)} {hs.unit} @{" "}
                        {formatINR(hs.saleRatePerUnit)}/{hs.unit} · {hs.buyerName}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Bottom Grid: Pending Verifications & Manager Audit Feed */}
      <section className="grid gap-6 lg:grid-cols-12">
        {/* Pending Harvest Verifications + Upcoming Tasks */}
        <div className="space-y-6 lg:col-span-6">
          <div className="card-ledger p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#1F3A2E]" />
                <h2 className="font-editorial text-lg font-semibold">
                  Harvest Verification Queue
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab("ledger")}
                className="text-xs font-semibold text-[#1F3A2E] underline underline-offset-2"
              >
                All Sales
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {metrics.pendingHarvests.length === 0 ? (
                <p className="rounded-lg border border-dashed border-[#D6D2C8] p-4 text-center text-xs text-[#525852]">
                  All logged harvest sales have been verified by the Owner.
                </p>
              ) : (
                metrics.pendingHarvests.map((sale) => (
                  <div
                    key={sale.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E9D7A6] bg-[#FDF8EB] p-3.5"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#161A17]">
                          {sale.cropType}
                        </span>
                        <span className="rounded bg-white px-1.5 py-0.5 text-[11px] font-medium text-[#7D5C14]">
                          {sale.plot?.name}
                        </span>
                      </div>
                      <p className="font-mono-num mt-1 text-xs text-[#525852]">
                        {formatNumberIN(sale.quantitySold)} {sale.unit} @{" "}
                        {formatINR(sale.saleRatePerUnit)} ={" "}
                        <strong className="text-[#161A17]">
                          {formatINR(sale.totalRevenue)}
                        </strong>{" "}
                        · {sale.buyerName ?? "Direct Buyer"}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleVerifySale(sale.id)}
                      className="btn-primary min-h-[40px] px-3.5 text-xs"
                    >
                      Verify Sale
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="card-ledger p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ClipboardList className="h-4 w-4 text-[#1F3A2E]" />
                <h2 className="font-editorial text-lg font-semibold">
                  Active Estate Schedule
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab("setup")}
                className="text-xs font-semibold text-[#1F3A2E] underline underline-offset-2"
              >
                Manage Tasks
              </button>
            </div>
            <div className="mt-3 divide-y divide-[#F1EFEA]">
              {data.tasks.slice(0, 5).map((task) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between gap-3 py-2.5 text-sm"
                >
                  <div>
                    <div className="font-medium text-[#161A17]">{task.title}</div>
                    <div className="text-xs text-[#525852]">
                      {formatReadableDate(task.scheduledDate)} ·{" "}
                      {task.plot?.name ?? "Estate-wide"}
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                      task.status === "completed"
                        ? "bg-[#E7F4EC] text-[#1F6E4A]"
                        : task.status === "in_progress"
                        ? "bg-[#FDF8EB] text-[#7D5C14]"
                        : "bg-[#F1EFEA] text-[#525852]"
                    }`}
                  >
                    {task.status.replace("_", " ")}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Owner Transparency Feed (Manager Audit Trail) */}
        <div className="card-ledger p-5 lg:col-span-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-[#C89B3C]" />
              <h2 className="font-editorial text-lg font-semibold">
                Transparency &amp; Audit Feed
              </h2>
            </div>
            <span className="text-xs text-[#525852]">
              Manager rate edits, tiers &amp; payouts
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {data.auditEvents.slice(0, 8).map((ev) => (
              <div
                key={ev.id}
                className="flex items-start gap-3 rounded-lg border border-[#E2DFD7] bg-[#F8F7F4] p-3"
              >
                <div
                  className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-xs font-bold ${
                    ev.actorRole === "manager"
                      ? "bg-[#FDF8EB] text-[#7D5C14] border border-[#E9D7A6]"
                      : "bg-[#E7F4EC] text-[#1F6E4A]"
                  }`}
                >
                  {ev.actorRole === "manager" ? "M" : "O"}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-[#161A17]">{ev.summary}</p>
                  <p className="mt-0.5 text-xs text-[#525852]">
                    {ev.actor?.name ?? ev.actorRole} ·{" "}
                    {new Date(ev.createdAt).toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {metrics.lowStockItems.length > 0 && (
            <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-[#EFC7C1] bg-[#FDF2F0] p-3.5 text-xs text-[#B44332]">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  <strong>Low Input Stock:</strong>{" "}
                  {metrics.lowStockItems
                    .map((i) => `${i.name} (${i.currentStock} ${i.unit} left)`)
                    .join(", ")}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab("fertilizers")}
                className="shrink-0 font-semibold underline"
              >
                Restock
              </button>
            </div>
          )}

          <div className="mt-4 flex items-center justify-between rounded-lg border border-[#E2DFD7] bg-white p-3 text-xs text-[#525852]">
            <span className="flex items-center gap-1.5">
              <Droplets className="h-4 w-4 text-[#2563EB]" />
              14-day rain correlation &amp; daily inspector available in Rain Calendar
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab("rain")}
              className="font-semibold text-[#1F3A2E] underline"
            >
              Open Calendar
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
