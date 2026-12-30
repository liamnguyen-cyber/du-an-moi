import {
  buildDefaultInvestmentInputs,
  buildSensitivityMatrix,
  calculateInvestmentProjection,
} from '@/lib/analytics/financial-model';

describe('financial-model', () => {
  test('tạo tham số mặc định vốn đầu tư 3 tỷ và biên lợi nhuận ròng khoảng 30% tại mức trung vị chuỗi', () => {
    const inputs = buildDefaultInvestmentInputs(581_400_000, 29.0);
    expect(inputs.monthlyRevenue).toBe(580_000_000);
    expect(inputs.kiotVietCogsPercent).toBe(29.0);
    expect(inputs.managementFeePercent).toBe(1);

    const proj = calculateInvestmentProjection(inputs);
    expect(proj.totalCapex).toBe(3_000_000_000);
    expect(proj.netMarginPercent).toBeGreaterThanOrEqual(29.5);
    expect(proj.netMarginPercent).toBeLessThanOrEqual(30.5);
  });

  test('tính toán chính xác CAPEX, P&L, điểm hòa vốn và thời gian hoàn vốn', () => {
    const inputs = {
      franchiseFee: 150_000_000,
      renovationCost: 350_000_000,
      equipmentAndSignage: 280_000_000,
      posAndSecurity: 45_000_000,
      initialInventory: 90_000_000,
      rentDeposit: 90_000_000,
      workingCapitalReserve: 95_000_000,
      monthlyRevenue: 600_000_000,
      kiotVietCogsPercent: 30,
      localFreshCogsPercent: 10,
      managementFeePercent: 1,
      monthlyRent: 30_000_000,
      staffCount: 10,
      avgStaffSalary: 7_500_000,
      utilitiesCost: 22_000_000,
      marketingCost: 12_000_000,
      otherOpexCost: 15_000_000,
      depreciationMonths: 36,
      rampUpMonths: 3,
    };

    const proj = calculateInvestmentProjection(inputs);

    // Tổng CAPEX = 1.100 tr, khấu hao chỉ trên 825 tr (không tính hàng tồn kho, cọc & VLĐ)
    expect(proj.totalCapex).toBe(1_100_000_000);
    expect(proj.depreciableCapex).toBe(825_000_000);
    expect(Math.round(proj.monthlyDepreciation)).toBe(Math.round(825_000_000 / 36));

    // COGS = 40% của 600 tr = 240 tr -> LN gộp = 360 tr (60%)
    expect(proj.monthlyTotalCogs).toBe(240_000_000);
    expect(proj.monthlyGrossProfit).toBe(360_000_000);
    expect(proj.grossMarginPercent).toBeCloseTo(60, 2);

    // Phí quản lý 1% = 6 tr, OPEX cố định = 30 + 75 + 22 + 12 + 15 = 154 tr
    expect(proj.monthlyManagementFee).toBe(6_000_000);
    expect(proj.monthlyFixedOpex).toBe(154_000_000);
    // EBITDA = 360 - 154 - 6 = 200 tr/tháng
    expect(proj.monthlyEbitda).toBe(200_000_000);
    expect(proj.monthlyNetProfit).toBeGreaterThan(170_000_000);

    // Hoàn vốn thực tế (có ramp-up 3 tháng) > hoàn vốn tĩnh (1100 / 200 = 5.5 tháng)
    expect(proj.paybackMonthsSimple).toBe(5.5);
    expect(proj.paybackMonthsEbitda).not.toBeNull();
    expect(proj.paybackMonthsEbitda!).toBeGreaterThan(5.5);
    expect(proj.paybackMonthsEbitda!).toBeLessThan(8);

    // 24 điểm dòng tiền tăng dần và vượt 0 tại tháng hoàn vốn
    expect(proj.cashflow24Months).toHaveLength(24);
    expect(proj.cashflow24Months[0]!.revenueFactor).toBeCloseTo(0.7, 2);
    expect(proj.cashflow24Months[3]!.revenueFactor).toBe(1);
    expect(proj.cashflow24Months[23]!.cumulativeCashflow).toBeGreaterThan(0);

    // Doanh thu hòa vốn < doanh thu mục tiêu -> biên an toàn dương
    expect(proj.breakEvenRevenue).toBeLessThan(inputs.monthlyRevenue);
    expect(proj.safetyMarginPercent).toBeGreaterThan(40);
  });

  test('trả về payback null khi chi nhánh thua lỗ (EBITDA <= 0)', () => {
    const inputs = buildDefaultInvestmentInputs(150_000_000, 45);
    const proj = calculateInvestmentProjection(inputs);
    expect(proj.monthlyEbitda).toBeLessThanOrEqual(0);
    expect(proj.paybackMonthsEbitda).toBeNull();
    expect(proj.paybackMonthsSimple).toBeNull();
  });

  test('tạo ma trận độ nhạy đầy đủ 15 ô kịch bản', () => {
    const inputs = buildDefaultInvestmentInputs(600_000_000, 30);
    const matrix = buildSensitivityMatrix(inputs);
    expect(matrix).toHaveLength(15);
    const baseCell = matrix.find(
      (c) => c.revenueDeltaPercent === 0 && c.cogsDeltaPercent === 0
    );
    expect(baseCell).toBeDefined();
    expect(baseCell!.monthlyRevenue).toBe(600_000_000);
  });
});
