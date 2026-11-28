# Farm Management Dashboard (FarmOS) — Product & Technical Blueprint

## 1. Product Overview

### Vision
A lightweight, mobile-first **Farm Operating System (ERP-lite)** designed to bridge the operational and trust gap between **remote Farm Owners** and **on-site Farm Managers**, ensuring every rupee spent and every day's work is fully traceable.

### Core Problem
Medium-to-large farms, estates, and plantations managed by hired supervisors suffer from:
* Opaque daily labor logs and manual wage/advance disputes.
* Unstructured paper ledgers that remote owners cannot inspect in real time.
* Forgotten fertilizer schedules and untracked input quantities, unit rates, and costs.
* Zero visibility into true Profit & Loss (P&L) because labor, fertilizer, and miscellaneous farm expenses are scattered or unrecorded.
* Lack of historical correlation between weather (rain), labor spend, and farm output.

### Target Users
1. **Farm Owner (Admin / Remote):** Absentee landowners, estate owners, or agribusiness operators who need full financial traceability, daily work visibility, and P&L analytics.
2. **Farm Manager (Field Operator):** On-site supervisors who need a fast, low-friction, offline-capable mobile interface to log attendance, work, rain, input quantities/rates, and bills.

---

## 2. User Roles & Permissions

| Feature | Farm Owner | Farm Manager |
| :--- | :--- | :--- |
| Create/Edit Farm & Plots | Yes | No |
| Plan Weekly/Monthly Tasks | Yes | View & Mark Complete |
| Create Worker Pay Categories (Types) | Yes | Yes (with Owner audit log) |
| Add/Edit Workers & Assign Categories | Yes | Yes (or Request) |
| Mark Daily Attendance & Work | View / Override | Yes |
| Log Cash Advances | Yes | Yes (with Owner alert) |
| Approve Weekly Payroll | Yes | View Only |
| Log Rain & Weather | Yes | Yes |
| Manage Fertilizer Catalog & Unit Rates | Yes | Yes (with Owner audit log) |
| Create Fertilizer Mix Presets | Yes | Yes |
| Log Fertilizer Applications (Qty & Rate) | Yes | Yes |
| Log Other Farm Expenses & Receipt Bills | Yes | Yes (with Owner alert) |
| Log Harvest Yield & Sales Revenue | Yes | Yes (Pending Owner Verify) |
| View Financial Summaries, Ledger & P&L | Yes | No (or restricted) |

---

## 3. Core Functional Modules

### 3.1 Farm & Plot Setup
* **Farm Profile:** Name, location (GPS/village/district), total acreage, primary crops, currency, and default payday (e.g., Saturday).
* **Plots / Blocks:** Sub-divide the farm into distinct units (e.g., *Block A – Rubber*, *North Field – Paddy*).
* Every task, worker log, fertilizer application, expense, and harvest sale links back to a specific plot (or farm-wide overhead) for granular P&L tracking.

### 3.2 Task Planner & Daily Activity Log
* **Schedule View:** Owners can schedule upcoming tasks (e.g., *Monday: Harvesting Block A*, *Wednesday: Weeding Block B*).
* **Daily Log:** Managers check off scheduled tasks or add ad-hoc work done that day.
* **Proof of Work (Optional):** Attach 1-tap camera photos or short voice notes to any daily log entry.

### 3.3 Worker & Wage Engine
* **Pay-Based Worker Categories (Worker Types):**
  * Both the **Owner** and the **Manager** can create custom worker categories defined by pay model and rate (e.g., *Skilled Harvester – ₹900/day*, *General Helper – ₹600/day*, *Machine Operator – ₹1,200/day*, *Piece-Rate Picker – ₹12/kg*).
  * Updating a category's default rate can optionally update future wages for all workers in that tier, while keeping historical logs locked to the rate active on that date.
  * When a Manager creates or edits a worker category, the action is logged with their user ID and triggers a lightweight notification to the Owner for transparency.
* **Worker Directory:** Name, phone number, assigned **Worker Category**, and an optional individual rate override.
* **Daily Attendance:**
  * Statuses: `Full Day` ($1.0$), `Half Day` ($0.5$), `Absent` ($0.0$), plus optional overtime hours.
  * Support for **Piece-Rate Work:** Log units completed (e.g., kg harvested, trees tapped) multiplied by the category's unit rate.
  * **Quick-Switch Category (Optional):** Override a worker's category for a single day if they perform a different pay-tier job.
