"use client";

import { useState } from "react";
import {
  BarChart3,
  CalendarDays,
  ClipboardCheck,
  LogOut,
  MessageSquareShare,
  ReceiptIndianRupee,
  Settings2,
  ShieldCheck,
  Sprout,
  UserCheck,
  Users,
} from "lucide-react";
import { signOutAction } from "@/actions/auth";
import type { FarmBootstrapData, Role, TabKey, UserDTO } from "@/lib/types";
import { OwnerDashboard } from "./OwnerDashboard";
import { ManagerFieldConsole } from "./ManagerFieldConsole";
import { AttendancePayroll } from "./AttendancePayroll";
import { RainCalendar } from "./RainCalendar";
import { FertilizerLedger } from "./FertilizerLedger";
import { ExpensesHarvests } from "./ExpensesHarvests";
import { FarmSetup } from "./FarmSetup";
import { WhatsAppModal } from "./WhatsAppModal";

interface FarmOSAppProps {
  data: FarmBootstrapData;
  today: string;
  authRole: Role;
  currentUser: UserDTO;
  initialPreviewMode: "owner" | "field";
  initialTab: TabKey;
}

export function FarmOSApp({
  data,
  today,
  authRole,
  currentUser,
  initialPreviewMode,
  initialTab,
}: FarmOSAppProps) {
  // Owners can preview Field Mode; Managers are strictly locked to Field Mode
  const [viewMode, setViewMode] = useState<"owner" | "field">(
    authRole === "owner" ? initialPreviewMode : "field"
  );
  const [tab, setTab] = useState<TabKey>(initialTab);
  const [whatsAppOpen, setWhatsAppOpen] = useState(false);

  function syncUrl(nextMode: "owner" | "field", nextTab: TabKey) {
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.delete("role");
      if (authRole === "owner") {
        url.searchParams.set("mode", nextMode);
      } else {
        url.searchParams.delete("mode");
      }
      url.searchParams.set("tab", nextTab);
      window.history.replaceState({}, "", url.toString());
    }
  }

  function handleOwnerModeToggle(nextMode: "owner" | "field") {
    if (authRole !== "owner") return;
    setViewMode(nextMode);
    const nextTab: TabKey =
      nextMode === "field" && tab === "overview"
        ? "field"
        : nextMode === "owner" && tab === "field"
        ? "overview"
        : tab;
    setTab(nextTab);
    syncUrl(nextMode, nextTab);
  }

  function handleSelectTab(nextTab: TabKey) {
    if (authRole !== "owner" && nextTab === "overview") return;
    setTab(nextTab);
    syncUrl(viewMode, nextTab);
  }

  const navItems: Array<{ key: TabKey; label: string; icon: React.ReactNode }> =
    viewMode === "owner" && authRole === "owner"
      ? [
          {
            key: "overview",
            label: "P&L Overview",
            icon: <BarChart3 className="h-4 w-4" />,
          },
          {
            key: "attendance",
            label: "Attendance & Payroll",
            icon: <Users className="h-4 w-4" />,
          },
          {
            key: "rain",
            label: "Rain Calendar",
            icon: <CalendarDays className="h-4 w-4" />,
          },
          {
            key: "fertilizers",
            label: "Fertilizers & Stock",
            icon: <Sprout className="h-4 w-4" />,
          },
          {
            key: "ledger",
            label: "Expenses & Harvests",
            icon: <ReceiptIndianRupee className="h-4 w-4" />,
          },
          {
            key: "setup",
            label: "Farm Setup & Team",
            icon: <Settings2 className="h-4 w-4" />,
          },
        ]
      : [
          {
            key: "field",
            label: "Field Console",
            icon: <ClipboardCheck className="h-4 w-4" />,
          },
          {
            key: "attendance",
            label: "Attendance & Advances",
            icon: <Users className="h-4 w-4" />,
          },
          {
            key: "rain",
            label: "Rain Calendar",
            icon: <CalendarDays className="h-4 w-4" />,
          },
          {
            key: "fertilizers",
            label: "Fertilizers & Stock",
            icon: <Sprout className="h-4 w-4" />,
          },
          {
            key: "ledger",
            label: "Expenses & Harvests",
            icon: <ReceiptIndianRupee className="h-4 w-4" />,
          },
          {
            key: "setup",
            label: "Tiers & Tasks",
            icon: <Settings2 className="h-4 w-4" />,
          },
        ];

  return (
    <div className="min-h-screen bg-[#F8F7F4]">
      {/* Persistent Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E2DFD7] bg-[#FFFFFF]/95 backdrop-blur">
        <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3 py-3">
            {/* Brand + Authenticated User */}
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#1F3A2E] text-[#F6DF9F]">
                <Sprout className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-editorial text-xl font-semibold tracking-tight text-[#161A17]">
                    V Farm
                  </span>
                  <span className="hidden rounded border border-[#E2DFD7] bg-[#F8F7F4] px-2 py-0.5 text-[11px] font-semibold text-[#525852] sm:inline-block">
                    {data.farm.name}
                  </span>
                </div>
                <p className="text-[11px] text-[#525852]">
                  <strong className="text-[#161A17]">{currentUser.name}</strong>{" "}
                  · {authRole === "owner" ? "Estate Owner" : "Field Manager"}
                </p>
              </div>
            </div>

            {/* Right Actions: Owner Field Mode Toggle (Owners only) + WhatsApp + Sign Out */}
            <div className="flex flex-wrap items-center gap-2">
              {authRole === "owner" ? (
                <div
                  role="group"
                  aria-label="Preview mode"
                  className="inline-flex rounded-lg border border-[#D6D2C8] bg-[#F1EFEA] p-1"
                >
                  <button
                    type="button"
                    onClick={() => handleOwnerModeToggle("owner")}
                    className={`flex min-h-[38px] items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors ${
                      viewMode === "owner"
                        ? "bg-[#1F3A2E] text-white"
                        : "text-[#525852] hover:text-[#161A17]"
                    }`}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Owner View
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOwnerModeToggle("field")}
                    className={`flex min-h-[38px] items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors ${
                      viewMode === "field"
                        ? "bg-[#1F3A2E] text-white"
                        : "text-[#525852] hover:text-[#161A17]"
                    }`}
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    Field Mode
                  </button>
                </div>
              ) : (
                <span className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D6D2C8] bg-[#F1EFEA] px-3 text-xs font-semibold text-[#1F3A2E]">
                  <UserCheck className="h-3.5 w-3.5" />
                  Field Manager
                </span>
              )}

              <button
                type="button"
                onClick={() => setWhatsAppOpen(true)}
                className="btn-secondary flex min-h-[42px] items-center gap-1.5 border-[#C89B3C] bg-[#FDF8EB] px-3.5 text-xs font-bold text-[#7D5C14] hover:bg-[#F9EECA]"
              >
                <MessageSquareShare className="h-4 w-4" />
                <span className="hidden md:inline">7:00 PM WhatsApp Summary</span>
                <span className="md:hidden">WhatsApp</span>
              </button>

              <form action={signOutAction}>
                <button
                  type="submit"
                  className="btn-secondary flex min-h-[42px] items-center gap-1.5 px-3 text-xs"
                  title="Sign out"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </form>
            </div>
          </div>

          {/* Primary Navigation Tabs */}
          <nav
            aria-label="Farm modules"
            className="-mb-px flex gap-1 overflow-x-auto pb-0"
          >
            {navItems.map((item) => {
              const isActive = tab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleSelectTab(item.key)}
                  className={`flex min-h-[44px] shrink-0 items-center gap-2 border-b-2 px-3.5 text-xs font-semibold transition-colors sm:text-sm ${
                    isActive
                      ? "border-[#1F3A2E] text-[#1F3A2E]"
                      : "border-transparent text-[#525852] hover:border-[#CCC7BC] hover:text-[#161A17]"
                  }`}
                >
                  {item.icon}
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:px-8">
        {tab === "overview" && authRole === "owner" && (
          <OwnerDashboard
            data={data}
            today={today}
            onNavigateTab={handleSelectTab}
            onOpenWhatsApp={() => setWhatsAppOpen(true)}
          />
        )}
        {tab === "field" && (
          <ManagerFieldConsole
            data={data}
            today={today}
            onNavigateTab={handleSelectTab}
            onOpenWhatsApp={() => setWhatsAppOpen(true)}
          />
        )}
        {tab === "attendance" && (
          <AttendancePayroll data={data} today={today} role={authRole} />
        )}
        {tab === "rain" && (
          <RainCalendar data={data} today={today} role={authRole} />
        )}
        {tab === "fertilizers" && (
          <FertilizerLedger data={data} today={today} role={authRole} />
        )}
        {tab === "ledger" && (
          <ExpensesHarvests data={data} today={today} role={authRole} />
        )}
        {tab === "setup" && (
          <FarmSetup
            data={data}
            today={today}
            role={authRole}
            currentUserId={currentUser.id}
          />
        )}
      </main>

      <WhatsAppModal
        open={whatsAppOpen}
        onClose={() => setWhatsAppOpen(false)}
        data={data}
        defaultDate={today}
      />
    </div>
  );
}
