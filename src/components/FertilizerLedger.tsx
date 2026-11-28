"use client";

import { useMemo, useState, useTransition } from "react";
import {
  AlertTriangle,
  Beaker,
  PackageCheck,
  Plus,
  Sprout,
  Trash2,
} from "lucide-react";
import {
  createFertilizerLog,
  createFertilizerPreset,
  createInputItem,
  deleteFertilizerLog,
  deleteFertilizerPreset,
  deleteInputItem,
  updateInputItem,
} from "@/actions/agronomy";
import {
  addDaysYMD,
  formatINR,
  formatNumberIN,
  formatReadableDate,
} from "@/lib/format";
import type { FarmBootstrapData, InputCategory, Role } from "@/lib/types";

interface FertilizerLedgerProps {
  data: FarmBootstrapData;
  today: string;
  role: Role;
}

interface DraftLine {
  inputItemId: string;
  quantity: string;
  unitRateSnapshot: string;
}

export function FertilizerLedger({ data, today, role }: FertilizerLedgerProps) {
  const activeActor = data.users.find((u) => u.role === role) ?? data.users[0];
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Application form state
  const [plotId, setPlotId] = useState(data.plots[0]?.id ?? "");
  const [appliedDate, setAppliedDate] = useState(today);
  const [presetId, setPresetId] = useState("");
  const [reminderDays, setReminderDays] = useState("60");
  const [receiptNote, setReceiptNote] = useState("");
  const [appNotes, setAppNotes] = useState("");
  const [lines, setLines] = useState<DraftLine[]>(() => {
    const first = data.inputItems[0];
    return first
      ? [
          {
            inputItemId: first.id,
            quantity: "25",
            unitRateSnapshot: String(first.currentUnitRate),
          },
        ]
      : [];
  });

  // Catalog Add Item state
  const [newName, setNewName] = useState("");
  const [newCat, setNewCat] = useState<InputCategory>("fertilizer");
  const [newUnit, setNewUnit] = useState("kg");
  const [newRate, setNewRate] = useState("");
  const [newStock, setNewStock] = useState("");
  const [newThreshold, setNewThreshold] = useState("20");

  // Restock / Rate edit inline state
  const [editItemId, setEditItemId] = useState<string | null>(null);
  const [editRate, setEditRate] = useState("");
  const [addStockQty, setAddStockQty] = useState("");

  // New Preset state
  const [presetName, setPresetName] = useState("");
  const [presetDesc, setPresetDesc] = useState("");
  const [presetLines, setPresetLines] = useState<
    Array<{ inputItemId: string; defaultQuantity: string }>
  >(() =>
    data.inputItems[0]
      ? [{ inputItemId: data.inputItems[0].id, defaultQuantity: "50" }]
      : []
  );

  const applicationTotal = useMemo(() => {
    return lines.reduce((sum, l) => {
      const q = Number(l.quantity) || 0;
      const r = Number(l.unitRateSnapshot) || 0;
      return sum + q * r;
    }, 0);
  }, [lines]);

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

  function handleSelectPreset(selectedId: string) {
    setPresetId(selectedId);
    if (!selectedId) return;
    const preset = data.presets.find((p) => p.id === selectedId);
    if (!preset) return;
    setLines(
      preset.items.map((pi) => {
        const catItem = data.inputItems.find((i) => i.id === pi.inputItemId);
        return {
          inputItemId: pi.inputItemId,
          quantity: String(pi.defaultQuantity),
          unitRateSnapshot: String(catItem?.currentUnitRate ?? 0),
        };
      })
    );
  }

  function handleSubmitApplication(e: React.FormEvent) {
    e.preventDefault();
    if (!plotId || lines.length === 0) return;

    const days = Number(reminderDays) || 0;
    const nextReminderDate = days > 0 ? addDaysYMD(appliedDate, days) : null;

    runSafe(async () => {
      await createFertilizerLog({
        plotId,
        presetId: presetId || null,
        appliedDate,
        nextReminderDate,
        receiptNote,
        notes: appNotes,
        items: lines.map((l) => ({
          inputItemId: l.inputItemId,
          quantity: Number(l.quantity) || 0,
          unitRateSnapshot: Number(l.unitRateSnapshot) || 0,
        })),
      });
      setReceiptNote("");
      setAppNotes("");
    });
  }

  function handleAddInput(e: React.FormEvent) {
    e.preventDefault();
    if (!newName || !newRate) return;
    runSafe(async () => {
      await createInputItem({
        name: newName,
        category: newCat,
        unit: newUnit,
        currentUnitRate: Number(newRate),
        currentStock: Number(newStock) || 0,
        lowStockThreshold: Number(newThreshold) || 10,
      });
      setNewName("");
      setNewRate("");
      setNewStock("");
    });
  }

  function handleSaveRestock(itemId: string) {
    runSafe(async () => {
      await updateInputItem({
        id: itemId,
        currentUnitRate: Number(editRate) || 0,
        addStock: Number(addStockQty) || 0,
      });
      setEditItemId(null);
      setAddStockQty("");
    });
  }

  function handleCreatePreset(e: React.FormEvent) {
    e.preventDefault();
    if (!presetName || presetLines.length === 0) return;
    runSafe(async () => {
      await createFertilizerPreset({
        name: presetName,
        description: presetDesc,
        items: presetLines.map((l) => ({
          inputItemId: l.inputItemId,
          defaultQuantity: Number(l.defaultQuantity) || 0,
        })),
      });
      setPresetName("");
      setPresetDesc("");
    });
  }

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div className="rounded-lg border border-[#EFC7C1] bg-[#FDF2F0] px-4 py-3 text-sm font-semibold text-[#B44332]">
          {errorMsg}
        </div>
      )}

      {/* Top Row: Log Fertilizer Application + Reusable Presets */}
      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmitApplication}
          className="card-ledger space-y-4 p-5 lg:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2DFD7] pb-3">
            <div className="flex items-center gap-2">
              <Sprout className="h-4 w-4 text-[#1F3A2E]" />
              <h2 className="font-editorial text-xl font-semibold">
                Log Fertilizer &amp; Input Application
              </h2>
            </div>
            <span className="font-mono-num rounded bg-[#1F3A2E] px-3 py-1 text-xs font-bold text-white">
              Total: {formatINR(applicationTotal)}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#525852]">
                Plot / Block
              </label>
              <select
                value={plotId}
                onChange={(e) => setPlotId(e.target.value)}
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
                Applied Date
              </label>
              <input
                type="date"
                value={appliedDate}
                onChange={(e) => setAppliedDate(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#525852]">
                Load Mix Preset (1-Tap)
              </label>
              <select
                value={presetId}
                onChange={(e) => handleSelectPreset(e.target.value)}
                className="input-field font-semibold"
              >
                <option value="">Custom Mix</option>
                {data.presets.map((pr) => (
                  <option key={pr.id} value={pr.id}>
                    {pr.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Itemized Line Items */}
          <div className="space-y-2 rounded-lg border border-[#E2DFD7] bg-[#F8F7F4] p-3.5">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#525852]">
              <span>Items Applied (Auto-Decrements Store Stock)</span>
              <button
                type="button"
                onClick={() => {
                  const first = data.inputItems[0];
                  if (!first) return;
                  setLines((prev) => [
                    ...prev,
                    {
                      inputItemId: first.id,
                      quantity: "10",
                      unitRateSnapshot: String(first.currentUnitRate),
                    },
                  ]);
                }}
                className="inline-flex items-center gap-1 text-[#1F3A2E] hover:underline"
              >
                <Plus className="h-3.5 w-3.5" /> Add Line
              </button>
            </div>

            {lines.map((line, idx) => {
              const cat = data.inputItems.find((i) => i.id === line.inputItemId);
              const lineTotal =
                (Number(line.quantity) || 0) * (Number(line.unitRateSnapshot) || 0);
              return (
                <div
                  key={idx}
                  className="grid items-center gap-2 rounded border border-[#E2DFD7] bg-white p-2 sm:grid-cols-12"
                >
                  <div className="sm:col-span-5">
                    <select
                      value={line.inputItemId}
                      onChange={(e) => {
                        const chosen = data.inputItems.find(
                          (i) => i.id === e.target.value
                        );
                        setLines((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? {
                                  ...row,
                                  inputItemId: e.target.value,
                                  unitRateSnapshot: String(
                                    chosen?.currentUnitRate ?? 0
                                  ),
                                }
                              : row
                          )
                        );
                      }}
                      className="input-field !min-h-[40px] !py-1 text-xs"
                    >
                      {data.inputItems.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name} ({item.currentStock} {item.unit} in stock)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <input
                      type="number"
                      step="0.5"
                      min="0.1"
                      placeholder={`Qty (${cat?.unit ?? "kg"})`}
                      value={line.quantity}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, quantity: e.target.value } : row
                          )
                        )
                      }
                      className="input-field !min-h-[40px] !py-1 text-xs font-mono-num"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      placeholder="Rate ₹"
                      value={line.unitRateSnapshot}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? { ...row, unitRateSnapshot: e.target.value }
                              : row
                          )
                        )
                      }
                      className="input-field !min-h-[40px] !py-1 text-xs font-mono-num"
                    />
                  </div>
                  <div className="flex items-center justify-between sm:col-span-3 sm:justify-end sm:gap-2">
                    <span className="font-mono-num text-xs font-bold text-[#161A17]">
                      {formatINR(lineTotal)}
                    </span>
                    {lines.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setLines((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-[#767C75] hover:text-[#B44332]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#525852]">
                Next Reminder (Days)
              </label>
              <input
                type="number"
                value={reminderDays}
                onChange={(e) => setReminderDays(e.target.value)}
                className="input-field font-mono-num"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#525852]">
                Bill / Stock Batch Ref
              </label>
              <input
                type="text"
                placeholder="e.g. Agro Co-op #418"
                value={receiptNote}
                onChange={(e) => setReceiptNote(e.target.value)}
                className="input-field"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={isPending}
                className="btn-primary min-h-[44px] w-full text-sm"
              >
                Save Application
              </button>
            </div>
          </div>
        </form>

        {/* Mix Presets Panel */}
        <div className="card-ledger space-y-4 p-5 lg:col-span-5">
          <div className="flex items-center gap-2 border-b border-[#E2DFD7] pb-3">
            <Beaker className="h-4 w-4 text-[#C89B3C]" />
            <h2 className="font-editorial text-xl font-semibold">
              Reusable Mix Presets ({data.presets.length})
            </h2>
          </div>

          <div className="space-y-2.5">
            {data.presets.map((pr) => (
              <div
                key={pr.id}
                className="rounded-lg border border-[#E2DFD7] bg-[#F8F7F4] p-3 text-xs"
              >
                <div className="flex items-center justify-between font-semibold text-[#161A17]">
                  <span>{pr.name}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSelectPreset(pr.id)}
                      className="rounded bg-[#1F3A2E] px-2 py-1 text-[11px] font-semibold text-white"
                    >
                      Use Mix
                    </button>
                    <button
                      type="button"
                      onClick={() => runSafe(() => deleteFertilizerPreset(pr.id))}
                      className="text-[#767C75] hover:text-[#B44332]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {pr.items.map((pi) => (
                    <span
                      key={pi.id}
                      className="font-mono-num rounded border border-[#E2DFD7] bg-white px-2 py-0.5 text-[11px]"
                    >
                      {pi.inputItem?.name}: {formatNumberIN(pi.defaultQuantity)}{" "}
                      {pi.inputItem?.unit}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Create New Preset */}
          <form
            onSubmit={handleCreatePreset}
            className="space-y-2.5 border-t border-[#E2DFD7] pt-3"
          >
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#525852]">
              Create New Mix Recipe
            </h3>
            <input
              type="text"
              required
              placeholder="Preset Name (e.g. Pre-Monsoon Tonic)"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              className="input-field !min-h-[40px] text-xs"
            />
            {presetLines.map((pl, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <select
                  value={pl.inputItemId}
                  onChange={(e) =>
                    setPresetLines((prev) =>
                      prev.map((row, i) =>
                        i === idx ? { ...row, inputItemId: e.target.value } : row
                      )
                    )
                  }
                  className="input-field !min-h-[38px] !py-1 text-xs"
                >
                  {data.inputItems.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.name} ({it.unit})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="0.1"
                  step="0.5"
                  value={pl.defaultQuantity}
                  onChange={(e) =>
                    setPresetLines((prev) =>
                      prev.map((row, i) =>
                        i === idx
                          ? { ...row, defaultQuantity: e.target.value }
                          : row
                      )
                    )
                  }
                  className="input-field !min-h-[38px] !w-24 !py-1 text-xs font-mono-num"
                />
              </div>
            ))}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  const first = data.inputItems[0];
                  if (!first) return;
                  setPresetLines((prev) => [
                    ...prev,
                    { inputItemId: first.id, defaultQuantity: "25" },
                  ]);
                }}
                className="text-xs font-semibold text-[#1F3A2E] underline"
              >
                + Add Ingredient
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="btn-secondary min-h-[38px] px-3 text-xs"
              >
                Save Preset
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Input Master Catalog & Stock Levels */}
      <section className="card-ledger overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2DFD7] px-5 py-4">
          <div className="flex items-center gap-2">
            <PackageCheck className="h-4 w-4 text-[#1F3A2E]" />
            <div>
              <h2 className="font-editorial text-xl font-semibold">
                Input Master Catalog &amp; Store Inventory
              </h2>
              <p className="text-xs text-[#525852]">
                Rates auto-fill applications; stock auto-decrements on save. Manager edits notify the Owner.
              </p>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-sm">
            <thead className="border-b border-[#E2DFD7] bg-[#F1EFEA] text-xs font-semibold uppercase tracking-wider text-[#525852]">
              <tr>
                <th className="px-5 py-3">Input Name</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3 text-right">Unit Rate</th>
                <th className="px-4 py-3 text-right">Current Stock</th>
                <th className="px-4 py-3 text-right">Alert Level</th>
                <th className="px-5 py-3 text-right">Restock / Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2DFD7]">
              {data.inputItems.map((item) => {
                const isLow = item.currentStock <= item.lowStockThreshold;
                const isEditing = editItemId === item.id;
                return (
                  <tr key={item.id} className="hover:bg-[#F8F7F4]">
                    <td className="px-5 py-3 font-semibold text-[#161A17]">
                      {item.name}
                    </td>
                    <td className="px-4 py-3 text-xs capitalize text-[#525852]">
                      {item.category}
                    </td>
                    <td className="font-mono-num px-4 py-3 text-right font-semibold">
                      {isEditing ? (
                        <input
                          type="number"
                          step="0.5"
                          value={editRate}
                          onChange={(e) => setEditRate(e.target.value)}
                          className="input-field !min-h-[36px] !w-24 !py-1 text-right text-xs"
                        />
                      ) : (
                        `${formatINR(item.currentUnitRate, true)}/${item.unit}`
                      )}
                    </td>
                    <td className="font-mono-num px-4 py-3 text-right">
                      <span
                        className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-bold ${
                          isLow
                            ? "bg-[#FDF2F0] text-[#B44332]"
                            : "bg-[#E7F4EC] text-[#1F6E4A]"
                        }`}
                      >
                        {isLow && <AlertTriangle className="h-3 w-3" />}
                        {formatNumberIN(item.currentStock)} {item.unit}
                      </span>
                    </td>
                    <td className="font-mono-num px-4 py-3 text-right text-xs text-[#525852]">
                      {formatNumberIN(item.lowStockThreshold)} {item.unit}
                    </td>
                    <td className="px-5 py-3 text-right">
                      {isEditing ? (
                        <div className="inline-flex items-center gap-1.5">
                          <input
                            type="number"
                            step="1"
                            placeholder="+Stock"
                            value={addStockQty}
                            onChange={(e) => setAddStockQty(e.target.value)}
                            className="input-field !min-h-[36px] !w-20 !py-1 text-xs font-mono-num"
                          />
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleSaveRestock(item.id)}
                            className="btn-primary min-h-[36px] px-2.5 text-xs"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditItemId(null)}
                            className="btn-secondary min-h-[36px] px-2 text-xs"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditItemId(item.id);
                              setEditRate(String(item.currentUnitRate));
                              setAddStockQty("");
                            }}
                            className="btn-secondary min-h-[36px] px-3 text-xs"
                          >
                            Restock / Edit
                          </button>
                          {role === "owner" && (
                            <button
                              type="button"
                              onClick={() =>
                                runSafe(() => deleteInputItem(item.id))
                              }
                              className="text-[#767C75] hover:text-[#B44332]"
                              title="Remove input"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Add New Input Item Row */}
        <form
          onSubmit={handleAddInput}
          className="grid items-end gap-2.5 border-t border-[#E2DFD7] bg-[#F8F7F4] p-4 sm:grid-cols-6"
        >
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#525852]">
              New Input Name
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Dolomite"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="input-field !min-h-[40px] text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#525852]">
              Category
            </label>
            <select
              value={newCat}
              onChange={(e) => setNewCat(e.target.value as InputCategory)}
              className="input-field !min-h-[40px] text-xs"
            >
              <option value="fertilizer">Fertilizer</option>
              <option value="manure">Manure</option>
              <option value="pesticide">Pesticide</option>
              <option value="micronutrient">Micronutrient</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#525852]">
              Unit &amp; Rate (₹)
            </label>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={newUnit}
                onChange={(e) => setNewUnit(e.target.value)}
                className="input-field !min-h-[40px] !w-16 text-xs"
              />
              <input
                type="number"
                required
                step="0.5"
                placeholder="₹/unit"
                value={newRate}
                onChange={(e) => setNewRate(e.target.value)}
                className="input-field !min-h-[40px] text-xs font-mono-num"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#525852]">
              Opening Stock
            </label>
            <input
              type="number"
              placeholder="100"
              value={newStock}
              onChange={(e) => setNewStock(e.target.value)}
              className="input-field !min-h-[40px] text-xs font-mono-num"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#525852]">
              Low Alert At
            </label>
            <input
              type="number"
              value={newThreshold}
              onChange={(e) => setNewThreshold(e.target.value)}
              className="input-field !min-h-[40px] text-xs font-mono-num"
            />
          </div>
          <button
            type="submit"
            disabled={isPending}
            className="btn-primary min-h-[40px] text-xs"
          >
            + Add to Catalog
          </button>
        </form>
      </section>

      {/* Fertilizer Application History */}
      <section className="card-ledger overflow-hidden">
        <div className="border-b border-[#E2DFD7] px-5 py-4">
          <h2 className="font-editorial text-xl font-semibold">
            Fertilizer Application History (Itemized Rate Snapshots)
          </h2>
        </div>
        <div className="divide-y divide-[#E2DFD7]">
          {data.fertilizerLogs.map((log) => (
            <div
              key={log.id}
              className="flex flex-wrap items-start justify-between gap-4 px-5 py-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[#161A17]">
                    {log.plot?.name}
                  </span>
                  <span className="font-mono-num text-xs text-[#525852]">
                    {formatReadableDate(log.appliedDate)}
                  </span>
                  {log.preset && (
                    <span className="rounded bg-[#FDF8EB] px-2 py-0.5 text-[11px] font-semibold text-[#7D5C14]">
                      Preset: {log.preset.name}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {log.items.map((it) => (
                    <span
                      key={it.id}
                      className="font-mono-num rounded border border-[#E2DFD7] bg-[#F8F7F4] px-2.5 py-1 text-xs"
                    >
                      {it.itemNameSnapshot}: {formatNumberIN(it.quantity)}{" "}
                      {it.unitSnapshot} × {formatINR(it.unitRateSnapshot, true)} ={" "}
                      <strong>{formatINR(it.lineTotal)}</strong>
                    </span>
                  ))}
                </div>
                <div className="text-xs text-[#525852]">
                  Logged by {log.loggedBy?.name}
                  {log.receiptNote ? ` · Bill: ${log.receiptNote}` : ""}
                  {log.nextReminderDate
                    ? ` · Next cycle: ${formatReadableDate(log.nextReminderDate)}`
                    : ""}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono-num text-base font-bold text-[#161A17]">
                  {formatINR(log.totalCost)}
                </span>
                <button
                  type="button"
                  onClick={() => runSafe(() => deleteFertilizerLog(log.id))}
                  className="text-[#767C75] hover:text-[#B44332]"
                  title="Delete application (restores store stock)"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