* **Advance (Loan) Tracking:** Log mid-week cash advances given to workers.
* **Automated Payroll Calculation:**

$$\text{Net Weekly Pay} = \sum (\text{Attendance} \times \text{Daily Rate}) + \sum (\text{Units} \times \text{Piece Rate}) + \text{Overtime} - \text{Advances}$$

* **Payout Ledger:** Mark weekly wages as `Paid` to reset the running balance and generate a clean audit history.

### 3.4 Rain & Activity Calendar
* **Visual Monthly Calendar:** Color-coded dates indicating rain intensity:
  * `None` (Clear)
  * `Light / Drizzle` (Light Blue)
  * `Heavy` (Dark Blue)
  * Optional numeric input for rainfall in $\text{mm}$.
* **Day Inspector:** Tapping any date opens a unified summary card showing:
  1. Rain status
  2. Workers present (grouped by category) & total wage cost
  3. Tasks completed
  4. Fertilizers/inputs applied (exact quantities, unit rates, and total cost)
  5. Any other expenses logged on that date

### 3.5 Fertilizer & Input Ledger (Rates, Quantities & Recipes)
* **Input Master Catalog:** Maintain a list of all fertilizers, manures, and agrochemicals with their measurement unit (`kg`, `bag`, `liter`, `ml`) and current unit rate (e.g., *Urea — ₹6/kg*, *Potash — ₹34/kg*, *Neem Cake — ₹25/kg*).
* **Custom Mix Presets (Recipes):** Save recurring fertilizer combinations as templates with default quantities (e.g., *"Pre-Monsoon Mix: Urea 50 kg + Potash 25 kg + Neem Cake 100 kg"*).
* **Exact Quantity & Rate Logging:**
  * When logging an application on a plot, the manager selects a preset or individual items and confirms the **exact quantity applied** and the **rate per unit** (auto-filled from the catalog, editable if market prices changed).
  * Each line item stores a **rate snapshot** so future price changes never distort historical cost reports:

$$\text{Line Item Cost} = \text{Quantity Applied} \times \text{Unit Rate Snapshot}$$

$$\text{Total Application Cost} = \sum_{i=1}^{n} (\text{Quantity}_i \times \text{Unit Rate}_i)$$

* **Bill / Receipt Attachment:** Optionally attach a photo of the fertilizer shop bill when updating rates or logging purchases.
* **Cycle Reminders:** Set follow-up intervals per plot (e.g., alert 60 days after last application).

### 3.6 Traceable Spend Ledger & Profit & Loss (P&L) Engine
To guarantee a true P&L, **every single rupee spent** on the farm must be traceable to a date, plot/farm, category, and the person who logged it.

* **Unified Spend Ledger (3 Cost Pillars):**
  1. **Labor Spend:** Auto-pulled from daily attendance logs & piece-rate wages.
  2. **Fertilizer & Input Spend:** Auto-pulled from fertilizer application logs ($\text{Quantity} \times \text{Unit Rate}$) and input purchases.
  3. **Other Operational Expenses:** Dedicated quick-log for miscellaneous farm spends—fuel/diesel, equipment hire/repairs, seeds/saplings, transport, electricity, and tools—capturing `category`, `quantity`, `unit_rate`, `total_amount`, `payment_mode` (`Cash`, `UPI`, `Bank`), `plot_id` (or `Farm-Wide`), `logged_by`, and optional `receipt_photo_url`.
* **Harvest & Revenue Logging:** Log harvest outputs per plot (`crop_type`, `quantity_sold`, `unit`, `sale_rate_per_unit`, `total_revenue`, `buyer_name`, `sale_date`).
* **Real-Time P&L Calculation (Farm-Wide & Per-Plot):**

$$\text{Total Revenue} = \sum (\text{Harvest Quantity Sold} \times \text{Sale Rate})$$

$$\text{Total Spend} = \text{Labor Cost} + \text{Fertilizer \& Input Cost} + \text{Other Operational Expenses}$$

$$\text{Net Profit / Loss} = \text{Total Revenue} - \text{Total Spend}$$

* **Drill-Down Traceability:** Owners can tap any figure on the P&L dashboard (e.g., *₹18,450 Fertilizer Spend in Block A*) to see the exact itemized list of dates, quantities, rates, receipts, and who logged each entry.

