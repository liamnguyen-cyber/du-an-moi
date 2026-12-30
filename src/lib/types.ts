export interface KiotVietBranch {
  id: number;
  name: string;
}

export interface KiotVietCustomer {
  id: number;
  code: string;
  name: string;
  contactNumber: string;
  groups: string;
  address: string;
  locationName: string;
  totalInvoiced: number;
  totalRevenue: number;
}

export interface KiotVietInvoiceCompact {
  id: number;
  code: string;
  purchaseDate: string;
  month: string; // YYYY-MM
  branchId: number;
  branchName: string;
  customerId: number | null;
  customerCode: string;
  customerName: string;
  total: number;
  discount: number;
  totalPayment: number;
  categories: Record<string, number>;
  detailsSum: number;
}

export interface KiotVietReturnCompact {
  id: number;
  code: string;
  returnDate: string;
  month: string; // YYYY-MM
  branchId: number;
  branchName: string;
  customerId: number | null;
  customerCode: string;
  customerName: string;
  returnTotal: number;
}

export interface KiotVietCacheData {
  syncedAt: string;
  retailer: string;
  defaultBranchId: number;
  branches: KiotVietBranch[];
  customers: KiotVietCustomer[];
  invoices: KiotVietInvoiceCompact[];
  returns: KiotVietReturnCompact[];
}

export interface CsvRevenueRow {
  branchCode: string;
  branchName: string;
  brand: string;
  region: string;
  phone: string;
  monthLabel: string; // e.g., T6/2026
  month: string; // YYYY-MM
  revenue: number | null;
  feePercent: number;
  fixedAnnualFee: number | null;
  managementFee: number | null;
  carriedDebt: number | null;
  totalReceivable: number | null;
  invoiceStatus: string;
  collectedAmount: number | null;
  collectedDate: string;
}

export type MatchMethod =
  | 'exact_name'
  | 'alias_map'
  | 'normalized_name'
  | 'token_fuzzy'
  | 'unmatched';

export interface MonthlyBranchMetric {
  month: string; // YYYY-MM
  monthLabel: string;
  revenue: number | null;
  feePercent: number;
  managementFee: number;
  grossPurchase: number; // Tổng hóa đơn KiotViet (status = 1)
  returnTotal: number; // Tổng trả hàng KiotViet (status = 1)
  netPurchase: number; // grossPurchase - returnTotal
  equipmentPurchase: number; // Nhóm VẬT DỤNG
  ingredientPurchase: number; // netPurchase - equipmentPurchase (ước tính NVL F&B)
  invoiceCount: number;
  purchaseRatio: number | null; // netPurchase / revenue (%)
  ingredientRatio: number | null; // ingredientPurchase / revenue (%)
  estimatedGrossProfit: number | null; // revenue - netPurchase
  estimatedGrossMargin: number | null; // (revenue - netPurchase) / revenue (%)
  categoryBreakdown: Record<string, number>;
  warehouseBreakdown: Record<string, number>;
  isDuplicateRevenueFlag: boolean; // Doanh số trùng hệt tháng trước (T10 -> T11)
}

export interface BranchReconciliation {
  branchCode: string;
  branchName: string;
  brand: string;
  phone: string;
  feePercent: number;
  fixedAnnualFee: number | null;
  kiotVietCustomerCode: string | null;
  kiotVietCustomerName: string | null;
  kiotVietGroup: string | null;
  matchMethod: MatchMethod;
  monthsWithRevenue: number;
  monthsWithPurchase: number;
  matchedMonthsCount: number; // Số tháng có ĐỒNG THỜI doanh thu > 0 và mua hàng > 0
  totalRevenue: number; // Chỉ tính trên các tháng có doanh thu > 0
  matchedRevenue: number; // Doanh thu trên các tháng có cả 2 nguồn
  matchedNetPurchase: number; // Mua hàng ròng trên các tháng có cả 2 nguồn
  matchedIngredientPurchase: number;
  matchedEquipmentPurchase: number;
  totalNetPurchaseAllMonths: number; // Tổng mua hàng ròng T6-T11
  totalReturnAllMonths: number;
  totalInvoices: number;
  avgMonthlyRevenue: number | null;
  avgMonthlyNetPurchase: number | null;
  avgPurchaseRatio: number | null; // matchedNetPurchase / matchedRevenue * 100
  avgIngredientRatio: number | null; // matchedIngredientPurchase / matchedRevenue * 100
  avgGrossMarginAfterKiotViet: number | null; // (1 - avgPurchaseRatio) * 100
  tier: 'S' | 'A' | 'B' | 'C' | 'N/A';
  monthly: MonthlyBranchMetric[];
  warnings: string[];
}

export interface MonthlyNetworkSummary {
  month: string;
  monthLabel: string;
  branchesReportingRevenue: number;
  branchesMatchedBoth: number;
  totalRevenueReported: number;
  matchedRevenue: number;
  matchedNetPurchase: number;
  matchedIngredientPurchase: number;
  matchedEquipmentPurchase: number;
  allNetworkNetPurchase: number; // Bao gồm cả chi nhánh chưa nhập doanh thu CSV
  purchaseRatio: number | null;
  ingredientRatio: number | null;
  avgRevenuePerBranch: number | null;
  medianRevenuePerBranch: number | null;
  avgPurchasePerBranch: number | null;
}

