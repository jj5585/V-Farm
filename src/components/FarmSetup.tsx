"use client";

import { useState, useTransition } from "react";
import {
  Building2,
  Check,
  ClipboardCheck,
  Copy,
  Layers,
  Lock,
  MessageSquareShare,
  Plus,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  XCircle,
} from "lucide-react";
import {
  createFarmInvite,
  removeFarmMember,
  revokeFarmInvite,
} from "@/actions/auth";
import {
  createPlot,
  createTask,
  createWorker,
  createWorkerCategory,
  deletePlot,
  deleteTask,
  deleteWorker,
  deleteWorkerCategory,
  updateFarmProfile,
  updateTaskStatus,
  updateWorkerCategoryRate,
} from "@/actions/setup";
import { DAY_NAMES, formatINR, formatReadableDate } from "@/lib/format";
import type { FarmBootstrapData, PayType, Role, TaskStatus } from "@/lib/types";

interface FarmSetupProps {
  data: FarmBootstrapData;
  today: string;
  role: Role;
  currentUserId: string;
}

export function FarmSetup({
  data,
  today,
  role,
  currentUserId,
}: FarmSetupProps) {
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedNote, setSavedNote] = useState<string | null>(null);

  // Team invite state (Owner only)
  const [inviteEmail, setInviteEmail] = useState("");
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  // Farm profile state
  const [farmName, setFarmName] = useState(data.farm.name);
  const [farmLoc, setFarmLoc] = useState(data.farm.location);
  const [farmArea, setFarmArea] = useState(String(data.farm.totalAreaAcres));
  const [farmCrops, setFarmCrops] = useState(data.farm.primaryCrops);
  const [payday, setPayday] = useState(String(data.farm.paydayOfWeek));

  // Plot creation state
  const [plotName, setPlotName] = useState("");
  const [plotCrop, setPlotCrop] = useState("");
  const [plotArea, setPlotArea] = useState("");

  // Worker Category creation & inline rate edit state
  const [catName, setCatName] = useState("");
  const [catPayType, setCatPayType] = useState<PayType>("daily");
  const [catRate, setCatRate] = useState("");
  const [catUnit, setCatUnit] = useState("day");
  const [catIsOwnerOnly, setCatIsOwnerOnly] = useState(false);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatRate, setEditCatRate] = useState("");
  const [editCatOwnerOnly, setEditCatOwnerOnly] = useState(false);

  // Worker creation state
  const [workerName, setWorkerName] = useState("");
  const [workerPhone, setWorkerPhone] = useState("");
  const [workerCatId, setWorkerCatId] = useState(
    data.workerCategories[0]?.id ?? ""
  );
  const [workerOverride, setWorkerOverride] = useState("");

  // Task creation state
  const [taskTitle, setTaskTitle] = useState("");
  const [taskPlotId, setTaskPlotId] = useState(data.plots[0]?.id ?? "");
  const [taskDate, setTaskDate] = useState(today);

  function runSafe(fn: () => Promise<void>, note?: string) {
    setErrorMsg(null);
    startTransition(async () => {
      try {
        await fn();
        if (note) {
          setSavedNote(note);
          setTimeout(() => setSavedNote(null), 2400);
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Operation failed");
      }
    });
  }

  function buildInviteUrl(token: string): string {
    if (typeof window === "undefined") return `/invite/${token}`;
    return `${window.location.origin}/invite/${token}`;
  }

  async function handleCopyInvite(token: string) {
    try {
      await navigator.clipboard.writeText(buildInviteUrl(token));
      setCopiedToken(token);
      setTimeout(() => setCopiedToken(null), 2000);
    } catch {
      // Ignore clipboard failure
    }
  }

  function handleShareWhatsApp(token: string) {
    const link = buildInviteUrl(token);
    const text = `You're invited to manage *${data.farm.name}* (${data.farm.location}) on V Farm OS.\n\nAccept your Field Manager invite here:\n${link}`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div className="rounded-lg border border-[#EFC7C1] bg-[#FDF2F0] px-4 py-3 text-sm font-semibold text-[#B44332]">
          {errorMsg}
        </div>
      )}
      {savedNote && (
        <div className="rounded-lg border border-[#1F6E4A] bg-[#E7F4EC] px-4 py-3 text-sm font-semibold text-[#1F6E4A]">
          {savedNote}
        </div>
      )}

      {/* Team & Managers (Owner Only) */}
      {role === "owner" && (
        <section className="card-ledger p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2DFD7] pb-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#1F3A2E]" />
              <div>
                <h2 className="font-editorial text-xl font-semibold text-[#161A17]">
                  Team &amp; Managers ({data.members.length})
                </h2>
                <p className="text-xs text-[#525852]">
                  Invite Field Managers via Google sign-in links. Managers are
                  strictly scoped to field operations on {data.farm.name}.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 grid gap-6 lg:grid-cols-12">
            {/* Members List */}
            <div className="space-y-2.5 lg:col-span-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#525852]">
                Active Estate Members
              </h3>
              <div className="divide-y divide-[#F1EFEA] rounded-lg border border-[#E2DFD7] bg-[#F8F7F4]">
                {data.members.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-semibold text-[#161A17]">
                          {m.user.name}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            m.role === "OWNER"
                              ? "bg-[#1F3A2E] text-white"
                              : "bg-[#FDF8EB] text-[#7D5C14]"
                          }`}
                        >
                          {m.role}
                        </span>
                      </div>
                      <div className="truncate text-[11px] text-[#525852]">
                        {m.user.email}
                      </div>
                    </div>
                    {m.role !== "OWNER" && m.userId !== currentUserId && (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          runSafe(
                            () => removeFarmMember(m.id),
                            "Manager removed from estate"
                          )
                        }
                        className="text-[#767C75] hover:text-[#B44332]"
                        title="Remove manager"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Invite Generator & Pending Links */}
            <div className="space-y-3 lg:col-span-7">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#525852]">
                Invite a Field Manager
              </h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runSafe(async () => {
                    await createFarmInvite({ email: inviteEmail });
                    setInviteEmail("");
                  }, "Manager invite link generated");
                }}
                className="flex flex-col gap-2 sm:flex-row"
              >
                <input
                  type="email"
                  placeholder="Optional manager email (or leave blank for any Google account)"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className="input-field !min-h-[44px] flex-1 text-xs"
                />
                <button
                  type="submit"
                  disabled={isPending}
                  className="btn-primary flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 px-4 text-xs"
                >
                  <UserPlus className="h-4 w-4" />
                  Generate Invite Link
                </button>
              </form>

              <div className="max-h-[220px] space-y-2 overflow-y-auto">
                {data.invites.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-[#D6D2C8] p-3 text-center text-xs text-[#767C75]">
                    No manager invites generated yet.
                  </p>
                ) : (
                  data.invites.map((inv) => (
                    <div
                      key={inv.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2DFD7] bg-white px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[#161A17]">
                            {inv.email ?? "Open Manager Invite Link"}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                              inv.status === "PENDING"
                                ? "bg-[#FDF8EB] text-[#7D5C14]"
                                : inv.status === "ACCEPTED"
                                ? "bg-[#E7F4EC] text-[#1F6E4A]"
                                : "bg-[#FDF2F0] text-[#B44332]"
                            }`}
                          >
                            {inv.status}
                          </span>
                        </div>
                        <div className="font-mono-num text-[11px] text-[#525852]">
                          /invite/{inv.token.slice(0, 12)}… · Expires{" "}
                          {new Date(inv.expiresAt).toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                          })}
                        </div>
                      </div>

                      {inv.status === "PENDING" && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCopyInvite(inv.token)}
                            className="btn-secondary flex min-h-[34px] items-center gap-1 px-2.5 text-[11px]"
                          >
                            {copiedToken === inv.token ? (
                              <>
                                <Check className="h-3 w-3 text-[#1F6E4A]" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                Copy Link
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleShareWhatsApp(inv.token)}
                            className="btn-secondary flex min-h-[34px] items-center gap-1 border-[#C89B3C] bg-[#FDF8EB] px-2.5 text-[11px] text-[#7D5C14]"
                          >
                            <MessageSquareShare className="h-3 w-3" />
                            WhatsApp
                          </button>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() =>
                              runSafe(
                                () => revokeFarmInvite(inv.id),
                                "Invite revoked"
                              )
                            }
                            className="flex min-h-[34px] items-center gap-1 rounded-lg border border-[#EFC7C1] bg-[#FDF2F0] px-2.5 text-[11px] font-semibold text-[#B44332]"
                          >
                            <XCircle className="h-3 w-3" />
                            Revoke
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Pay-Based Worker Categories (Creatable by BOTH Owner & Manager!) */}
      <section className="card-ledger p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2DFD7] pb-3">
          <div>
            <h2 className="font-editorial text-xl font-semibold text-[#161A17]">
              Pay-Based Worker Categories (Tiers)
            </h2>
            <p className="text-xs text-[#525852]">
              Both Owner &amp; Manager can create pay tiers. Updating a
              tier&apos;s rate applies only to future logs—historical payroll
              snapshots remain untouched.
            </p>
          </div>
          <span className="rounded bg-[#FDF8EB] px-2.5 py-1 text-xs font-semibold text-[#7D5C14]">
            Manager edits trigger Owner audit alert
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {data.workerCategories.map((cat) => {
            const isEditing = editingCatId === cat.id;
            return (
              <div
                key={cat.id}
                className="flex flex-col justify-between rounded-lg border border-[#E2DFD7] bg-[#F8F7F4] p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold text-[#161A17]">{cat.name}</div>
                    <div className="flex flex-wrap items-center justify-end gap-1">
                      {cat.isOwnerOnly && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-[#1F3A2E] px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                          <Lock className="h-2.5 w-2.5" />
                          Owner-Only
                        </span>
                      )}
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                          cat.createdByRole === "manager"
                            ? "bg-[#FDF8EB] text-[#7D5C14]"
                            : "bg-[#E7F4EC] text-[#1F6E4A]"
                        }`}
                      >
                        By {cat.createdByRole}
                      </span>
                    </div>
                  </div>
                  <div className="mt-1 text-xs capitalize text-[#525852]">
                    {cat.payType.replace("_", " ")}
                  </div>
                </div>

                <div className="mt-3 border-t border-[#E2DFD7] pt-3">
                  {isEditing ? (
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          value={editCatRate}
                          onChange={(e) => setEditCatRate(e.target.value)}
                          className="input-field !min-h-[36px] !py-1 text-xs font-mono-num"
                        />
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            runSafe(async () => {
                              await updateWorkerCategoryRate({
                                id: cat.id,
                                name: cat.name,
                                defaultRate:
                                  Number(editCatRate) || cat.defaultRate,
                                unitLabel: cat.unitLabel,
                                ...(role === "owner"
                                  ? { isOwnerOnly: editCatOwnerOnly }
                                  : {}),
                              });
                              setEditingCatId(null);
                            }, "Category updated (historical snapshots preserved)")
                          }
                          className="btn-primary min-h-[36px] px-2.5 text-xs"
                        >
                          Save
                        </button>
                      </div>
                      {role === "owner" && (
                        <label className="flex cursor-pointer items-center gap-2 text-[11px] font-medium text-[#525852]">
                          <input
                            type="checkbox"
                            checked={editCatOwnerOnly}
                            onChange={(e) =>
                              setEditCatOwnerOnly(e.target.checked)
                            }
                            className="h-3.5 w-3.5 rounded border-[#CCC7BC] accent-[#1F3A2E]"
                          />
                          Owner-only / Managerial role
                        </label>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center justify-between">
                      <span className="font-mono-num text-base font-bold text-[#1F3A2E]">
                        {formatINR(cat.defaultRate)}/{cat.unitLabel}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCatId(cat.id);
                            setEditCatRate(String(cat.defaultRate));
                            setEditCatOwnerOnly(cat.isOwnerOnly);
                          }}
                          className="text-xs font-semibold text-[#1F3A2E] underline"
                        >
                          Edit Rate
                        </button>
                        {role === "owner" && (
                          <button
                            type="button"
                            onClick={() =>
                              runSafe(() => deleteWorkerCategory(cat.id))
                            }
                            className="text-[#767C75] hover:text-[#B44332]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!catName || !catRate) return;
            runSafe(async () => {
              await createWorkerCategory({
                name: catName,
                payType: catPayType,
                defaultRate: Number(catRate),
                unitLabel: catUnit,
                ...(role === "owner" ? { isOwnerOnly: catIsOwnerOnly } : {}),
              });
              setCatName("");
              setCatRate("");
              setCatIsOwnerOnly(false);
            }, "Worker pay tier created");
          }}
          className="mt-4 space-y-3 rounded-lg border border-[#E2DFD7] bg-white p-4"
        >
          <div className="grid items-end gap-3 sm:grid-cols-5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#525852]">
                New Tier Name
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Tree Climber"
                value={catName}
                onChange={(e) => {
                  const next = e.target.value;
                  setCatName(next);
                  if (
                    role === "owner" &&
                    next.toLowerCase().includes("manager")
                  ) {
                    setCatIsOwnerOnly(true);
                  }
                }}
                className="input-field !min-h-[42px]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#525852]">
                Pay Model
              </label>
              <select
                value={catPayType}
                onChange={(e) => {
                  const pt = e.target.value as PayType;
                  setCatPayType(pt);
                  setCatUnit(pt === "daily" ? "day" : "kg");
                }}
                className="input-field !min-h-[42px]"
              >
                <option value="daily">Daily Wage</option>
                <option value="piece_rate">Piece-Rate</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#525852]">
                Default Rate (₹)
              </label>
              <input
                type="number"
                required
                min="1"
                placeholder="950"
                value={catRate}
                onChange={(e) => setCatRate(e.target.value)}
                className="input-field !min-h-[42px] font-mono-num"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#525852]">
                Unit Label
              </label>
              <input
                type="text"
                required
                value={catUnit}
                onChange={(e) => setCatUnit(e.target.value)}
                className="input-field !min-h-[42px]"
              />
            </div>
            <button
              type="submit"
              disabled={isPending}
              className="btn-primary flex min-h-[42px] items-center justify-center gap-1.5 text-sm"
            >
              <Plus className="h-4 w-4" />
              Add Tier
            </button>
          </div>

          {role === "owner" && (
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#161A17]">
              <input
                type="checkbox"
                checked={catIsOwnerOnly}
                onChange={(e) => setCatIsOwnerOnly(e.target.checked)}
                className="h-4 w-4 rounded border-[#CCC7BC] accent-[#1F3A2E]"
              />
              <span>Owner-only / Managerial role</span>
              <span className="text-[#525852]">
                (Hidden from Field Managers in roster, attendance &amp; advances)
              </span>
            </label>
          )}
        </form>
      </section>

      {/* Middle Row: Worker Roster + Task Planner */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Worker Roster */}
        <section className="card-ledger p-5 lg:col-span-6">
          <div className="flex items-center gap-2 border-b border-[#E2DFD7] pb-3">
            <Users className="h-4 w-4 text-[#1F3A2E]" />
            <h2 className="font-editorial text-xl font-semibold">
              Worker Roster ({data.workers.length})
            </h2>
          </div>

          <div className="mt-3 max-h-[280px] divide-y divide-[#F1EFEA] overflow-y-auto">
            {data.workers.map((w) => (
              <div
                key={w.id}
                className="flex items-center justify-between py-2.5 text-sm"
              >
                <div>
                  <div className="font-semibold text-[#161A17]">{w.name}</div>
                  <div className="text-xs text-[#525852]">
                    {w.category?.name} ·{" "}
                    <span className="font-mono-num">
                      {formatINR(
                        w.customRateOverride ?? w.category?.defaultRate ?? 0
                      )}
                      /{w.category?.unitLabel}
                    </span>
                    {w.customRateOverride ? " (Override)" : ""}
                    {w.phone ? ` · ${w.phone}` : ""}
                  </div>
                </div>
                {role === "owner" && (
                  <button
                    type="button"
                    onClick={() => runSafe(() => deleteWorker(w.id))}
                    className="text-[#767C75] hover:text-[#B44332]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!workerName || !workerCatId) return;
              runSafe(async () => {
                await createWorker({
                  categoryId: workerCatId,
                  name: workerName,
                  phone: workerPhone,
                  customRateOverride: workerOverride
                    ? Number(workerOverride)
                    : null,
                });
                setWorkerName("");
                setWorkerPhone("");
                setWorkerOverride("");
              }, "Worker added to roster");
            }}
            className="mt-4 space-y-2.5 border-t border-[#E2DFD7] pt-3"
          >
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                placeholder="Worker Full Name"
                value={workerName}
                onChange={(e) => setWorkerName(e.target.value)}
                className="input-field !min-h-[40px] text-xs"
              />
              <input
                type="text"
                placeholder="Phone (+91 ...)"
                value={workerPhone}
                onChange={(e) => setWorkerPhone(e.target.value)}
                className="input-field !min-h-[40px] text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={workerCatId}
                onChange={(e) => setWorkerCatId(e.target.value)}
                className="input-field !min-h-[40px] text-xs"
              >
                {data.workerCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({formatINR(c.defaultRate)})
                  </option>
                ))}
              </select>
              <input
                type="number"
                placeholder="Optional Rate Override ₹"
                value={workerOverride}
                onChange={(e) => setWorkerOverride(e.target.value)}
                className="input-field !min-h-[40px] text-xs font-mono-num"
              />
            </div>
            <button
              type="submit"
              disabled={isPending}
              className="btn-primary min-h-[42px] w-full text-xs"
            >
              + Add Worker
            </button>
          </form>
        </section>

        {/* Task Planner */}
        <section className="card-ledger p-5 lg:col-span-6">
          <div className="flex items-center gap-2 border-b border-[#E2DFD7] pb-3">
            <ClipboardCheck className="h-4 w-4 text-[#1F3A2E]" />
            <h2 className="font-editorial text-xl font-semibold">
              Task Planner ({data.tasks.length})
            </h2>
          </div>

          <div className="mt-3 max-h-[280px] divide-y divide-[#F1EFEA] overflow-y-auto">
            {data.tasks.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-2 py-2.5 text-xs"
              >
                <div>
                  <div className="font-semibold text-[#161A17]">{t.title}</div>
                  <div className="text-[#525852]">
                    {formatReadableDate(t.scheduledDate)} ·{" "}
                    {t.plot?.name ?? "Estate-wide"}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={t.status}
                    onChange={(e) =>
                      runSafe(() =>
                        updateTaskStatus({
                          id: t.id,
                          status: e.target.value as TaskStatus,
                        })
                      )
                    }
                    className="rounded border border-[#CCC7BC] bg-white px-2 py-1 text-xs font-semibold"
                  >
                    <option value="planned">Planned</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                  {role === "owner" && (
                    <button
                      type="button"
                      onClick={() => runSafe(() => deleteTask(t.id))}
                      className="text-[#767C75] hover:text-[#B44332]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!taskTitle) return;
              runSafe(async () => {
                await createTask({
                  plotId: taskPlotId || null,
                  title: taskTitle,
                  scheduledDate: taskDate,
                });
                setTaskTitle("");
              }, "Task scheduled");
            }}
            className="mt-4 space-y-2.5 border-t border-[#E2DFD7] pt-3"
          >
            <input
              type="text"
              required
              placeholder="Task Title (e.g. Shade Lopping Block B)"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              className="input-field !min-h-[40px] text-xs"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={taskPlotId}
                onChange={(e) => setTaskPlotId(e.target.value)}
                className="input-field !min-h-[40px] text-xs"
              >
                <option value="">Estate-wide</option>
                {data.plots.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={taskDate}
                onChange={(e) => setTaskDate(e.target.value)}
                className="input-field !min-h-[40px] text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={isPending}
              className="btn-primary min-h-[42px] w-full text-xs"
            >
              + Schedule Task
            </button>
          </form>
        </section>
      </div>

      {/* Bottom Row: Farm Profile & Plots (Owner Editable, Manager View-Only) */}
      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (role !== "owner") return;
            runSafe(
              () =>
                updateFarmProfile({
                  name: farmName,
                  location: farmLoc,
                  totalAreaAcres: Number(farmArea),
                  primaryCrops: farmCrops,
                  paydayOfWeek: Number(payday),
                }),
              "Farm profile updated"
            );
          }}
          className="card-ledger space-y-3 p-5 lg:col-span-5"
        >
          <div className="flex items-center justify-between border-b border-[#E2DFD7] pb-3">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-[#1F3A2E]" />
              <h2 className="font-editorial text-xl font-semibold">
                Farm Profile
              </h2>
            </div>
            {role === "manager" && (
              <span className="inline-flex items-center gap-1 rounded bg-[#F1EFEA] px-2 py-0.5 text-[11px] font-semibold text-[#525852]">
                <Lock className="h-3 w-3" /> Owner Only
              </span>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#525852]">
              Estate Name
            </label>
            <input
              type="text"
              disabled={role !== "owner"}
              value={farmName}
              onChange={(e) => setFarmName(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#525852]">
              Location
            </label>
            <input
              type="text"
              disabled={role !== "owner"}
              value={farmLoc}
              onChange={(e) => setFarmLoc(e.target.value)}
              className="input-field"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#525852]">
                Total Acreage
              </label>
              <input
                type="number"
                step="0.5"
                disabled={role !== "owner"}
                value={farmArea}
                onChange={(e) => setFarmArea(e.target.value)}
                className="input-field font-mono-num"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#525852]">
                Weekly Payday
              </label>
              <select
                disabled={role !== "owner"}
                value={payday}
                onChange={(e) => setPayday(e.target.value)}
                className="input-field"
              >
                {DAY_NAMES.map((d, idx) => (
                  <option key={d} value={idx}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#525852]">
              Primary Crops
            </label>
            <input
              type="text"
              disabled={role !== "owner"}
              value={farmCrops}
              onChange={(e) => setFarmCrops(e.target.value)}
              className="input-field"
            />
          </div>
          {role === "owner" && (
            <button
              type="submit"
              disabled={isPending}
              className="btn-primary min-h-[44px] w-full text-sm"
            >
              Save Farm Profile
            </button>
          )}
        </form>

        {/* Plots / Blocks */}
        <section className="card-ledger p-5 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#E2DFD7] pb-3">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#1F3A2E]" />
              <h2 className="font-editorial text-xl font-semibold">
                Plots &amp; Blocks ({data.plots.length})
              </h2>
            </div>
            {role === "manager" && (
              <span className="inline-flex items-center gap-1 rounded bg-[#F1EFEA] px-2 py-0.5 text-[11px] font-semibold text-[#525852]">
                <Lock className="h-3 w-3" /> Owner Only
              </span>
            )}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {data.plots.map((plot) => (
              <div
                key={plot.id}
                className="flex items-start justify-between rounded-lg border border-[#E2DFD7] bg-[#F8F7F4] p-3.5"
              >
                <div>
                  <div className="font-semibold text-[#161A17]">{plot.name}</div>
                  <div className="text-xs text-[#525852]">
                    {plot.cropType} ·{" "}
                    <span className="font-mono-num">{plot.areaAcres} acres</span>
                  </div>
                  {plot.notes && (
                    <p className="mt-1 text-[11px] text-[#767C75]">{plot.notes}</p>
                  )}
                </div>
                {role === "owner" && (
                  <button
                    type="button"
                    onClick={() => runSafe(() => deletePlot(plot.id))}
                    className="text-[#767C75] hover:text-[#B44332]"
                    title="Delete plot"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {role === "owner" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!plotName || !plotCrop) return;
                runSafe(async () => {
                  await createPlot({
                    name: plotName,
                    cropType: plotCrop,
                    areaAcres: Number(plotArea) || 1,
                  });
                  setPlotName("");
                  setPlotCrop("");
                  setPlotArea("");
                }, "Plot added");
              }}
              className="mt-4 grid items-end gap-2.5 border-t border-[#E2DFD7] pt-4 sm:grid-cols-4"
            >
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#525852]">
                  Plot Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="Block D – Cardamom"
                  value={plotName}
                  onChange={(e) => setPlotName(e.target.value)}
                  className="input-field !min-h-[40px] text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#525852]">
                  Crop Type
                </label>
                <input
                  type="text"
                  required
                  placeholder="Green Cardamom"
                  value={plotCrop}
                  onChange={(e) => setPlotCrop(e.target.value)}
                  className="input-field !min-h-[40px] text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#525852]">
                  Area (Acres)
                </label>
                <input
                  type="number"
                  step="0.5"
                  required
                  placeholder="4.5"
                  value={plotArea}
                  onChange={(e) => setPlotArea(e.target.value)}
                  className="input-field !min-h-[40px] text-xs font-mono-num"
                />
              </div>
              <button
                type="submit"
                disabled={isPending}
                className="btn-primary min-h-[40px] text-xs"
              >
                + Add Plot
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