### 3.7 Owner Daily Digest
* Automated end-of-day summary (in-app notification + 1-tap WhatsApp shareable text format):
  > **Daily Farm Report — [Date]**
  > **Workers:** 6 present (2 Skilled, 4 Helpers) | **Wages:** ₹4,200
  > **Work:** Harvesting (Block A) — Completed
  > **Inputs (Block B):** Urea 50 kg @ ₹6/kg (₹300) + Potash 25 kg @ ₹34/kg (₹850) = **₹1,150**
  > **Other Spend:** Tractor Diesel 10 L @ ₹95/L = **₹950** *(Bill attached)*
  > **Total Day Spend:** **₹6,300** | **Rain:** Heavy (Afternoon)

---

## 4. Technical Architecture & Data Model

### Recommended Tech Stack (MVP)
* **Frontend:** Next.js (PWA) or React Native / Flutter (for native mobile & offline reliability).
* **Styling:** Tailwind CSS (large touch targets, high-contrast outdoor readability).
* **Backend & Auth:** Supabase (PostgreSQL + Row Level Security + Phone OTP Auth) or Firebase.
* **Offline-First Sync:** Local storage / IndexedDB (Web) or SQLite / WatermelonDB / PowerSync (Mobile) to queue logs offline and sync automatically when network returns.

### Core Database Schema (Relational / PostgreSQL)

