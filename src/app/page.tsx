import { getAuthContext } from "@/lib/auth";
import { getFarmBootstrapData } from "@/lib/queries";
import { getTodayIST } from "@/lib/format";
import { FarmOSApp } from "@/components/FarmOSApp";
import type { TabKey } from "@/lib/types";

export const dynamic = "force-dynamic";

const OWNER_TABS: TabKey[] = [
  "overview",
  "field",
  "attendance",
  "rain",
  "fertilizers",
  "ledger",
  "setup",
];

const MANAGER_TABS: TabKey[] = [
  "field",
  "attendance",
  "rain",
  "fertilizers",
  "ledger",
  "setup",
];

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; tab?: string }>;
}) {
  const ctx = await getAuthContext();
  const params = await searchParams;
  const data = await getFarmBootstrapData(ctx.farm.id, ctx.role);

  if (!data) {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-6 text-center">
        <div className="card-ledger w-full p-8">
          <h1 className="font-editorial text-3xl font-semibold text-[#1F3A2E]">
            Estate Not Found
          </h1>
          <p className="mt-3 text-sm text-[#525852]">
            Your farm workspace could not be loaded. Please sign in again or
            complete onboarding.
          </p>
        </div>
      </main>
    );
  }

  const allowedTabs = ctx.role === "owner" ? OWNER_TABS : MANAGER_TABS;
  const defaultTab: TabKey = ctx.role === "owner" ? "overview" : "field";
  const initialTab: TabKey = allowedTabs.includes(params.tab as TabKey)
    ? (params.tab as TabKey)
    : defaultTab;

  const initialPreviewMode =
    ctx.role === "owner" && (params.mode === "field" || initialTab === "field")
      ? "field"
      : ctx.role === "owner"
      ? "owner"
      : "field";

  return (
    <FarmOSApp
      data={data}
      today={getTodayIST()}
      authRole={ctx.role}
      currentUser={ctx.user}
      initialPreviewMode={initialPreviewMode}
      initialTab={initialTab}
    />
  );
}
