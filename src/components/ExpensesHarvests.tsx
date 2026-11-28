"use client";

import { useMemo, useState, useTransition } from "react";
import {
  CheckCircle2,
  Clock,
  ReceiptIndianRupee,
  Trash2,
  TrendingUp,
} from "lucide-react";
import {
  createFarmExpense,
  createHarvestSale,
  deleteFarmExpense,
  deleteHarvestSale,
  toggleHarvestVerification,
} from "@/actions/finance";
import {
  EXPENSE_CATEGORY_LABELS,
  PAYMENT_MODE_LABELS,
  formatINR,
  formatNumberIN,
  formatReadableDate,
} from "@/lib/format";
import type {
  ExpenseCategory,
  FarmBootstrapData,
  PaymentMode,
  Role,
} from "@/lib/types";

interface ExpensesHarvestsProps {
  data: FarmBootstrapData;
  today: string;
  role: Role;
}

export function ExpensesHarvests({ data, today, role }: ExpensesHarvestsProps) {
  const activeActor = data.users.find((u) => u.role === role) ?? data.users[0];
  const ownerUser = data.users.find((u) => u.role === "owner") ?? data.users[0];
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Expense Form
  const [expPlotId, setExpPlotId] = useState("");
  const [expDate, setExpDate] = useState(today);
  const [expCategory, setExpCategory] = useState<ExpenseCategory>("fuel");
  const [expDesc, setExpDesc] = useState("");
  const [expQty, setExpQty] = useState("1");
  const [expRate, setExpRate] = useState("");
  const [expMode, setExpMode] = useState<PaymentMode>("upi");
  const [expReceipt, setExpReceipt] = useState("");

  // Harvest Form
  const [salePlotId, setSalePlotId] = useState(data.plots[0]?.id ?? "");
  const [saleDate, setSaleDate] = useState(today);
  const [saleCrop, setSaleCrop] = useState(
    data.plots[0]?.cropType ?? "Natural Rubber"
  );
  const [saleQty, setSaleQty] = useState("");
  const [saleUnit, setSaleUnit] = useState("kg");
  const [saleRate, setSaleRate] = useState("");
  const [saleBuyer, setSaleBuyer] = useState("");

  const expTotalPreview = useMemo(
    () => (Number(expQty) || 0) * (Number(expRate) || 0),
    [expQty, expRate]
  );

  const saleTotalPreview = useMemo(
    () => (Number(saleQty) || 0) * (Number(saleRate) || 0),
    [saleQty, saleRate]
  );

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

  function handleExpenseSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!expDesc || !expRate) return;
    runSafe(async () => {
      await createFarmExpense({
        plotId: expPlotId || null,
        expenseDate: expDate,
        category: expCategory,
        description: expDesc,
        quantity: Number(expQty) || 1,
        unitRate: Number(expRate) || 0,
        paymentMode: expMode,
        receiptNote: expReceipt,
      });
      setExpDesc("");
      setExpQty("1");
      setExpRate("");
      setExpReceipt("");
    });
  }

  function handleHarvestSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!salePlotId || !saleCrop || !saleQty || !saleRate) return;
    runSafe(async () => {
      await createHarvestSale({
        plotId: salePlotId,
        saleDate,
        cropType: saleCrop,
        quantitySold: Number(saleQty),
        unit: saleUnit,
        saleRatePerUnit: Number(saleRate),
        buyerName: saleBuyer,
      });
      setSaleQty("");
      setSaleRate("");
      setSaleBuyer("");
    });
  }

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div className="rounded-lg border border-[#EFC7C1] bg-[#FDF2F0] px-4 py-3 text-sm font-semibold text-[#B44332]">
          {errorMsg}
        </div>
      )}

      {/* Forms Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Log Operational Expense */}
        <form
          onSubmit={handleExpenseSubmit}
          className="card-ledger space-y-4 p-5"
        >
          <div className="flex items-center justify-between border-b border-[#E2DFD7] pb-3">
            <div className="flex items-center gap-2">
              <ReceiptIndianRupee className="h-4 w-4 text-[#1F3A2E]" />
              <h2 className="font-editorial text-xl font-semibold">
                Log Farm Expense
              </h2>
            </div>
            <span className="font-mono-num rounded bg-[#F1EFEA] px-2.5 py-1 text-xs font-bold text-[#161A17]">
              Total: {formatINR(expTotalPreview)}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#525852]">
                Plot / Allocation
              </label>
              <select
                value={expPlotId}
                onChange={(e) => setExpPlotId(e.target.value)}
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
                Date
              </label>
              <input
                type="date"
                value={expDate}
                onChange={(e) => setExpDate(e.target.value)}
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#525852]">
                Expense Category
              </label>
              <select
                value={expCategory}
                onChange={(e) =>
                  setExpCategory(e.target.value as ExpenseCategory)
                }
                className="input-field"
              >
                {Object.entries(EXPENSE_CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#525852]">
                Payment Mode
              </label>
              <select
                value={expMode}
                onChange={(e) => setExpMode(e.target.value as PaymentMode)}
                className="input-field"
              >
                {Object.entries(PAYMENT_MODE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#525852]">
              Description
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Tractor diesel 10 L"
              value={expDesc}
              onChange={(e) => setExpDesc(e.target.value)}
              className="input-field"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#525852]">
                Qty
              </label>
              <input
                type="number"
                step="0.5"
                min="0.1"
                value={expQty}
                onChange={(e) => setExpQty(e.target.value)}
                className="input-field font-mono-num"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#525852]">
                Unit Rate (₹)
              </label>
              <input
                type="number"
                required
                step="0.5"
                min="1"
                placeholder="95"
                value={expRate}
                onChange={(e) => setExpRate(e.target.value)}
                className="input-field font-mono-num"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#525852]">
                Bill / Receipt Ref
              </label>
              <input
                type="text"
                placeholder="Pump #331"
                value={expReceipt}
                onChange={(e) => setExpReceipt(e.target.value)}
                className="input-field"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="btn-primary min-h-[46px] w-full text-sm"
          >
            Record Traceable Expense
          </button>
        </form>

        {/* Log Harvest Sale */}
        <form
          onSubmit={handleHarvestSubmit}
          className="card-ledger space-y-4 p-5"
        >
          <div className="flex items-center justify-between border-b border-[#E2DFD7] pb-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[#1F6E4A]" />
              <h2 className="font-editorial text-xl font-semibold">
                Log Harvest Yield &amp; Sale
              </h2>
            </div>
            <span className="font-mono-num rounded bg-[#E7F4EC] px-2.5 py-1 text-xs font-bold text-[#1F6E4A]">
              Revenue: {formatINR(saleTotalPreview)}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#525852]">
                Source Plot
              </label>
              <select
                value={salePlotId}
                onChange={(e) => {
                  setSalePlotId(e.target.value);
                  const pl = data.plots.find((p) => p.id === e.target.value);
                  if (pl) setSaleCrop(pl.cropType);
                }}
                className="input-field"
              >
                {data.plots.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#525852]">
                Sale Date
              </label>
              <input
                type="date"
                value={saleDate}
                onChange={(e) => setSaleDate(e.target.value)}
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#525852]">
                Crop / Grade
              </label>
              <input
                type="text"
                required
                value={saleCrop}
                onChange={(e) => setSaleCrop(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#525852]">
                Buyer / Mandi Name
              </label>
              <input
                type="text"
                placeholder="e.g. Wayanad Rubber Society"
                value={saleBuyer}
                onChange={(e) => setSaleBuyer(e.target.value)}
                className="input-field"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#525852]">
                Quantity Sold
              </label>
              <input
                type="number"
                required
                step="0.5"
                min="0.1"
                placeholder="450"
                value={saleQty}
                onChange={(e) => setSaleQty(e.target.value)}
                className="input-field font-mono-num"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#525852]">
                Unit
              </label>
              <select
                value={saleUnit}
                onChange={(e) => setSaleUnit(e.target.value)}
                className="input-field"
              >
                <option value="kg">kg</option>
                <option value="quintal">quintal</option>
                <option value="ton">ton</option>
                <option value="bunch">bunch</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#525852]">
                Rate / Unit (₹)
              </label>
              <input
                type="number"
                required
                step="0.5"
                min="1"
                placeholder="185"
                value={saleRate}
                onChange={(e) => setSaleRate(e.target.value)}
                className="input-field font-mono-num"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="btn-primary min-h-[46px] w-full text-sm"
          >
            {role === "owner"
              ? "Record & Verify Harvest Sale"
              : "Log Harvest Sale (Pending Owner Verify)"}
          </button>
        </form>
      </div>

      {/* Harvest Sales Table */}
      <section className="card-ledger overflow-hidden">
        <div className="border-b border-[#E2DFD7] px-5 py-4">
          <h2 className="font-editorial text-xl font-semibold">
            Harvest Revenue Register
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="border-b border-[#E2DFD7] bg-[#F1EFEA] text-xs font-semibold uppercase tracking-wider text-[#525852]">
              <tr>
                <th className="px-5 py-3">Date</th>
                <th className="px-4 py-3">Plot &amp; Crop</th>
                <th className="px-4 py-3">Buyer</th>
                <th className="px-4 py-3 text-right">Qty × Rate</th>
                <th className="px-4 py-3 text-right">Revenue</th>
                <th className="px-5 py-3 text-right">Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2DFD7]">
              {data.harvestSales.map((hs) => (
                <tr key={hs.id} className="hover:bg-[#F8F7F4]">
                  <td className="font-mono-num px-5 py-3 text-xs text-[#525852]">
                    {formatReadableDate(hs.saleDate)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[#161A17]">
                      {hs.cropType}
                    </div>
                    <div className="text-xs text-[#525852]">
                      {hs.plot?.name} · Logged by {hs.loggedBy?.name}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#525852]">
                    {hs.buyerName ?? "Direct"}
                  </td>
                  <td className="font-mono-num px-4 py-3 text-right text-xs">
                    {formatNumberIN(hs.quantitySold)} {hs.unit} ×{" "}
                    {formatINR(hs.saleRatePerUnit)}
                  </td>
                  <td className="font-mono-num px-4 py-3 text-right font-bold text-[#1F6E4A]">
                    {formatINR(hs.totalRevenue)}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      {hs.isVerifiedByOwner ? (
                        <span className="inline-flex items-center gap-1 rounded bg-[#E7F4EC] px-2.5 py-1 text-xs font-semibold text-[#1F6E4A]">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                        </span>
                      ) : role === "owner" ? (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            runSafe(() =>
                              toggleHarvestVerification({
                                id: hs.id,
                                verified: true,
                              })
                            )
                          }
                          className="btn-primary min-h-[34px] px-3 text-xs"
                        >
                          Verify Now
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded bg-[#FDF8EB] px-2.5 py-1 text-xs font-semibold text-[#7D5C14]">
                          <Clock className="h-3.5 w-3.5" /> Pending Owner
                        </span>
                      )}
                      {role === "owner" && (
                        <button
                          type="button"
                          onClick={() => runSafe(() => deleteHarvestSale(hs.id))}
                          className="text-[#767C75] hover:text-[#B44332]"
                        >
                          <Trash2 className="h-4 w-4" />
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

      {/* General Expenses Table */}
      <section className="card-ledger overflow-hidden">
        <div className="border-b border-[#E2DFD7] px-5 py-4">
          <h2 className="font-editorial text-xl font-semibold">
            Traceable Operational Expenses Ledger
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-sm">
            <thead className="border-b border-[#E2DFD7] bg-[#F1EFEA] text-xs font-semibold uppercase tracking-wider text-[#525852]">
              <tr>
                <th className="px-5 py-3">Date</th>
                <th className="px-4 py-3">Category &amp; Description</th>
                <th className="px-4 py-3">Plot</th>
                <th className="px-4 py-3">Payment / Receipt</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-5 py-3 text-right">Logged By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2DFD7]">
              {data.expenses.map((ex) => (
                <tr key={ex.id} className="hover:bg-[#F8F7F4]">
                  <td className="font-mono-num px-5 py-3 text-xs text-[#525852]">
                    {formatReadableDate(ex.expenseDate)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[#161A17]">
                      {EXPENSE_CATEGORY_LABELS[ex.category] ?? ex.category}
                    </div>
                    <div className="text-xs text-[#525852]">
                      {ex.description} ({formatNumberIN(ex.quantity)} ×{" "}
                      {formatINR(ex.unitRate)})
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#525852]">
                    {ex.plot?.name ?? "Farm-Wide Overhead"}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <span className="rounded bg-[#F1EFEA] px-2 py-0.5 font-semibold uppercase text-[#161A17]">
                      {ex.paymentMode}
                    </span>
                    {ex.receiptNote && (
                      <span className="ml-1.5 text-[#525852]">
                        {ex.receiptNote}
                      </span>
                    )}
                  </td>
                  <td className="font-mono-num px-4 py-3 text-right font-bold text-[#161A17]">
                    {formatINR(ex.totalAmount)}
                  </td>
                  <td className="px-5 py-3 text-right text-xs text-[#525852]">
                    <div className="inline-flex items-center gap-2">
                      <span>{ex.loggedBy?.name}</span>
                      <button
                        type="button"
                        onClick={() => runSafe(() => deleteFarmExpense(ex.id))}
                        className="text-[#767C75] hover:text-[#B44332]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
