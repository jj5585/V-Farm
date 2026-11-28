export type Role = "owner" | "manager";

export type TabKey =
  | "overview"
  | "field"
  | "attendance"
  | "rain"
  | "fertilizers"
  | "ledger"
  | "setup";

export type PayType = "daily" | "piece_rate";
export type TaskStatus = "planned" | "in_progress" | "completed" | "cancelled";
export type PayrollStatus = "unpaid" | "paid";
export type RainIntensity = "none" | "drizzle" | "heavy";
export type InputCategory =
  | "fertilizer"
  | "pesticide"
  | "manure"
  | "micronutrient"
  | "other";
export type ExpenseCategory =
  | "fuel"
  | "machinery_rent"
  | "repair"
  | "seeds"
  | "transport"
  | "electricity"
  | "tools"
  | "misc";
export type PaymentMode = "cash" | "upi" | "bank" | "credit";

export interface UserDTO {
  id: string;
  authId: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  phone: string | null;
  role: Role;
}

export interface FarmMemberDTO {
  id: string;
  farmId: string;
  userId: string;
  role: "OWNER" | "MANAGER";
  joinedAt: string;
  user: UserDTO;
}

export interface FarmInviteDTO {
  id: string;
  farmId: string;
  email: string | null;
  token: string;
  role: "OWNER" | "MANAGER";
  status: "PENDING" | "ACCEPTED" | "REVOKED";
  invitedById: string;
  expiresAt: string;
  createdAt: string;
  invitedBy?: UserDTO;
}

export interface FarmDTO {
  id: string;
  ownerId: string;
  name: string;
  location: string;
  totalAreaAcres: number;
  primaryCrops: string;
  currency: string;
  paydayOfWeek: number;
}

export interface PlotDTO {
  id: string;
  farmId: string;
  name: string;
  cropType: string;
  areaAcres: number;
  notes: string | null;
}

export interface WorkerCategoryDTO {
  id: string;
  farmId: string;
  name: string;
  payType: PayType;
  defaultRate: number;
  unitLabel: string;
  isOwnerOnly: boolean;
  createdById: string;
  createdByRole: Role;
  createdAt: string;
}

export interface WorkerDTO {
  id: string;
  farmId: string;
  categoryId: string;
  name: string;
  phone: string | null;
  customRateOverride: number | null;
  isActive: boolean;
  category?: WorkerCategoryDTO;
}

export interface TaskDTO {
  id: string;
  farmId: string;
  plotId: string | null;
  title: string;
  scheduledDate: string;
  status: TaskStatus;
  notes: string | null;
  plot?: PlotDTO | null;
}

export interface AttendanceLogDTO {
  id: string;
  farmId: string;
  workerId: string;
  categoryId: string;
  plotId: string | null;
  taskId: string | null;
  logDate: string;
  attendanceValue: number;
  pieceUnits: number;
  overtimeHours: number;
  overtimeAmount: number;
  appliedRate: number;
  calculatedWage: number;
  payrollStatus: PayrollStatus;
  paidAt: string | null;
  notes: string | null;
  loggedById: string;
  worker?: WorkerDTO;
  category?: WorkerCategoryDTO;
  plot?: PlotDTO | null;
  loggedBy?: UserDTO;
}

export interface WorkerAdvanceDTO {
  id: string;
  farmId: string;
  workerId: string;
  amount: number;
  givenDate: string;
  isSettled: boolean;
  settledAt: string | null;
  notes: string | null;
  loggedById: string;
  worker?: WorkerDTO;
  loggedBy?: UserDTO;
}

export interface PayrollPayoutDTO {
  id: string;
  farmId: string;
  workerId: string;
  periodStart: string;
  periodEnd: string;
  grossWages: number;
  advancesDeducted: number;
  netPaid: number;
  paidAt: string;
  approvedById: string;
  notes: string | null;
  worker?: WorkerDTO;
  approvedBy?: UserDTO;
}

export interface RainLogDTO {
  id: string;
  farmId: string;
  logDate: string;
  intensity: RainIntensity;
  rainfallMm: number | null;
  notes: string | null;
  loggedById: string;
}

export interface InputItemDTO {
  id: string;
  farmId: string;
  name: string;
  category: InputCategory;
  unit: string;
  currentUnitRate: number;
  currentStock: number;
  lowStockThreshold: number;
  updatedById: string;
  updatedByRole: Role;
  updatedAt: string;
}

export interface FertilizerPresetItemDTO {
  id: string;
  presetId: string;
  inputItemId: string;
  defaultQuantity: number;
  inputItem?: InputItemDTO;
}

export interface FertilizerPresetDTO {
  id: string;
  farmId: string;
  name: string;
  description: string | null;
  createdById: string;
  items: FertilizerPresetItemDTO[];
}

export interface FertilizerLogItemDTO {
  id: string;
  fertilizerLogId: string;
  inputItemId: string | null;
  itemNameSnapshot: string;
  unitSnapshot: string;
  quantity: number;
  unitRateSnapshot: number;
  lineTotal: number;
}

export interface FertilizerLogDTO {
  id: string;
  farmId: string;
  plotId: string;
  presetId: string | null;
  appliedDate: string;
  totalCost: number;
  nextReminderDate: string | null;
  receiptNote: string | null;
  notes: string | null;
  loggedById: string;
  plot?: PlotDTO;
  preset?: { id: string; name: string } | null;
  loggedBy?: UserDTO;
  items: FertilizerLogItemDTO[];
}

export interface FarmExpenseDTO {
  id: string;
  farmId: string;
  plotId: string | null;
  expenseDate: string;
  category: ExpenseCategory;
  description: string;
  quantity: number;
  unitRate: number;
  totalAmount: number;
  paymentMode: PaymentMode;
  receiptNote: string | null;
  loggedById: string;
  plot?: PlotDTO | null;
  loggedBy?: UserDTO;
}

export interface HarvestSaleDTO {
  id: string;
  farmId: string;
  plotId: string;
  saleDate: string;
  cropType: string;
  quantitySold: number;
  unit: string;
  saleRatePerUnit: number;
  totalRevenue: number;
  buyerName: string | null;
  isVerifiedByOwner: boolean;
  loggedById: string;
  plot?: PlotDTO;
  loggedBy?: UserDTO;
}

export interface AuditEventDTO {
  id: string;
  farmId: string;
  actorId: string;
  actorRole: Role;
  actionType: string;
  summary: string;
  createdAt: string;
  actor?: UserDTO;
}

export interface FarmBootstrapData {
  farm: FarmDTO;
  users: UserDTO[];
  members: FarmMemberDTO[];
  invites: FarmInviteDTO[];
  plots: PlotDTO[];
  workerCategories: WorkerCategoryDTO[];
  workers: WorkerDTO[];
  tasks: TaskDTO[];
  attendanceLogs: AttendanceLogDTO[];
  advances: WorkerAdvanceDTO[];
  payouts: PayrollPayoutDTO[];
  rainLogs: RainLogDTO[];
  inputItems: InputItemDTO[];
  presets: FertilizerPresetDTO[];
  fertilizerLogs: FertilizerLogDTO[];
  expenses: FarmExpenseDTO[];
  harvestSales: HarvestSaleDTO[];
  auditEvents: AuditEventDTO[];
}