```sql
-- 1. Users (Owners & Managers)
users (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT UNIQUE NOT NULL,
  role TEXT CHECK (role IN ('owner', 'manager')),
  created_at TIMESTAMP DEFAULT NOW()
)

-- 2. Farms
farms (
  id UUID PRIMARY KEY,
  owner_id UUID REFERENCES users(id),
  name TEXT NOT NULL,
  location TEXT,
  total_area_acres NUMERIC,
  payday_of_week INT DEFAULT 6 -- 6 = Saturday
)

-- 3. Farm Members (Linking Managers to Farms)
farm_members (
  farm_id UUID REFERENCES farms(id),
  user_id UUID REFERENCES users(id),
  role TEXT CHECK (role IN ('owner', 'manager')),
  PRIMARY KEY (farm_id, user_id)
)

-- 4. Plots / Blocks
plots (
  id UUID PRIMARY KEY,
  farm_id UUID REFERENCES farms(id),
  name TEXT NOT NULL,
  crop_type TEXT NOT NULL,
  area_acres NUMERIC
)

-- 5. Worker Categories (Pay-Based Worker Types)
worker_categories (
  id UUID PRIMARY KEY,
  farm_id UUID REFERENCES farms(id),
  name TEXT NOT NULL, -- e.g., "Skilled Harvester", "General Helper", "Piece-Rate Picker"
  pay_type TEXT CHECK (pay_type IN ('daily', 'piece_rate')) NOT NULL,
  default_rate NUMERIC NOT NULL,
  unit_label TEXT, -- e.g., "day", "kg", "tree"
  created_by UUID REFERENCES users(id), -- Can be Owner or Manager
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
)

-- 6. Workers
workers (
  id UUID PRIMARY KEY,
  farm_id UUID REFERENCES farms(id),
  category_id UUID REFERENCES worker_categories(id),
  name TEXT NOT NULL,
  phone TEXT,
  custom_rate_override NUMERIC, -- Optional: overrides category default_rate if set
  is_active BOOLEAN DEFAULT TRUE
)

-- 7. Tasks (Planned & Ad-hoc)
tasks (
  id UUID PRIMARY KEY,
  farm_id UUID REFERENCES farms(id),
  plot_id UUID REFERENCES plots(id),
  title TEXT NOT NULL,
  scheduled_date DATE NOT NULL,
  status TEXT CHECK (status IN ('planned', 'in_progress', 'completed', 'cancelled')),
  notes TEXT,
  photo_url TEXT
)

-- 8. Attendance & Daily Wage Entries
attendance_logs (
  id UUID PRIMARY KEY,
  farm_id UUID REFERENCES farms(id),
  worker_id UUID REFERENCES workers(id),
  category_id UUID REFERENCES worker_categories(id), -- Captures the worker type applied that day
  plot_id UUID REFERENCES plots(id),
  task_id UUID REFERENCES tasks(id),
  log_date DATE NOT NULL,
  attendance_value NUMERIC DEFAULT 1.0, -- 1.0 = Full, 0.5 = Half, 0 = Absent
  piece_units NUMERIC DEFAULT 0,
  applied_rate NUMERIC NOT NULL, -- Snapshot of the rate on that date
  calculated_wage NUMERIC NOT NULL,
  logged_by UUID REFERENCES users(id),
  created_at TIMESTAMP DEFAULT NOW()
)

-- 9. Worker Advances
worker_advances (
  id UUID PRIMARY KEY,
  worker_id UUID REFERENCES workers(id),
  amount NUMERIC NOT NULL,
  given_date DATE NOT NULL,
  is_deducted BOOLEAN DEFAULT FALSE,
  logged_by UUID REFERENCES users(id),
  notes TEXT
)

-- 10. Rain Logs
rain_logs (
  id UUID PRIMARY KEY,
  farm_id UUID REFERENCES farms(id),
  log_date DATE NOT NULL,
  intensity TEXT CHECK (intensity IN ('none', 'drizzle', 'heavy')),
  rainfall_mm NUMERIC,
  logged_by UUID REFERENCES users(id),
  UNIQUE (farm_id, log_date)
)

-- 11. Input Master Catalog (Fertilizers, Manures, Chemicals)
input_items (
  id UUID PRIMARY KEY,
  farm_id UUID REFERENCES farms(id),
  name TEXT NOT NULL, -- e.g., "Urea", "MOP Potash", "Neem Cake"
  category TEXT CHECK (category IN ('fertilizer', 'pesticide', 'manure', 'micronutrient', 'other')),
  unit TEXT NOT NULL, -- e.g., "kg", "bag", "liter", "ml"
  current_unit_rate NUMERIC NOT NULL, -- Default rate per unit
  updated_by UUID REFERENCES users(id),
  updated_at TIMESTAMP DEFAULT NOW()
)

-- 12. Fertilizer Presets (Recipes)
fertilizer_presets (
  id UUID PRIMARY KEY,
  farm_id UUID REFERENCES farms(id),
  name TEXT NOT NULL,
  -- Stores default item IDs & quantities: [{"input_item_id": "...", "default_qty": 50}]
  recipe_items JSONB NOT NULL,
  created_by UUID REFERENCES users(id)
)

-- 13. Fertilizer Application Logs (Header)
fertilizer_logs (
  id UUID PRIMARY KEY,
  farm_id UUID REFERENCES farms(id),
  plot_id UUID REFERENCES plots(id),
  preset_id UUID REFERENCES fertilizer_presets(id), -- Optional if custom mix
  applied_date DATE NOT NULL,
  total_cost NUMERIC NOT NULL, -- Sum of all line items
  next_reminder_date DATE,
  receipt_photo_url TEXT,
  notes TEXT,
  logged_by UUID REFERENCES users(id),
  created_at TIMESTAMP DEFAULT NOW()
)

-- 14. Fertilizer Application Line Items (Exact Qty & Rate Snapshot for P&L)
fertilizer_log_items (
  id UUID PRIMARY KEY,
  fertilizer_log_id UUID REFERENCES fertilizer_logs(id) ON DELETE CASCADE,
  input_item_id UUID REFERENCES input_items(id),
  item_name_snapshot TEXT NOT NULL,
  unit_snapshot TEXT NOT NULL,
  quantity NUMERIC NOT NULL,
  unit_rate_snapshot NUMERIC NOT NULL, -- Rate per unit at time of application
  line_total NUMERIC NOT NULL -- quantity * unit_rate_snapshot
)

-- 15. General Farm Expenses (Every Other Spend Traceable)
farm_expenses (
  id UUID PRIMARY KEY,
  farm_id UUID REFERENCES farms(id),
  plot_id UUID REFERENCES plots(id), -- Nullable for farm-wide overhead
  expense_date DATE NOT NULL,
  category TEXT CHECK (category IN ('fuel', 'machinery_rent', 'repair', 'seeds', 'transport', 'electricity', 'tools', 'misc')) NOT NULL,
  description TEXT NOT NULL,
  quantity NUMERIC DEFAULT 1,
  unit_rate NUMERIC NOT NULL,
  total_amount NUMERIC NOT NULL, -- quantity * unit_rate
  payment_mode TEXT CHECK (payment_mode IN ('cash', 'upi', 'bank', 'credit')),
  receipt_photo_url TEXT,
  logged_by UUID REFERENCES users(id),
  created_at TIMESTAMP DEFAULT NOW()
)

-- 16. Harvest Yield & Sales Revenue (Completes the P&L Loop)
harvest_sales (
  id UUID PRIMARY KEY,
  farm_id UUID REFERENCES farms(id),
  plot_id UUID REFERENCES plots(id),
  sale_date DATE NOT NULL,
  crop_type TEXT NOT NULL,
  quantity_sold NUMERIC NOT NULL,
  unit TEXT NOT NULL, -- e.g., "kg", "quintal", "ton", "bunch"
  sale_rate_per_unit NUMERIC NOT NULL,
  total_revenue NUMERIC NOT NULL, -- quantity_sold * sale_rate_per_unit
  buyer_name TEXT,
  receipt_photo_url TEXT,
  is_verified_by_owner BOOLEAN DEFAULT FALSE,
  logged_by UUID REFERENCES users(id),
  created_at TIMESTAMP DEFAULT NOW()
)
```

