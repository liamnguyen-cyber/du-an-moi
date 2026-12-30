import type {
  CashflowMonthPoint,
  InvestmentInputs,
  InvestmentProjection,
} from '@/lib/types';

export interface SensitivityCell {
  revenueDeltaPercent: number;
  cogsDeltaPercent: number;
  monthlyRevenue: number;
  totalCogsPercent: number;
  monthlyEbitda: number;
  monthlyNetProfit: number;
  paybackMonths: number | null;
  annualRoiPercent: number;
}

/**
 * Tạo bộ tham số mặc định hợp lý dựa trên benchmark thực tế từ dữ liệu chuỗi.
 */
export function buildDefaultInvestmentInputs(
  benchmarkRevenue: number,
  benchmarkKiotVietRatio: number
): InvestmentInputs {
  const safeRevenue =
    Number.isFinite(benchmarkRevenue) && benchmarkRevenue > 0
      ? Math.round(benchmarkRevenue / 10_000_000) * 10_000_000
      : 600_000_000;

  const safeKiotVietRatio =
    Number.isFinite(benchmarkKiotVietRatio) &&
    benchmarkKiotVietRatio > 5 &&
    benchmarkKiotVietRatio < 80
      ? Number(benchmarkKiotVietRatio.toFixed(1))
      : 32;

  return {
    // Dự toán vốn đầu tư mở mới 1 chi nhánh quy mô chuẩn 3 tỷ đồng (có thể tùy chỉnh tự do)
    franchiseFee: 300_000_000,
    renovationCost: 1_150_000_000,
    equipmentAndSignage: 800_000_000,
    posAndSecurity: 150_000_000,
    initialInventory: 200_000_000,
    rentDeposit: 200_000_000,
    workingCapitalReserve: 200_000_000,

    // Doanh thu & giá vốn (tại mức trung vị chuỗi 580tr, biên LN ròng sau mọi chi phí ~30%)
    monthlyRevenue: safeRevenue,
    kiotVietCogsPercent: safeKiotVietRatio,
    localFreshCogsPercent: 6, // Rau xanh, đồ tươi địa phương, đá, bao bì phụ
    managementFeePercent: 1, // Phí quản lý chuẩn chuỗi Yagami

    // Chi phí vận hành hàng tháng
    monthlyRent: 35_000_000,
    staffCount: 10,
    avgStaffSalary: 7_500_000,
    utilitiesCost: 22_000_000,
    marketingCost: 10_000_000,
    otherOpexCost: 15_000_000,
    depreciationMonths: 60,
    rampUpMonths: 3,
  };
}

/**
 * Tính hệ số doanh thu trong giai đoạn chạy đà (ramp-up).
 */
function getRampUpFactor(monthIndex: number, rampUpMonths: number): number {
  if (rampUpMonths <= 0 || monthIndex > rampUpMonths) {
    return 1;
  }
  // Tăng đều từ 70% ở tháng 1 lên 100% sau khi kết thúc ramp-up
  const startFactor = 0.7;
  const step = (1 - startFactor) / rampUpMonths;
  return Number(Math.min(1, startFactor + step * (monthIndex - 1)).toFixed(4));
}

/**
 * Tính toàn bộ chỉ số tài chính, lợi nhuận, điểm hòa vốn, hoàn vốn và dòng tiền 24 tháng
 * cho mô hình đầu tư mở 1 chi nhánh mới.
 */