export interface BenchmarkPercentile {
  label: string;
  key: 'p25' | 'median' | 'mean' | 'p75' | 'p90';
  monthlyRevenue: number;
  purchaseRatio: number;
  ingredientRatio: number;
  monthlyNetPurchase: number;
  monthlyGrossContribution: number;
}

export interface CategoryTotal {
  category: string;
  amount: number;
  sharePercent: number;
  isEquipment: boolean;
}

export interface WarehouseTotal {
  branchId: number;
  branchName: string;
  invoiceCount: number;
  netPurchase: number;
  sharePercent: number;
}

export interface UnmatchedKiotVietCustomer {
  code: string;
  name: string;
  groups: string;
  netPurchase: number;
  invoiceCount: number;
}

export interface AnalyticsPayload {
  syncedAt: string;
  retailer: string;
  selectedWarehouse: 'all' | number;
  selectedBrand: 'all' | 'Yagami' | 'Chiba';
  months: string[]; // ['2026-06', ..., '2026-11']
  warehouses: KiotVietBranch[];
  overview: {
    totalCsvBranches: number;
    totalMatchedCustomers: number;
    matchRatePercent: number;
    branchesWithPairedData: number; // Có ít nhất 1 tháng đối chiếu cả DT & KiotViet
    reliableSampleCount: number; // Mẫu chi nhánh có tỷ lệ mua/DT hợp lý (10%-90%) dùng cho benchmark
    totalMatchedRevenue: number;
    totalMatchedNetPurchase: number;
    totalAllKiotVietNetPurchase: number;
    weightedPurchaseRatio: number; // % mua hàng / doanh thu (toàn mẫu đối chiếu)
    medianPurchaseRatio: number; // Trung vị % mua hàng / doanh thu (loại nhiễu)
    medianIngredientRatio: number; // Trung vị % nguyên liệu (trừ vật dụng) / doanh thu
    weightedGrossMarginAfterKiotViet: number;
    avgMonthlyRevenue: number;
    medianMonthlyRevenue: number;
    p25MonthlyRevenue: number;
    p75MonthlyRevenue: number;
    p90MonthlyRevenue: number;
    avgOrderValueKiotViet: number;
    avgOrdersPerBranchPerMonth: number;
  };
  benchmarks: BenchmarkPercentile[];
  monthlySeries: MonthlyNetworkSummary[];
  categoryTotals: CategoryTotal[];
  warehouseTotals: WarehouseTotal[];
  branches: BranchReconciliation[];
  unmatchedKiotVietCustomers: UnmatchedKiotVietCustomer[];
  dataQualityNotes: string[];
}

export interface InvestmentInputs {
  // Vốn đầu tư ban đầu (CAPEX) - VND
  franchiseFee: number;
  renovationCost: number;
  equipmentAndSignage: number;
  posAndSecurity: number;
  initialInventory: number;
  rentDeposit: number;
  workingCapitalReserve: number;

  // Giả định doanh thu & giá vốn hàng tháng
  monthlyRevenue: number;
  kiotVietCogsPercent: number; // % nhập từ Tổng kho Yagami (từ dữ liệu thật)
  localFreshCogsPercent: number; // % mua tươi sống/rau/đá tại địa phương
  managementFeePercent: number; // % phí quản lý thương hiệu (1% hoặc 2%)

  // Chi phí vận hành hàng tháng (OPEX) - VND
  monthlyRent: number;
  staffCount: number;
  avgStaffSalary: number;
  utilitiesCost: number; // Điện, nước, gas, internet
  marketingCost: number;
  otherOpexCost: number; // Bảo trì, hao hụt, vật tư tiêu hao, thuế khoán/VAT dự phòng
  depreciationMonths: number; // Thời gian khấu hao tài sản cố định (tháng)
  rampUpMonths: number; // Số tháng đầu chạy đà (tăng từ 70% -> 85% -> 100%)
}

export interface CashflowMonthPoint {
  monthIndex: number;
  label: string;
  revenueFactor: number;
  revenue: number;
  totalCogs: number;
  totalOpexAndFee: number;
  ebitda: number;
  netProfitAfterDep: number;
  cumulativeCashflow: number; // Bắt đầu từ -totalCapex
}

export interface InvestmentProjection {
  totalCapex: number;
  depreciableCapex: number;
  monthlyDepreciation: number;
  monthlyKiotVietCost: number;
  monthlyLocalFreshCost: number;
  monthlyTotalCogs: number;
  totalCogsPercent: number;
  monthlyGrossProfit: number;
  grossMarginPercent: number;
  monthlyManagementFee: number;
  monthlyPayroll: number;
  monthlyFixedOpex: number;
  monthlyTotalOpex: number;
  monthlyEbitda: number;
  monthlyNetProfit: number; // Sau khấu hao
  netMarginPercent: number;
  ebitdaMarginPercent: number;
  annualNetProfit: number;
  annualEbitda: number;
  breakEvenRevenue: number;
  safetyMarginPercent: number; // (Revenue - BreakEven) / Revenue
  paybackMonthsEbitda: number | null; // Tính theo dòng tiền thực (EBITDA) có tính ramp-up
  paybackMonthsSimple: number | null; // totalCapex / monthlyEbitda
  annualRoiPercent: number; // annualNetProfit / totalCapex * 100
  annualCashOnCashPercent: number; // annualEbitda / totalCapex * 100
  cashflow24Months: CashflowMonthPoint[];
}
