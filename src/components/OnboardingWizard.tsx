"use client";

import { useState, useTransition } from "react";
import { ArrowRight, Check, Layers, LogOut, Sprout } from "lucide-react";
import { completeOnboarding, signOutAction } from "@/actions/auth";
import type { PayType } from "@/lib/types";

interface OnboardingWizardProps {
  defaultOwnerName: string;
  userEmail: string;
}

const STARTER_TIERS: Array<{
  key: string;
  name: string;
  payType: PayType;
  defaultRate: number;
  unitLabel: string;
}> = [
  {
    key: "tapper",
    name: "Skilled Tapper",
    payType: "daily",
    defaultRate: 900,
    unitLabel: "day",
  },
  {
    key: "general",
    name: "General Labor",
    payType: "daily",
    defaultRate: 650,
    unitLabel: "day",
  },
  {
    key: "harvester",
    name: "Harvester (Piece-Rate)",
    payType: "piece_rate",
    defaultRate: 14,
    unitLabel: "kg",
  },
  {
    key: "sprayer",
    name: "Mist Sprayer",
    payType: "daily",
    defaultRate: 850,
    unitLabel: "day",
  },
];

export function OnboardingWizard({
  defaultOwnerName,
  userEmail,
}: OnboardingWizardProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Step 1
  const [ownerName, setOwnerName] = useState(defaultOwnerName);
  const [farmName, setFarmName] = useState("");
  const [location, setLocation] = useState("");
  const [primaryCrops, setPrimaryCrops] = useState("");
  const [totalAreaAcres, setTotalAreaAcres] = useState("15");

  // Step 2
  const [plotName, setPlotName] = useState("Block A");
  const [plotCropType, setPlotCropType] = useState("");
  const [plotAreaAcres, setPlotAreaAcres] = useState("8");
  const [selectedTierKeys, setSelectedTierKeys] = useState<string[]>([
    "tapper",
    "general",
  ]);

  function toggleTier(key: string) {
    setSelectedTierKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  function handleNextStep(e: React.FormEvent) {
    e.preventDefault();
    if (!farmName.trim() || !location.trim() || !primaryCrops.trim()) {
      setErrorMsg("Please fill in your Estate Name, District, and Primary Crops.");
      return;
    }
    setErrorMsg(null);
    if (!plotCropType) {
      setPlotCropType(primaryCrops.split(",")[0].trim());
    }
    setStep(2);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    startTransition(async () => {
      try {
        await completeOnboarding({
          ownerName,
          farmName,
          location,
          primaryCrops,
          totalAreaAcres: Number(totalAreaAcres) || 1,
          plotName,
          plotCropType,
          plotAreaAcres: Number(plotAreaAcres) || 1,
          starterCategories: STARTER_TIERS.filter((t) =>
            selectedTierKeys.includes(t.key)
          ).map(({ name, payType, defaultRate, unitLabel }) => ({
            name,
            payType,
            defaultRate,
            unitLabel,
          })),
        });
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Failed to create estate.");
      }
    });
  }

  return (
    <main className="min-h-screen bg-[#F8F7F4] px-4 py-10">
      <div className="mx-auto max-w-2xl space-y-6">
        {/* Top bar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#1F3A2E] text-[#F6DF9F]">
              <Sprout className="h-5 w-5" />
            </div>
            <div>
              <div className="font-editorial text-xl font-semibold text-[#161A17]">
                V Farm Setup
              </div>
              <div className="text-xs text-[#525852]">
                Signed in as {userEmail}
              </div>
            </div>
          </div>
          <form action={signOutAction}>
            <button
              type="submit"
              className="btn-secondary flex min-h-[40px] items-center gap-1.5 px-3 text-xs"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </form>
        </div>

        {/* Step Indicator */}
        <div className="grid grid-cols-2 gap-3">
          <div
            className={`rounded-lg border px-4 py-3 text-xs font-semibold ${
              step === 1
                ? "border-[#1F3A2E] bg-[#1F3A2E] text-white"
                : "border-[#E2DFD7] bg-white text-[#1F6E4A]"
            }`}
          >
            Step 1 of 2 · Estate &amp; Owner Profile
          </div>
          <div
            className={`rounded-lg border px-4 py-3 text-xs font-semibold ${
              step === 2
                ? "border-[#1F3A2E] bg-[#1F3A2E] text-white"
                : "border-[#E2DFD7] bg-white text-[#525852]"
            }`}
          >
            Step 2 of 2 · First Plot &amp; Pay Tiers
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-lg border border-[#EFC7C1] bg-[#FDF2F0] px-4 py-3 text-xs font-semibold text-[#B44332]">
            {errorMsg}
          </div>
        )}

        {step === 1 ? (
          <form
            onSubmit={handleNextStep}
            className="card-ledger space-y-4 p-6 sm:p-8"
          >
            <div>
              <h1 className="font-editorial text-2xl font-semibold text-[#161A17]">
                Register Your Farm or Estate
              </h1>
              <p className="mt-1 text-xs text-[#525852]">
                Create your private multi-tenant estate ledger. You can invite
                Field Managers right after setup.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#525852]">
                  Owner Full Name
                </label>
                <input
                  type="text"
                  required
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#525852]">
                  Estate / Farm Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Nilgiri Ridge Estate"
                  value={farmName}
                  onChange={(e) => setFarmName(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#525852]">
                  Location / District
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Kalpetta, Wayanad, Kerala"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#525852]">
                  Total Acreage
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  required
                  value={totalAreaAcres}
                  onChange={(e) => setTotalAreaAcres(e.target.value)}
                  className="input-field font-mono-num"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#525852]">
                Primary Crops
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Rubber, Arabica Coffee, Black Pepper"
                value={primaryCrops}
                onChange={(e) => setPrimaryCrops(e.target.value)}
                className="input-field"
              />
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="btn-primary flex min-h-[48px] items-center gap-2 px-6 text-sm"
              >
                Continue to First Plot
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </form>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="card-ledger space-y-5 p-6 sm:p-8"
          >
            <div className="flex items-center gap-2">
              <Layers className="h-5 w-5 text-[#1F3A2E]" />
              <div>
                <h2 className="font-editorial text-2xl font-semibold text-[#161A17]">
                  First Plot &amp; Starter Pay Categories
                </h2>
                <p className="text-xs text-[#525852]">
                  Every attendance entry, fertilizer application, and harvest
                  sale maps back to a plot.
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#525852]">
                  Plot / Block Name
                </label>
                <input
                  type="text"
                  required
                  value={plotName}
                  onChange={(e) => setPlotName(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#525852]">
                  Crop Type
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Natural Rubber"
                  value={plotCropType}
                  onChange={(e) => setPlotCropType(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#525852]">
                  Plot Area (Acres)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  required
                  value={plotAreaAcres}
                  onChange={(e) => setPlotAreaAcres(e.target.value)}
                  className="input-field font-mono-num"
                />
              </div>
            </div>

            <div className="space-y-2.5 border-t border-[#E2DFD7] pt-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#525852]">
                Optional Starter Worker Pay Categories
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {STARTER_TIERS.map((tier) => {
                  const selected = selectedTierKeys.includes(tier.key);
                  return (
                    <button
                      key={tier.key}
                      type="button"
                      onClick={() => toggleTier(tier.key)}
                      className={`flex min-h-[54px] items-center justify-between rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                        selected
                          ? "border-[#1F3A2E] bg-[#E7F4EC]/60"
                          : "border-[#D6D2C8] bg-white hover:bg-[#F8F7F4]"
                      }`}
                    >
                      <div>
                        <div className="text-xs font-bold text-[#161A17]">
                          {tier.name}
                        </div>
                        <div className="font-mono-num text-[11px] text-[#525852]">
                          ₹{tier.defaultRate}/{tier.unitLabel} ·{" "}
                          {tier.payType.replace("_", " ")}
                        </div>
                      </div>
                      <div
                        className={`flex h-6 w-6 items-center justify-center rounded border ${
                          selected
                            ? "border-[#1F3A2E] bg-[#1F3A2E] text-white"
                            : "border-[#CCC7BC] bg-white text-transparent"
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="btn-secondary min-h-[48px] px-5 text-sm"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="btn-primary min-h-[48px] px-6 text-sm"
              >
                {isPending ? "Creating Estate..." : "Launch V Farm"}
              </button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
