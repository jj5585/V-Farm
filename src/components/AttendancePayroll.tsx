"use client";

import { useMemo, useState, useTransition } from "react";
import {
  CheckCircle2,
  Lock,
  Plus,
  Trash2,
  Users,
  Wallet,
} from "lucide-react";
import {
  createWorkerAdvance,
  deleteAttendanceLog,
  deleteWorkerAdvance,
  logAttendance,
  settleAllPendingPayroll,
  settleWorkerPayroll,
} from "@/actions/labor";
import { formatINR, formatNumberIN, formatReadableDate } from "@/lib/format";
import type { FarmBootstrapData, Role } from "@/lib/types";

interface AttendancePayrollProps {
  data: FarmBootstrapData;
  today: string;
  role: Role;
}

export function AttendancePayroll({ data, today, role }: AttendancePayrollProps) {
  const activeActor =
    data.users.find((u) => u.role === role) ?? data.users[0];
  const ownerUser = data.users.find((u) => u.role === "owner") ?? data.users[0];

  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Attendance form state
  const [workerId, setWorkerId] = useState(data.workers[0]?.id ?? "");
  const [categoryOverrideId, setCategoryOverrideId] = useState("");
  const [plotId, setPlotId] = useState(data.plots[0]?.id ?? "");
  const [logDate, setLogDate] = useState(today);
  const [attendanceValue, setAttendanceValue] = useState<number>(1.0);
  const [pieceUnits, setPieceUnits] = useState("60");
  const [overtimeAmount, setOvertimeAmount] = useState("0");
  const [notes, setNotes] = useState("");

  // Advance form state
  const [advWorkerId, setAdvWorkerId] = useState(data.workers[0]?.id ?? "");
  const [advAmount, setAdvAmount] = useState("");
  const [advDate, setAdvDate] = useState(today);
  const [advNotes, setAdvNotes] = useState("");

  const selectedWorker = useMemo(
    () => data.workers.find((w) => w.id === workerId),
    [data.workers, workerId]
  );

  const effectiveCategory = useMemo(() => {
    const cid = categoryOverrideId || selectedWorker?.categoryId;
    return data.workerCategories.find((c) => c.id === cid);
  }, [data.workerCategories, categoryOverrideId, selectedWorker]);

  const effectiveRatePreview = useMemo(() => {
    if (!effectiveCategory || !selectedWorker) return 0;
    if (
      (!categoryOverrideId || categoryOverrideId === selectedWorker.categoryId) &&
      selectedWorker.customRateOverride != null
    ) {
      return selectedWorker.customRateOverride;
    }
    return effectiveCategory.defaultRate;
  }, [effectiveCategory, selectedWorker, categoryOverrideId]);

  const estimatedWage = useMemo(() => {
    const ot = Number(overtimeAmount) || 0;
    if (effectiveCategory?.payType === "piece_rate") {
      return (Number(pieceUnits) || 0) * effectiveRatePreview + ot;
    }
    return attendanceValue * effectiveRatePreview + ot;
  }, [effectiveCategory, pieceUnits, effectiveRatePreview, attendanceValue, overtimeAmount]);

  // Worker-by-worker unsettled payroll calculation
  const payrollRows = useMemo(() => {
    return data.workers
      .map((w) => {
        const unpaidLogs = data.attendanceLogs.filter(
          (l) => l.workerId === w.id && l.payrollStatus === "unpaid"
        );
        const openAdvances = data.advances.filter(
          (a) => a.workerId === w.id && !a.isSettled
        );
        const grossWages = unpaidLogs.reduce((s, l) => s + l.calculatedWage, 0);
        const advancesDeducted = openAdvances.reduce((s, a) => s + a.amount, 0);
        const netPayable = grossWages - advancesDeducted;
        return {
          worker: w,
          unpaidCount: unpaidLogs.length,
          openAdvCount: openAdvances.length,
          grossWages,
          advancesDeducted,
          netPayable,
        };
      })
      .filter((r) => r.unpaidCount > 0 || r.openAdvCount > 0);
  }, [data.workers, data.attendanceLogs, data.advances]);

  const totalPendingNet = payrollRows.reduce((s, r) => s + r.netPayable, 0);

  function runSafe(fn: () => Promise<void>) {
    setErrorMsg(null);
    startTransition(async () => {
      try {
        await fn();
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Operation failed");
      }
    });
  }

  function handleAttendanceSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!workerId) return;
    runSafe(async () => {
      await logAttendance({
        workerId,
        categoryId: categoryOverrideId || undefined,
        plotId: plotId || null,
        logDate,
        attendanceValue,
        pieceUnits:
          effectiveCategory?.payType === "piece_rate"
            ? Number(pieceUnits) || 0
            : 0,
        overtimeAmount: Number(overtimeAmount) || 0,
        notes,
      });
      setOvertimeAmount("0");
      setNotes("");
    });
  }

  function handleAdvanceSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!advWorkerId || !advAmount) return;
    runSafe(async () => {
      await createWorkerAdvance({
        workerId: advWorkerId,
        amount: Number(advAmount),
        givenDate: advDate,
        notes: advNotes,
      });
      setAdvAmount("");
      setAdvNotes("");
    });
  }

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div className="rounded-lg border border-[#EFC7C1] bg-[#FDF2F0] px-4 py-3 text-sm font-semibold text-[#B44332]">
          {errorMsg}
        </div>
      )}

      {/* Top Grid: Log Attendance + Log Cash Advance */}
      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleAttendanceSubmit}
          className="card-ledger space-y-4 p-5 lg:col-span-7"
        >
          <div className="flex items-center justify-between border-b border-[#E2DFD7] pb-3">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#1F3A2E]" />
              <h2 className="font-editorial text-xl font-semibold">
                Log Daily Attendance &amp; Rate Snapshot
              </h2>
            </div>
            <span className="font-mono-num rounded bg-[#FDF8EB] px-2.5 py-1 text-xs font-semibold text-[#7D5C14]">
              Est. Wage: {formatINR(estimatedWage)}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#525852]">
                Worker
              </label>
              <select
                value={workerId}
                onChange={(e) => {
                  setWorkerId(e.target.value);
                  setCategoryOverrideId("");
                }}
                className="input-field"
              >
                {data.workers
                  .filter((w) => w.isActive)
                  .map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} — {w.category?.name}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#525852]">
                Date
              </label>
              <input
                type="date"
                value={logDate}
                onChange={(e) => setLogDate(e.target.value)}
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#525852]">
                Plot / Block
              </label>
              <select
                value={plotId}
                onChange={(e) => setPlotId(e.target.value)}
                className="input-field"
              >
                <option value="">Farm-Wide Overhead</option>
                {data.plots.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#525852]">
                Quick-Switch Pay Tier (Optional)
              </label>
              <select
                value={categoryOverrideId}
                onChange={(e) => setCategoryOverrideId(e.target.value)}
                className="input-field"
              >
                <option value="">
                  Default ({selectedWorker?.category?.name} ·{" "}
                  {formatINR(
                    selectedWorker?.customRateOverride ??
                      selectedWorker?.category?.defaultRate ??
                      0
                  )}
                  )
                </option>
                {data.workerCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({formatINR(c.defaultRate)}/{c.unitLabel})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {effectiveCategory?.payType === "piece_rate" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#525852]">
                  Units Completed ({effectiveCategory.unitLabel}) @{" "}
                  {formatINR(effectiveRatePreview)}
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={pieceUnits}
                  onChange={(e) => setPieceUnits(e.target.value)}
                  className="input-field font-mono-num"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#525852]">
                  Overtime Bonus (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={overtimeAmount}
                  onChange={(e) => setOvertimeAmount(e.target.value)}
                  className="input-field font-mono-num"
                />
              </div>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#525852]">
                  Shift Value (@ {formatINR(effectiveRatePreview)}/day snapshot)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: "Full (1.0)", val: 1.0 },
                    { label: "Half (0.5)", val: 0.5 },
                    { label: "Absent (0)", val: 0.0 },
                  ].map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => setAttendanceValue(opt.val)}
                      className={`min-h-[44px] rounded-lg border px-2 text-xs font-semibold ${
                        attendanceValue === opt.val
                          ? "border-[#1F3A2E] bg-[#1F3A2E] text-white"
                          : "border-[#CCC7BC] bg-white text-[#161A17]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#525852]">
                  Overtime Bonus (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={overtimeAmount}
                  onChange={(e) => setOvertimeAmount(e.target.value)}
                  className="input-field font-mono-num"
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              placeholder="Work notes (optional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="input-field flex-1"
            />
            <button
              type="submit"
              disabled={isPending}
              className="btn-primary flex min-h-[46px] items-center gap-2 px-5 text-sm"
            >
              <Plus className="h-4 w-4" />
              Save Attendance
            </button>
          </div>
        </form>

        {/* Cash Advance Form */}
        <form
          onSubmit={handleAdvanceSubmit}
          className="card-ledger space-y-4 p-5 lg:col-span-5"
        >
          <div className="flex items-center justify-between border-b border-[#E2DFD7] pb-3">
            <div className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-[#C89B3C]" />
              <h2 className="font-editorial text-xl font-semibold">
                Mid-Week Cash Advance
              </h2>
            </div>
            <span className="text-xs text-[#525852]">Deducted on payout</span>
          </div>

          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#525852]">
                Worker
              </label>
              <select
                value={advWorkerId}
                onChange={(e) => setAdvWorkerId(e.target.value)}
                className="input-field"
              >
                {data.workers.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#525852]">
                  Amount (₹)
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  placeholder="1000"
                  value={advAmount}
                  onChange={(e) => setAdvAmount(e.target.value)}
                  className="input-field font-mono-num"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#525852]">
                  Date Given
                </label>
                <input
                  type="date"
                  value={advDate}
                  onChange={(e) => setAdvDate(e.target.value)}
                  className="input-field"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#525852]">
                Note
              </label>
              <input
                type="text"
                placeholder="e.g. Cash advance via UPI"
                value={advNotes}
                onChange={(e) => setAdvNotes(e.target.value)}
                className="input-field"
              />
            </div>

            <button
              type="submit"
              disabled={isPending}
              className="btn-primary min-h-[46px] w-full text-sm"
            >
              Record Advance
            </button>
          </div>

          <div className="border-t border-[#E2DFD7] pt-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#525852]">
              Recent Advances
            </h3>
            <div className="mt-2 max-h-[150px] space-y-2 overflow-y-auto">
              {data.advances.slice(0, 6).map((adv) => (
                <div
                  key={adv.id}
                  className="flex items-center justify-between rounded border border-[#E2DFD7] bg-[#F8F7F4] px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-semibold text-[#161A17]">
                      {adv.worker?.name}
                    </span>
                    <span className="ml-2 text-[#525852]">
                      {formatReadableDate(adv.givenDate)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num font-bold text-[#161A17]">
                      {formatINR(adv.amount)}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                        adv.isSettled
                          ? "bg-[#E7F4EC] text-[#1F6E4A]"
                          : "bg-[#FDF2F0] text-[#B44332]"
                      }`}
                    >
                      {adv.isSettled ? "Settled" : "Open"}
                    </span>
                    {!adv.isSettled && (
                      <button
                        type="button"
                        onClick={() =>
                          runSafe(() => deleteWorkerAdvance(adv.id))
                        }
                        className="text-[#767C75] hover:text-[#B44332]"
                        title="Delete open advance"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </form>
      </div>

      {/* Weekly Payroll Settlement Table (Atomic PayrollPayout) */}
      <section className="card-ledger overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2DFD7] px-5 py-4">
          <div>
            <h2 className="font-editorial text-xl font-semibold text-[#161A17]">
              Weekly Payroll &amp; Advance Settlement
            </h2>
            <p className="text-xs text-[#525852]">
              Atomic settlement marks unpaid attendance as paid, settles open advances (preventing double deduction), and creates a Payout receipt.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono-num text-sm font-bold text-[#1F3A2E]">
              Net Due: {formatINR(totalPendingNet)}
            </span>
            {role === "owner" ? (
              payrollRows.length > 0 && (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => runSafe(() => settleAllPendingPayroll())}
                  className="btn-primary min-h-[44px] px-4 text-xs"
                >
                  Settle All Pending
                </button>
              )
            ) : (
              <span className="inline-flex items-center gap-1 rounded-md bg-[#F1EFEA] px-3 py-2 text-xs font-semibold text-[#525852]">
                <Lock className="h-3.5 w-3.5" /> Owner Approval Required
              </span>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-[#E2DFD7] bg-[#F1EFEA] text-xs font-semibold uppercase tracking-wider text-[#525852]">
              <tr>
                <th className="px-5 py-3">Worker</th>
                <th className="px-4 py-3 text-right">Unpaid Shifts</th>
                <th className="px-4 py-3 text-right">Gross Wages</th>
                <th className="px-4 py-3 text-right">Open Advances</th>
                <th className="px-4 py-3 text-right">Net Payable</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2DFD7]">
              {payrollRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-8 text-center text-xs text-[#525852]"
                  >
                    All wages and advances have been settled!
                  </td>
                </tr>
              ) : (
                payrollRows.map((row) => (
                  <tr key={row.worker.id} className="hover:bg-[#F8F7F4]">
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-[#161A17]">
                        {row.worker.name}
                      </div>
                      <div className="text-xs text-[#525852]">
                        {row.worker.category?.name}
                      </div>
                    </td>
                    <td className="font-mono-num px-4 py-3.5 text-right">
                      {row.unpaidCount} logs
                    </td>
                    <td className="font-mono-num px-4 py-3.5 text-right font-medium">
                      {formatINR(row.grossWages)}
                    </td>
                    <td className="font-mono-num px-4 py-3.5 text-right text-[#B44332]">
                      −{formatINR(row.advancesDeducted)}
                    </td>
                    <td className="font-mono-num px-4 py-3.5 text-right font-bold text-[#1F3A2E]">
                      {formatINR(row.netPayable)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {role === "owner" ? (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            runSafe(() =>
                              settleWorkerPayroll({
                                workerId: row.worker.id,
                              })
                            )
                          }
                          className="btn-primary min-h-[38px] px-3.5 text-xs"
                        >
                          Mark Paid
                        </button>
                      ) : (
                        <span className="text-xs text-[#767C75]">View Only</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bottom Split: Recent Attendance Logs (with Rate Snapshots) + Payout History */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="card-ledger overflow-hidden lg:col-span-7">
          <div className="border-b border-[#E2DFD7] px-5 py-4">
            <h2 className="font-editorial text-lg font-semibold">
              Daily Attendance Ledger (Immutable Rate Snapshots)
            </h2>
          </div>
          <div className="max-h-[420px] overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 border-b border-[#E2DFD7] bg-[#F1EFEA] font-semibold uppercase text-[#525852]">
                <tr>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Worker / Plot</th>
                  <th className="px-3 py-2.5 text-right">Snapshot Rate</th>
                  <th className="px-3 py-2.5 text-right">Wage</th>
                  <th className="px-4 py-2.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EFEA]">
                {data.attendanceLogs.slice(0, 45).map((log) => (
                  <tr key={log.id} className="hover:bg-[#F8F7F4]">
                    <td className="font-mono-num px-4 py-2.5 text-[#525852]">
                      {formatReadableDate(log.logDate)}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-[#161A17]">
                        {log.worker?.name}
                      </div>
                      <div className="text-[11px] text-[#525852]">
                        {log.category?.name} · {log.plot?.name ?? "Estate-wide"}
                      </div>
                    </td>
                    <td className="font-mono-num px-3 py-2.5 text-right text-[#525852]">
                      {log.category?.payType === "piece_rate"
                        ? `${formatNumberIN(log.pieceUnits)} × ${formatINR(log.appliedRate)}`
                        : `${log.attendanceValue} × ${formatINR(log.appliedRate)}`}
                    </td>
                    <td className="font-mono-num px-3 py-2.5 text-right font-semibold text-[#161A17]">
                      {formatINR(log.calculatedWage)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            log.payrollStatus === "paid"
                              ? "bg-[#E7F4EC] text-[#1F6E4A]"
                              : "bg-[#FDF8EB] text-[#7D5C14]"
                          }`}
                        >
                          {log.payrollStatus}
                        </span>
                        {log.payrollStatus === "unpaid" && (
                          <button
                            type="button"
                            onClick={() =>
                              runSafe(() => deleteAttendanceLog(log.id))
                            }
                            className="text-[#767C75] hover:text-[#B44332]"
                            title="Delete unpaid entry"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card-ledger overflow-hidden lg:col-span-5">
          <div className="flex items-center gap-2 border-b border-[#E2DFD7] px-5 py-4">
            <CheckCircle2 className="h-4 w-4 text-[#1F6E4A]" />
            <h2 className="font-editorial text-lg font-semibold">
              Settled Payout History ({data.payouts.length})
            </h2>
          </div>
          <div className="max-h-[420px] divide-y divide-[#F1EFEA] overflow-y-auto">
            {data.payouts.map((p) => (
              <div key={p.id} className="px-5 py-3 text-xs">
                <div className="flex items-center justify-between font-semibold text-[#161A17]">
                  <span>{p.worker?.name}</span>
                  <span className="font-mono-num text-[#1F6E4A]">
                    {formatINR(p.netPaid)}
                  </span>
                </div>
                <div className="font-mono-num mt-0.5 text-[11px] text-[#525852]">
                  {formatReadableDate(p.periodStart)} →{" "}
                  {formatReadableDate(p.periodEnd)}
                </div>
                <div className="font-mono-num mt-0.5 text-[11px] text-[#767C75]">
                  Gross {formatINR(p.grossWages)} − Adv{" "}
                  {formatINR(p.advancesDeducted)} · Approved by{" "}
                  {p.approvedBy?.name}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
