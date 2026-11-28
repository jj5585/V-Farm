export function formatINR(amount: number, showDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);
  const formatted = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(abs);
  return safe < 0 ? `-${formatted}` : formatted;
}

export function formatNumberIN(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 2,
  }).format(safe);
}

const IST_TIMEZONE = "Asia/Kolkata";

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const LONG_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export function todayISO(): string {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "11";
  const d = parts.find((p) => p.type === "day")?.value ?? "28";
  return `${y}-${m}-${d}`;
}

export const getTodayIST = todayISO;

export function addDaysYMD(ymd: string, deltaDays: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function getISTParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: IST_TIMEZONE,
    year: "numeric",
    month: "numeric",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(date);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const monthIdx = Math.max(0, Math.min(11, Number(get("month")) - 1));
  return {
    year: get("year"),
    monthShort: SHORT_MONTHS[monthIdx],
    monthLong: LONG_MONTHS[monthIdx],
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    dayPeriod: get("dayPeriod").toUpperCase() || "AM",
  };
}

export function formatDate(ymd: string): string {
  if (!ymd) return "";
  const [y, m, d] = ymd.split("-").map(Number);
  // Noon IST (06:30 UTC) avoids any boundary shift across timezones
  const dt = new Date(Date.UTC(y, m - 1, d, 6, 30));
  const p = getISTParts(dt);
  return `${p.day} ${p.monthShort} ${p.year}`;
}

export const formatReadableDate = formatDate;

export function formatShortDate(ymd: string): string {
  if (!ymd) return "";
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 6, 30));
  const p = getISTParts(dt);
  return `${p.day} ${p.monthShort}`;
}

export function formatMonthYearIST(year: number, month1Based: number): string {
  const dt = new Date(Date.UTC(year, month1Based - 1, 15, 6, 30));
  const p = getISTParts(dt);
  return `${p.monthLong} ${p.year}`;
}

export function formatShortDateFromISO(iso: string): string {
  if (!iso) return "";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  const p = getISTParts(dt);
  return `${p.day} ${p.monthShort}`;
}

export function formatDateTimeIST(iso: string): string {
  if (!iso) return "";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  const p = getISTParts(dt);
  return `${p.day} ${p.monthShort}, ${p.hour}:${p.minute} ${p.dayPeriod}`;
}

export const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export const EXPENSE_CATEGORY_LABELS: Record<string, string> = {
  fuel: "Fuel & Diesel",
  machinery_rent: "Machinery Hire",
  repair: "Repairs & Spares",
  seeds: "Seeds & Saplings",
  transport: "Transport & Freight",
  electricity: "Electricity & Pump",
  tools: "Tools & Hardware",
  misc: "Miscellaneous",
};

export const PAYMENT_MODE_LABELS: Record<string, string> = {
  cash: "Cash",
  upi: "UPI",
  bank: "Bank Transfer",
  credit: "Store Credit",
};
