import { formatMonthLabel } from '@/lib/format';
import {
  matchBranchesToKiotVietCustomers,
  type CsvBranchCandidate,
} from '@/lib/analytics/matcher';
import type {
  AnalyticsPayload,
  BenchmarkPercentile,
  BranchReconciliation,
  CategoryTotal,
  CsvRevenueRow,
  KiotVietCacheData,
  MonthlyBranchMetric,
  MonthlyNetworkSummary,
  UnmatchedKiotVietCustomer,
  WarehouseTotal,
} from '@/lib/types';

export interface ReconcileOptions {
  warehouse?: 'all' | number;
  brand?: 'all' | 'Yagami' | 'Chiba';
}

const EQUIPMENT_CATEGORY_REGEX = /vat dung|vật dụng|cong cu|dụng cụ|thiet bi/i;

export function percentile(sortedValues: number[], p: number): number {
  if (sortedValues.length === 0) return 0;
  if (sortedValues.length === 1) return sortedValues[0] ?? 0;
  const idx = (sortedValues.length - 1) * p;
  const lower = Math.floor(idx);
  const upper = Math.ceil(idx);
  const weight = idx - lower;
  const lowVal = sortedValues[lower] ?? 0;
  const upVal = sortedValues[upper] ?? lowVal;
  return lowVal + (upVal - lowVal) * weight;
}

function classifyTier(avgMonthlyRevenue: number | null): 'S' | 'A' | 'B' | 'C' | 'N/A' {
  if (avgMonthlyRevenue === null || avgMonthlyRevenue <= 0) return 'N/A';
  if (avgMonthlyRevenue >= 1_200_000_000) return 'S';
  if (avgMonthlyRevenue >= 800_000_000) return 'A';
  if (avgMonthlyRevenue >= 500_000_000) return 'B';
  return 'C';
}

/**
 * Đối chiếu dữ liệu Doanh thu bán lẻ CSV (T6-T11/2026) với dữ liệu Mua hàng từ KiotViet
 * và tạo bộ chỉ số tổng hợp cho hồ sơ kêu gọi đầu tư.
 */