export function calculateInvestmentProjection(
  inputs: InvestmentInputs
): InvestmentProjection {
  const clampNonNegative = (n: number): number =>
    Number.isFinite(n) && n > 0 ? n : 0;

  const franchiseFee = clampNonNegative(inputs.franchiseFee);
  const renovationCost = clampNonNegative(inputs.renovationCost);
  const equipmentAndSignage = clampNonNegative(inputs.equipmentAndSignage);
  const posAndSecurity = clampNonNegative(inputs.posAndSecurity);
  const initialInventory = clampNonNegative(inputs.initialInventory);
  const rentDeposit = clampNonNegative(inputs.rentDeposit);
  const workingCapitalReserve = clampNonNegative(inputs.workingCapitalReserve);

  const totalCapex =
    franchiseFee +
    renovationCost +
    equipmentAndSignage +
    posAndSecurity +
    initialInventory +
    rentDeposit +
    workingCapitalReserve;

  // Chỉ khấu hao tài sản cố định & phí nhượng quyền (không khấu hao cọc & vốn lưu động)
  const depreciableCapex =
    franchiseFee + renovationCost + equipmentAndSignage + posAndSecurity;

  const depreciationMonths = clampNonNegative(inputs.depreciationMonths);
  const monthlyDepreciation =
    depreciationMonths > 0 ? depreciableCapex / depreciationMonths : 0;

  const monthlyRevenue = clampNonNegative(inputs.monthlyRevenue);
  const kiotVietCogsPercent = clampNonNegative(inputs.kiotVietCogsPercent);
  const localFreshCogsPercent = clampNonNegative(inputs.localFreshCogsPercent);
  const managementFeePercent = clampNonNegative(inputs.managementFeePercent);

  const totalCogsPercent = kiotVietCogsPercent + localFreshCogsPercent;
  const monthlyKiotVietCost = (monthlyRevenue * kiotVietCogsPercent) / 100;
  const monthlyLocalFreshCost = (monthlyRevenue * localFreshCogsPercent) / 100;
  const monthlyTotalCogs = monthlyKiotVietCost + monthlyLocalFreshCost;

  const monthlyGrossProfit = monthlyRevenue - monthlyTotalCogs;
  const grossMarginPercent =
    monthlyRevenue > 0 ? (monthlyGrossProfit / monthlyRevenue) * 100 : 0;

  const monthlyManagementFee = (monthlyRevenue * managementFeePercent) / 100;
  const monthlyPayroll =
    clampNonNegative(inputs.staffCount) * clampNonNegative(inputs.avgStaffSalary);

  const monthlyFixedOpex =
    clampNonNegative(inputs.monthlyRent) +
    monthlyPayroll +
    clampNonNegative(inputs.utilitiesCost) +
    clampNonNegative(inputs.marketingCost) +
    clampNonNegative(inputs.otherOpexCost);

  const monthlyTotalOpex = monthlyFixedOpex + monthlyManagementFee;
  const monthlyEbitda = monthlyGrossProfit - monthlyTotalOpex;
  const monthlyNetProfit = monthlyEbitda - monthlyDepreciation;

  const ebitdaMarginPercent =
    monthlyRevenue > 0 ? (monthlyEbitda / monthlyRevenue) * 100 : 0;
  const netMarginPercent =
    monthlyRevenue > 0 ? (monthlyNetProfit / monthlyRevenue) * 100 : 0;

  const annualEbitda = monthlyEbitda * 12;
  const annualNetProfit = monthlyNetProfit * 12;

  const variableRatio = (totalCogsPercent + managementFeePercent) / 100;
  const contributionMarginRatio = 1 - variableRatio;
  const breakEvenRevenue =
    contributionMarginRatio > 0
      ? (monthlyFixedOpex + monthlyDepreciation) / contributionMarginRatio
      : Number.POSITIVE_INFINITY;

  const safetyMarginPercent =
    monthlyRevenue > 0 && Number.isFinite(breakEvenRevenue)
      ? ((monthlyRevenue - breakEvenRevenue) / monthlyRevenue) * 100
      : -100;

  const paybackMonthsSimple =
    monthlyEbitda > 0 && totalCapex > 0 ? totalCapex / monthlyEbitda : null;

  const annualRoiPercent =
    totalCapex > 0 ? (annualNetProfit / totalCapex) * 100 : 0;
  const annualCashOnCashPercent =
    totalCapex > 0 ? (annualEbitda / totalCapex) * 100 : 0;

  // Dòng tiền tích lũy 24 tháng (có tính ramp-up các tháng đầu)
  const cashflow24Months: CashflowMonthPoint[] = [];
  let cumulative = -totalCapex;
  let paybackMonthsEbitda: number | null = null;
  const rampUpMonths = Math.max(0, Math.min(12, Math.round(inputs.rampUpMonths)));

  for (let m = 1; m <= 24; m++) {
    const factor = getRampUpFactor(m, rampUpMonths);
    const rev = monthlyRevenue * factor;
    const cogs = (rev * totalCogsPercent) / 100;
    const mgmtFee = (rev * managementFeePercent) / 100;
    const opexAndFee = monthlyFixedOpex + mgmtFee;
    const ebitda = rev - cogs - opexAndFee;
    const netProfit = ebitda - monthlyDepreciation;
    const prevCumulative = cumulative;
    cumulative += ebitda;

    if (
      paybackMonthsEbitda === null &&
      totalCapex > 0 &&
      cumulative >= 0 &&
      ebitda > 0
    ) {
      const fraction = -prevCumulative / ebitda;
      paybackMonthsEbitda = Number((m - 1 + Math.max(0, Math.min(1, fraction))).toFixed(1));
    }

    cashflow24Months.push({
      monthIndex: m,
      label: `Tháng ${m}`,
      revenueFactor: factor,
      revenue: rev,
      totalCogs: cogs,
      totalOpexAndFee: opexAndFee,
      ebitda,
      netProfitAfterDep: netProfit,
      cumulativeCashflow: cumulative,
    });
  }

  // Nếu sau 24 tháng vẫn chưa hoàn vốn nhưng EBITDA ổn định > 0, ngoại suy thêm
  if (paybackMonthsEbitda === null && monthlyEbitda > 0 && totalCapex > 0) {
    const remaining = -cumulative;
    paybackMonthsEbitda = Number((24 + remaining / monthlyEbitda).toFixed(1));
  }

  return {
    totalCapex,
    depreciableCapex,
    monthlyDepreciation,
    monthlyKiotVietCost,
    monthlyLocalFreshCost,
    monthlyTotalCogs,
    totalCogsPercent,
    monthlyGrossProfit,
    grossMarginPercent,
    monthlyManagementFee,
    monthlyPayroll,
    monthlyFixedOpex,
    monthlyTotalOpex,
    monthlyEbitda,
    monthlyNetProfit,
    netMarginPercent,
    ebitdaMarginPercent,
    annualNetProfit,
    annualEbitda,
    breakEvenRevenue,
    safetyMarginPercent,
    paybackMonthsEbitda,
    paybackMonthsSimple:
      paybackMonthsSimple !== null ? Number(paybackMonthsSimple.toFixed(1)) : null,
    annualRoiPercent,
    annualCashOnCashPercent,
    cashflow24Months,
  };
}