---

## 5. Core User Flows

### Manager's Daily Flow (Target: < 2 minutes/day)
1. **Setup (As needed):** Creates pay-based worker categories (e.g., *Sprayer – ₹850/day*) and updates fertilizer catalog rates when new stock is bought.
2. **Morning (8:00 AM):** Opens app $\rightarrow$ Sees today's planned tasks $\rightarrow$ Taps present workers from the roster (grouped by category) to mark attendance.
3. **Mid-day (As needed):**
   * Logs fertilizer applied $\rightarrow$ Picks preset or items $\rightarrow$ Confirms exact **quantity** and **unit rate** $\rightarrow$ Auto-calculates spend.
   * Logs any cash advance or miscellaneous expense (e.g., fuel, repair) with a 1-tap photo of the bill.
4. **Evening (5:30 PM):** Marks tasks complete $\rightarrow$ Taps rain status (`None` / `Drizzle` / `Heavy`) $\rightarrow$ Hits **"Submit Daily Log"**.

### Owner's Weekly & Monthly Flow
1. **Daily (7:00 PM):** Reviews the automated Daily Summary on mobile/WhatsApp showing exact wages, fertilizer qty/cost, other spends, and total day spend.
2. **Saturday (Payday):** Opens **Payroll Tab** $\rightarrow$ Reviews auto-calculated net wages (after advance deductions) $\rightarrow$ Marks wages as paid.
3. **Sunday (Planning):** Opens **Planner** $\rightarrow$ Schedules next week's tasks across plots.
4. **Monthly / Seasonal (P&L Review):** Opens **Financials & P&L Tab** $\rightarrow$ Compares **Harvest Revenue vs. Total Spend (Labor + Fertilizers + Other Expenses)** per plot $\rightarrow$ Drills down into any line item or bill photo to verify every rupee spent.

---

## 6. MVP Development Roadmap

### Phase 1: Core Daily Operations & Traceable Spend (Weeks 1–4)
* [ ] Phone OTP Authentication & Owner/Manager role switching.
* [ ] Farm & Plot setup wizard.
* [ ] Pay-based Worker Categories (creatable by both Owner & Manager) + Worker roster.
* [ ] Daily Attendance + Wage & Advance calculator (with rate snapshots).
* [ ] Simple Task Planner (Calendar/List view) + Visual Rain Calendar.
* [ ] Input Master Catalog (with unit rates) + Fertilizer Presets & itemized Application Log (`Qty × Rate`).
* [ ] General Farm Expense logger (with receipt photo upload) + Harvest Sales logger.
* [ ] Owner Dashboard with Plot/Farm P&L summary + 1-tap WhatsApp Daily Summary generator.

### Phase 2: Offline Resilience, Inventory & Scale (Weeks 5–8)
* [ ] Offline-first local caching and background sync.
* [ ] Voice notes & photo proof on daily task logs.
* [ ] Fertilizer/input stock-in vs. stock-out inventory alerts (low-stock & pilferage detection).
* [ ] Exportable PDF/Excel P&L statements and wage registers.
* [ ] Regional language localization (e.g., Malayalam, Hindi, Tamil, Kannada, Marathi).

---

## 7. Non-Functional Requirements
* **Offline Resilience:** All manager logging screens must function without an active internet connection and queue syncs automatically.
* **Outdoor Usability:** High-contrast UI, minimum `48px` tap targets, minimal typing required (favor chips, toggles, and presets over free-text inputs).
* **Full Financial Audit Trail:** Every record affecting money—worker categories, attendance, advances, fertilizer rates/quantities, general expenses, and harvest sales—must store immutable rate snapshots, `logged_by` user IDs, timestamps, and optional bill photos so no spend goes untraced.