export function buildAnalyticsPayload(
  csvRows: CsvRevenueRow[],
  kvData: KiotVietCacheData,
  options: ReconcileOptions = {}
): AnalyticsPayload {
  const selectedWarehouse = options.warehouse ?? 'all';
  const selectedBrand = options.brand ?? 'all';

  // Các tháng có trong CSV (T6-T11/2026)
  const months = Array.from(new Set(csvRows.map((r) => r.month))).sort();
  const monthSet = new Set(months);

  // Lọc CSV theo thương hiệu nếu có
  const filteredCsvRows =
    selectedBrand === 'all'
      ? csvRows
      : csvRows.filter((r) => r.brand.toLowerCase() === selectedBrand.toLowerCase());

  // Gom nhóm dòng CSV theo mã chi nhánh
  const branchRowsMap = new Map<string, CsvRevenueRow[]>();
  for (const row of filteredCsvRows) {
    const existing = branchRowsMap.get(row.branchCode);
    if (existing) {
      existing.push(row);
    } else {
      branchRowsMap.set(row.branchCode, [row]);
    }
  }

  // Lọc hóa đơn & trả hàng KiotViet theo kho (nếu chọn 1 kho cụ thể) và trong phạm vi các tháng CSV
  const invoicesInPeriod = kvData.invoices.filter((inv) => {
    if (!monthSet.has(inv.month)) return false;
    if (selectedWarehouse !== 'all' && inv.branchId !== selectedWarehouse) {
      return false;
    }
    return true;
  });

  const returnsInPeriod = kvData.returns.filter((ret) => {
    if (!monthSet.has(ret.month)) return false;
    if (selectedWarehouse !== 'all' && ret.branchId !== selectedWarehouse) {
      return false;
    }
    return true;
  });

  // Tính tổng tiền mua hàng ròng theo từng customerCode để ưu tiên khi matching
  const customerPeriodNetMap = new Map<string, number>();
  const customerInvoiceCountMap = new Map<string, number>();
  for (const inv of invoicesInPeriod) {
    if (!inv.customerCode) continue;
    customerPeriodNetMap.set(
      inv.customerCode,
      (customerPeriodNetMap.get(inv.customerCode) ?? 0) + inv.total
    );
    customerInvoiceCountMap.set(
      inv.customerCode,
      (customerInvoiceCountMap.get(inv.customerCode) ?? 0) + 1
    );
  }
  for (const ret of returnsInPeriod) {
    if (!ret.customerCode) continue;
    customerPeriodNetMap.set(
      ret.customerCode,
      (customerPeriodNetMap.get(ret.customerCode) ?? 0) - ret.returnTotal
    );
  }

  // Tạo danh sách ứng viên chi nhánh CSV
  const candidates: CsvBranchCandidate[] = [];
  for (const [branchCode, rows] of branchRowsMap.entries()) {
    const first = rows[0]!;
    const hasAnyRevenue = rows.some((r) => r.revenue !== null && r.revenue > 0);
    candidates.push({
      branchCode,
      branchName: first.branchName,
      brand: first.brand,
      phone: first.phone,
      hasAnyRevenue,
    });
  }

  const matches = matchBranchesToKiotVietCustomers(
    candidates,
    kvData.customers,
    customerPeriodNetMap
  );

  // Lập chỉ mục hóa đơn và trả hàng theo (customerCode, month)
  type PurchaseBucket = {
    grossPurchase: number;
    returnTotal: number;
    equipmentPurchase: number;
    invoiceCount: number;
    categories: Record<string, number>;
    warehouses: Record<string, number>;
  };

  const purchaseByCustMonth = new Map<string, PurchaseBucket>();
  const getOrCreateBucket = (custCode: string, ym: string): PurchaseBucket => {
    const key = `${custCode}__${ym}`;
    let bucket = purchaseByCustMonth.get(key);
    if (!bucket) {
      bucket = {
        grossPurchase: 0,
        returnTotal: 0,
        equipmentPurchase: 0,
        invoiceCount: 0,
        categories: {},
        warehouses: {},
      };
      purchaseByCustMonth.set(key, bucket);
    }
    return bucket;
  };

  const categoryGlobalMap = new Map<string, number>();
  const warehouseGlobalMap = new Map<
    number,
    { branchId: number; branchName: string; invoiceCount: number; netPurchase: number }
  >();

  // Lưu thống kê toàn kho (luôn dựa trên toàn bộ hóa đơn T6-T11 thuộc brand/filter, bất kể lọc 1 kho)
  for (const b of kvData.branches) {
    warehouseGlobalMap.set(b.id, {
      branchId: b.id,
      branchName: b.name,
      invoiceCount: 0,
      netPurchase: 0,
    });
  }

  for (const inv of invoicesInPeriod) {
    const wItem = warehouseGlobalMap.get(inv.branchId);
    if (wItem) {
      wItem.invoiceCount += 1;
      wItem.netPurchase += inv.total;
    }

    if (!inv.customerCode) continue;
    const bucket = getOrCreateBucket(inv.customerCode, inv.month);
    bucket.grossPurchase += inv.total;
    bucket.invoiceCount += 1;
    bucket.warehouses[inv.branchName] =
      (bucket.warehouses[inv.branchName] ?? 0) + inv.total;

    // Phân bổ theo nhóm hàng (nếu hóa đơn có chiết khấu tổng, scale theo tỷ lệ detailsSum)
    const scaleFactor =
      inv.detailsSum > 0 ? inv.total / inv.detailsSum : 1;

    for (const [catName, rawSub] of Object.entries(inv.categories)) {
      const scaledSub = rawSub * scaleFactor;
      bucket.categories[catName] = (bucket.categories[catName] ?? 0) + scaledSub;
      if (EQUIPMENT_CATEGORY_REGEX.test(catName)) {
        bucket.equipmentPurchase += scaledSub;
      }
    }
  }

  for (const ret of returnsInPeriod) {
    const wItem = warehouseGlobalMap.get(ret.branchId);
    if (wItem) {
      wItem.netPurchase -= ret.returnTotal;
    }
    if (!ret.customerCode) continue;
    const bucket = getOrCreateBucket(ret.customerCode, ret.month);
    bucket.returnTotal += ret.returnTotal;
  }

  // Xây dựng đối chiếu cho từng chi nhánh
  const matchedCustomerCodes = new Set<string>();
  const branches: BranchReconciliation[] = [];
  let duplicateRevenueCount = 0;

  for (const [branchCode, rows] of branchRowsMap.entries()) {
    const first = rows[0]!;
    const matchInfo = matches.get(branchCode) ?? {
      customer: null,
      method: 'unmatched' as const,
    };

    if (matchInfo.customer) {
      matchedCustomerCodes.add(matchInfo.customer.code);
    }

    const rowByMonth = new Map<string, CsvRevenueRow>();
    for (const r of rows) {
      rowByMonth.set(r.month, r);
    }

    const monthly: MonthlyBranchMetric[] = [];
    const warnings: string[] = [];

    let monthsWithRevenue = 0;
    let monthsWithPurchase = 0;
    let matchedMonthsCount = 0;
    let totalRevenue = 0;
    let matchedRevenue = 0;
    let matchedNetPurchase = 0;
    let matchedIngredientPurchase = 0;
    let matchedEquipmentPurchase = 0;
    let totalNetPurchaseAllMonths = 0;
    let totalReturnAllMonths = 0;
    let totalInvoices = 0;

    let prevRevenue: number | null = null;

    for (const ym of months) {
      const row = rowByMonth.get(ym);
      const revenue = row?.revenue ?? null;
      const feePercent = row?.feePercent ?? first.feePercent;
      const managementFee =
        row?.managementFee ??
        (revenue !== null && revenue > 0 ? Math.round((revenue * feePercent) / 100) : 0);

      const bucket = matchInfo.customer
        ? purchaseByCustMonth.get(`${matchInfo.customer.code}__${ym}`)
        : undefined;

      const grossPurchase = bucket?.grossPurchase ?? 0;
      const returnTotal = bucket?.returnTotal ?? 0;
      const netPurchase = Math.max(0, grossPurchase - returnTotal);
      const equipmentPurchase = Math.min(netPurchase, bucket?.equipmentPurchase ?? 0);
      const ingredientPurchase = Math.max(0, netPurchase - equipmentPurchase);
      const invoiceCount = bucket?.invoiceCount ?? 0;

      // Phát hiện doanh số trùng hệt tháng liền trước (đặc biệt T10 -> T11)
      const isDuplicateRevenueFlag =
        revenue !== null &&
        revenue > 0 &&
        prevRevenue !== null &&
        revenue === prevRevenue;

      if (isDuplicateRevenueFlag) {
        duplicateRevenueCount++;
        warnings.push(
          `Doanh số ${formatMonthLabel(ym)} trùng khớp 100% tháng trước (${Math.round(revenue / 1_000_000)} tr)`
        );
      }

      if (revenue !== null && revenue > 0) {
        monthsWithRevenue++;
        totalRevenue += revenue;
      }
      if (netPurchase > 0) {
        monthsWithPurchase++;
        totalNetPurchaseAllMonths += netPurchase;
      }
      totalReturnAllMonths += returnTotal;
      totalInvoices += invoiceCount;

      let purchaseRatio: number | null = null;
      let ingredientRatio: number | null = null;
      let estimatedGrossProfit: number | null = null;
      let estimatedGrossMargin: number | null = null;

      if (revenue !== null && revenue > 0 && netPurchase > 0) {
        matchedMonthsCount++;
        matchedRevenue += revenue;
        matchedNetPurchase += netPurchase;
        matchedIngredientPurchase += ingredientPurchase;
        matchedEquipmentPurchase += equipmentPurchase;
        purchaseRatio = (netPurchase / revenue) * 100;
        ingredientRatio = (ingredientPurchase / revenue) * 100;
        estimatedGrossProfit = revenue - netPurchase;
        estimatedGrossMargin = (estimatedGrossProfit / revenue) * 100;

        // Gom category chỉ trên các chi nhánh thuộc phạm vi brand đang lọc
        if (bucket) {
          for (const [catName, val] of Object.entries(bucket.categories)) {
            categoryGlobalMap.set(
              catName,
              (categoryGlobalMap.get(catName) ?? 0) + val
            );
          }
        }
      }

      monthly.push({
        month: ym,
        monthLabel: formatMonthLabel(ym),
        revenue,
        feePercent,
        managementFee,
        grossPurchase,
        returnTotal,
        netPurchase,
        equipmentPurchase,
        ingredientPurchase,
        invoiceCount,
        purchaseRatio,
        ingredientRatio,
        estimatedGrossProfit,
        estimatedGrossMargin,
        categoryBreakdown: bucket?.categories ?? {},
        warehouseBreakdown: bucket?.warehouses ?? {},
        isDuplicateRevenueFlag,
      });

      prevRevenue = revenue;
    }

    const avgMonthlyRevenue =
      monthsWithRevenue > 0 ? totalRevenue / monthsWithRevenue : null;
    const avgMonthlyNetPurchase =
      monthsWithPurchase > 0
        ? totalNetPurchaseAllMonths / monthsWithPurchase
        : null;
    const avgPurchaseRatio =
      matchedRevenue > 0 ? (matchedNetPurchase / matchedRevenue) * 100 : null;
    const avgIngredientRatio =
      matchedRevenue > 0
        ? (matchedIngredientPurchase / matchedRevenue) * 100
        : null;
    const avgGrossMarginAfterKiotViet =
      avgPurchaseRatio !== null ? 100 - avgPurchaseRatio : null;

    if (avgPurchaseRatio !== null && avgPurchaseRatio > 75) {
      warnings.push(
        `Tỷ lệ nhập hàng/DT cao (${avgPurchaseRatio.toFixed(1)}%) — có thể đang nhập tồn kho khai trương hoặc tháng đầu chưa bán đủ ngày.`
      );
    } else if (avgPurchaseRatio !== null && avgPurchaseRatio < 10) {
      warnings.push(
        `Tỷ lệ nhập hàng từ Tổng kho rất thấp (${avgPurchaseRatio.toFixed(1)}%) — có thể chi nhánh chủ yếu nhập kho khác hoặc tự chủ nguồn hàng.`
      );
    }

    branches.push({
      branchCode,
      branchName: first.branchName,
      brand: first.brand,
      phone: first.phone,
      feePercent: first.feePercent,
      fixedAnnualFee: first.fixedAnnualFee,
      kiotVietCustomerCode: matchInfo.customer?.code ?? null,
      kiotVietCustomerName: matchInfo.customer?.name ?? null,
      kiotVietGroup: matchInfo.customer?.groups ?? null,
      matchMethod: matchInfo.method,
      monthsWithRevenue,
      monthsWithPurchase,
      matchedMonthsCount,
      totalRevenue,
      matchedRevenue,
      matchedNetPurchase,
      matchedIngredientPurchase,
      matchedEquipmentPurchase,
      totalNetPurchaseAllMonths,
      totalReturnAllMonths,
      totalInvoices,
      avgMonthlyRevenue,
      avgMonthlyNetPurchase,
      avgPurchaseRatio,
      avgIngredientRatio,
      avgGrossMarginAfterKiotViet,
      tier: classifyTier(avgMonthlyRevenue),
      monthly,
      warnings,
    });
  }

  // Sắp xếp chi nhánh theo doanh thu trung bình giảm dần
  branches.sort((a, b) => (b.avgMonthlyRevenue ?? -1) - (a.avgMonthlyRevenue ?? -1));

  // Tổng hợp theo từng tháng
  const monthlySeries: MonthlyNetworkSummary[] = months.map((ym) => {
    let branchesReportingRevenue = 0;
    let branchesMatchedBoth = 0;
    let totalRevenueReported = 0;
    let matchedRevenue = 0;
    let matchedNetPurchase = 0;
    let matchedIngredientPurchase = 0;
    let matchedEquipmentPurchase = 0;
    let allNetworkNetPurchase = 0;
    const revValues: number[] = [];

    for (const branch of branches) {
      const m = branch.monthly.find((x) => x.month === ym);
      if (!m) continue;
      if (m.revenue !== null && m.revenue > 0) {
        branchesReportingRevenue++;
        totalRevenueReported += m.revenue;
        revValues.push(m.revenue);
      }
      if (m.netPurchase > 0) {
        allNetworkNetPurchase += m.netPurchase;
      }
      if (m.revenue !== null && m.revenue > 0 && m.netPurchase > 0) {
        branchesMatchedBoth++;
        matchedRevenue += m.revenue;
        matchedNetPurchase += m.netPurchase;
        matchedIngredientPurchase += m.ingredientPurchase;
        matchedEquipmentPurchase += m.equipmentPurchase;
      }
    }

    revValues.sort((a, b) => a - b);

    return {
      month: ym,
      monthLabel: formatMonthLabel(ym),
      branchesReportingRevenue,
      branchesMatchedBoth,
      totalRevenueReported,
      matchedRevenue,
      matchedNetPurchase,
      matchedIngredientPurchase,
      matchedEquipmentPurchase,
      allNetworkNetPurchase,
      purchaseRatio:
        matchedRevenue > 0 ? (matchedNetPurchase / matchedRevenue) * 100 : null,
      ingredientRatio:
        matchedRevenue > 0
          ? (matchedIngredientPurchase / matchedRevenue) * 100
          : null,
      avgRevenuePerBranch:
        branchesReportingRevenue > 0
          ? totalRevenueReported / branchesReportingRevenue
          : null,
      medianRevenuePerBranch:
        revValues.length > 0 ? percentile(revValues, 0.5) : null,
      avgPurchasePerBranch:
        branchesMatchedBoth > 0 ? matchedNetPurchase / branchesMatchedBoth : null,
    };
  });

  // Tính toán các chỉ số tổng quan & phân vị (benchmark thực tế)
  const branchesWithPairedData = branches.filter((b) => b.matchedMonthsCount > 0);
  // Mẫu tin cậy: tỷ lệ mua/DT từ 10% đến 85% (loại các tháng khai trương dị biệt hoặc chi nhánh không nhập từ tổng kho)
  const reliableBranches = branchesWithPairedData.filter(
    (b) =>
      b.avgPurchaseRatio !== null &&
      b.avgPurchaseRatio >= 10 &&
      b.avgPurchaseRatio <= 85 &&
      (b.avgMonthlyRevenue ?? 0) >= 100_000_000
  );

  const revenueSample = branches
    .filter((b) => (b.avgMonthlyRevenue ?? 0) >= 100_000_000)
    .map((b) => b.avgMonthlyRevenue as number)
    .sort((a, b) => a - b);

  const reliableRatios = reliableBranches
    .map((b) => b.avgPurchaseRatio as number)
    .sort((a, b) => a - b);

  const reliableIngredientRatios = reliableBranches
    .map((b) => b.avgIngredientRatio as number)
    .sort((a, b) => a - b);

  const totalMatchedRevenue = branchesWithPairedData.reduce(
    (sum, b) => sum + b.matchedRevenue,
    0
  );
  const totalMatchedNetPurchase = branchesWithPairedData.reduce(
    (sum, b) => sum + b.matchedNetPurchase,
    0
  );
  const totalAllKiotVietNetPurchase = branches.reduce(
    (sum, b) => sum + b.totalNetPurchaseAllMonths,
    0
  );
  const totalMatchedInvoices = branchesWithPairedData.reduce(
    (sum, b) => sum + b.totalInvoices,
    0
  );
  const totalMatchedBranchMonths = branchesWithPairedData.reduce(
    (sum, b) => sum + b.monthsWithPurchase,
    0
  );

  const weightedPurchaseRatio =
    totalMatchedRevenue > 0
      ? (totalMatchedNetPurchase / totalMatchedRevenue) * 100
      : 0;

  const medianPurchaseRatio =
    reliableRatios.length > 0
      ? percentile(reliableRatios, 0.5)
      : weightedPurchaseRatio;

  const medianIngredientRatio =
    reliableIngredientRatios.length > 0
      ? percentile(reliableIngredientRatios, 0.5)
      : medianPurchaseRatio;

  const avgMonthlyRevenue =
    revenueSample.length > 0
      ? revenueSample.reduce((s, v) => s + v, 0) / revenueSample.length
      : 0;
  const medianMonthlyRevenue = percentile(revenueSample, 0.5);
  const p25MonthlyRevenue = percentile(revenueSample, 0.25);
  const p75MonthlyRevenue = percentile(revenueSample, 0.75);
  const p90MonthlyRevenue = percentile(revenueSample, 0.9);

  const makeBenchmark = (
    key: BenchmarkPercentile['key'],
    label: string,
    rev: number
  ): BenchmarkPercentile => {
    const netPurchase = (rev * medianPurchaseRatio) / 100;
    return {
      key,
      label,
      monthlyRevenue: rev,
      purchaseRatio: medianPurchaseRatio,
      ingredientRatio: medianIngredientRatio,
      monthlyNetPurchase: netPurchase,
      monthlyGrossContribution: rev - netPurchase,
    };
  };

  const benchmarks: BenchmarkPercentile[] = [
    makeBenchmark('p25', 'Thận trọng (P25)', p25MonthlyRevenue),
    makeBenchmark('median', 'Trung vị chuỗi (P50)', medianMonthlyRevenue),
    makeBenchmark('mean', 'Trung bình chuỗi', avgMonthlyRevenue),
    makeBenchmark('p75', 'Khả quan (P75)', p75MonthlyRevenue),
    makeBenchmark('p90', 'Top xuất sắc (P90)', p90MonthlyRevenue),
  ];

  // Cơ cấu nhóm hàng nhập từ Tổng kho
  const totalCategoryAmount = Array.from(categoryGlobalMap.values()).reduce(
    (s, v) => s + v,
    0
  );
  const categoryTotals: CategoryTotal[] = Array.from(categoryGlobalMap.entries())
    .map(([category, amount]) => ({
      category,
      amount,
      sharePercent:
        totalCategoryAmount > 0 ? (amount / totalCategoryAmount) * 100 : 0,
      isEquipment: EQUIPMENT_CATEGORY_REGEX.test(category),
    }))
    .sort((a, b) => b.amount - a.amount);

  // Cơ cấu kho phân phối
  const totalWarehouseNet = Array.from(warehouseGlobalMap.values()).reduce(
    (s, w) => s + Math.max(0, w.netPurchase),
    0
  );
  const warehouseTotals: WarehouseTotal[] = Array.from(
    warehouseGlobalMap.values()
  )
    .map((w) => ({
      ...w,
      sharePercent:
        totalWarehouseNet > 0
          ? (Math.max(0, w.netPurchase) / totalWarehouseNet) * 100
          : 0,
    }))
    .sort((a, b) => b.netPurchase - a.netPurchase);

  // Danh sách khách hàng KiotViet phát sinh mua hàng nhưng chưa ghép vào CSV (ví dụ Hakimi, khách mới, chi nhánh cũ)
  const unmatchedKiotVietCustomers: UnmatchedKiotVietCustomer[] = kvData.customers
    .filter((c) => !matchedCustomerCodes.has(c.code))
    .map((c) => ({
      code: c.code,
      name: c.name,
      groups: c.groups || 'Chưa phân nhóm',
      netPurchase: Math.max(0, customerPeriodNetMap.get(c.code) ?? 0),
      invoiceCount: customerInvoiceCountMap.get(c.code) ?? 0,
    }))
    .filter((c) => c.netPurchase > 0)
    .sort((a, b) => b.netPurchase - a.netPurchase);

  // Ghi chú minh bạch chất lượng dữ liệu
  const dataQualityNotes: string[] = [
    `Dữ liệu nhập hàng được trích xuất trực tiếp từ KiotViet (${kvData.retailer}) trên cả ${kvData.branches.length} kho phân phối, đã tự động loại bỏ các hóa đơn đã hủy (status = 2) và khấu trừ phiếu trả hàng hoàn thành.`,
    `Chỉ số tỷ lệ Mua hàng / Doanh thu chỉ tính trên đúng cặp (Chi nhánh × Tháng) có ĐỒNG THỜI dữ liệu doanh thu CSV và hóa đơn KiotViet (${branchesWithPairedData.length} chi nhánh, trong đó ${reliableBranches.length} chi nhánh thuộc vùng phân phối chuẩn 10%–85% dùng làm Benchmark).`,
    `Tỷ lệ mua hàng từ Tổng kho Yagami chỉ phản ánh hàng nhập qua hệ thống kho trung tâm (đông lạnh, hàng khô, gia vị súp, pha chế, tôm mực, vật dụng). Trong mô hình dự toán P&L, đã tách riêng mục "Hàng tươi sống/mua ngoài địa phương" để chủ đầu tư dự phòng đầy đủ tổng Food Cost thực tế.`,
  ];

  if (duplicateRevenueCount > 0) {
    dataQualityNotes.push(
      `Phát hiện ${duplicateRevenueCount} bản ghi có doanh số trùng khớp 100% giữa 2 tháng liên tiếp (chủ yếu T10 → T11/2026) — đã gắn cờ cảnh báo chi tiết trong bảng từng chi nhánh để minh bạch khi đối chiếu.`
    );
  }

  return {
    syncedAt: kvData.syncedAt,
    retailer: kvData.retailer,
    selectedWarehouse,
    selectedBrand,
    months,
    warehouses: kvData.branches,
    overview: {
      totalCsvBranches: branches.length,
      totalMatchedCustomers: matchedCustomerCodes.size,
      matchRatePercent:
        branches.length > 0
          ? (matchedCustomerCodes.size / branches.length) * 100
          : 0,
      branchesWithPairedData: branchesWithPairedData.length,
      reliableSampleCount: reliableBranches.length,
      totalMatchedRevenue,
      totalMatchedNetPurchase,
      totalAllKiotVietNetPurchase,
      weightedPurchaseRatio,
      medianPurchaseRatio,
      medianIngredientRatio,
      weightedGrossMarginAfterKiotViet: 100 - weightedPurchaseRatio,
      avgMonthlyRevenue,
      medianMonthlyRevenue,
      p25MonthlyRevenue,
      p75MonthlyRevenue,
      p90MonthlyRevenue,
      avgOrderValueKiotViet:
        totalMatchedInvoices > 0
          ? totalAllKiotVietNetPurchase / totalMatchedInvoices
          : 0,
      avgOrdersPerBranchPerMonth:
        totalMatchedBranchMonths > 0
          ? totalMatchedInvoices / totalMatchedBranchMonths
          : 0,
    },
    benchmarks,
    monthlySeries,
    categoryTotals,
    warehouseTotals,
    branches,
    unmatchedKiotVietCustomers,
    dataQualityNotes,
  };
}