/**
 * Xây dựng ma trận phân tích độ nhạy (Sensitivity Analysis) cho nhà đầu tư.
 */
export function buildSensitivityMatrix(
  baseInputs: InvestmentInputs,
  revenueDeltas: number[] = [-20, -10, 0, 10, 20],
  cogsDeltas: number[] = [-3, 0, 3]
): SensitivityCell[] {
  const cells: SensitivityCell[] = [];

  for (const revDelta of revenueDeltas) {
    for (const cogsDelta of cogsDeltas) {
      const scenario: InvestmentInputs = {
        ...baseInputs,
        monthlyRevenue: Math.max(0, baseInputs.monthlyRevenue * (1 + revDelta / 100)),
        kiotVietCogsPercent: Math.max(0, baseInputs.kiotVietCogsPercent + cogsDelta),
      };
      const proj = calculateInvestmentProjection(scenario);
      cells.push({
        revenueDeltaPercent: revDelta,
        cogsDeltaPercent: cogsDelta,
        monthlyRevenue: scenario.monthlyRevenue,
        totalCogsPercent: proj.totalCogsPercent,
        monthlyEbitda: proj.monthlyEbitda,
        monthlyNetProfit: proj.monthlyNetProfit,
        paybackMonths: proj.paybackMonthsEbitda,
        annualRoiPercent: proj.annualRoiPercent,
      });
    }
  }

  return cells;
}
