'use client';

import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Calculator,
  Clock,
  DollarSign,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  buildSensitivityMatrix,
  calculateInvestmentProjection,
} from '@/lib/analytics/financial-model';
import {
  formatCompactVnd,
  formatMillions,
  formatPercent,
  formatVnd,
} from '@/lib/format';
import type {
  AnalyticsPayload,
  BenchmarkPercentile,
  BranchReconciliation,
  InvestmentInputs,
} from '@/lib/types';

interface InvestmentSimulatorProps {
  data: AnalyticsPayload;
  inputs: InvestmentInputs;
  activeScenarioLabel: string;
  onChangeInputs: (next: InvestmentInputs, label?: string) => void;
  onApplyBenchmark: (b: BenchmarkPercentile) => void;
  onResetDefaults: () => void;
}

interface NumberFieldProps {
  label: string;
  value: number;
  unit?: string;
  step?: number;
  min?: number;
  max?: number;
  hint?: string;
  scaleMillions?: boolean;
  onChange: (value: number) => void;
}

function NumberField({
  label,
  value,
  unit = 'tr',
  step = 5,
  min = 0,
  max,
  hint,
  scaleMillions = true,
  onChange,
}: NumberFieldProps) {
  const displayValue = scaleMillions
    ? Number((value / 1_000_000).toFixed(2))
    : value;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-medium text-slate-300">{label}</label>
        {hint && <span className="text-[11px] text-slate-500">{hint}</span>}
      </div>
      <div className="relative flex items-center">
        <input
          type="number"
          value={Number.isFinite(displayValue) ? displayValue : 0}
          min={min}
          max={max}
          step={step}
          onChange={(e) => {
            const raw = Number(e.target.value);
            if (!Number.isFinite(raw)) return;
            onChange(scaleMillions ? Math.max(0, raw * 1_000_000) : Math.max(0, raw));
          }}
          className="w-full rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 pr-14 font-mono text-sm text-white outline-none transition-colors focus:border-amber-500"
        />
        <span className="pointer-events-none absolute right-3 text-xs font-medium text-slate-400">
          {unit}
        </span>
      </div>
    </div>
  );
}

export function InvestmentSimulator({
  data,
  inputs,
  activeScenarioLabel,
  onChangeInputs,
  onApplyBenchmark,
  onResetDefaults,
}: InvestmentSimulatorProps) {
  const projection = useMemo(
    () => calculateInvestmentProjection(inputs),
    [inputs]
  );

  const revenueDeltas = [-20, -10, 0, 10, 20];
  const cogsDeltas = [-3, 0, 3];

  const sensitivityCells = useMemo(
    () => buildSensitivityMatrix(inputs, revenueDeltas, cogsDeltas),
    [inputs]
  );

  const reliableBranches = useMemo(
    () =>
      data.branches.filter(
        (b) =>
          b.matchedMonthsCount > 0 &&
          (b.avgMonthlyRevenue ?? 0) >= 150_000_000 &&
          (b.avgPurchaseRatio ?? 0) >= 10 &&
          (b.avgPurchaseRatio ?? 0) <= 80
      ),
    [data.branches]
  );

  const updateField = <K extends keyof InvestmentInputs>(
    field: K,
    value: InvestmentInputs[K]
  ) => {
    onChangeInputs({ ...inputs, [field]: value }, 'Tùy chỉnh thủ công');
  };

  const handleCloneBranch = (branchCode: string) => {
    const branch: BranchReconciliation | undefined = reliableBranches.find(
      (b) => b.branchCode === branchCode
    );
    if (!branch || !branch.avgMonthlyRevenue || !branch.avgPurchaseRatio) return;

    onChangeInputs(
      {
        ...inputs,
        monthlyRevenue: Math.round(branch.avgMonthlyRevenue / 1_000_000) * 1_000_000,
        kiotVietCogsPercent: Number(branch.avgPurchaseRatio.toFixed(1)),
        managementFeePercent: branch.feePercent > 0 ? branch.feePercent : 1,
      },
      `Mô phỏng theo ${branch.branchCode} – ${branch.branchName}`
    );
  };

  const cashflowChartData = useMemo(() => {
    return [
      {
        label: 'M0',
        cumulativeTr: Number((-projection.totalCapex / 1_000_000).toFixed(1)),
        ebitdaTr: 0,
      },
      ...projection.cashflow24Months.map((p) => ({
        label: `T${p.monthIndex}`,
        cumulativeTr: Number((p.cumulativeCashflow / 1_000_000).toFixed(1)),
        ebitdaTr: Number((p.ebitda / 1_000_000).toFixed(1)),
      })),
    ];
  }, [projection]);

  // Tính gradient offset để vùng âm màu đỏ và vùng dương màu xanh ngọc
  const zeroOffset = useMemo(() => {
    const values = cashflowChartData.map((d) => d.cumulativeTr);
    const maxVal = Math.max(...values);
    const minVal = Math.min(...values);
    if (maxVal <= 0) return 0;
    if (minVal >= 0) return 1;
    return maxVal / (maxVal - minVal);
  }, [cashflowChartData]);

  const isProfitable = projection.monthlyNetProfit > 0;

  return (
    <div className="space-y-6">
      {/* Thanh chọn Kịch bản mẫu & Mô phỏng theo chi nhánh thật */}
      <div className="print-card rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-400" />
              <h2 className="text-base font-semibold text-white">
                Bộ Dự toán Đầu tư &amp; Mô phỏng Sinh lời 1 Chi nhánh Mới
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Kịch bản đang chọn:{' '}
              <strong className="text-amber-300">{activeScenarioLabel}</strong> — Mọi tham số đều có thể điều chỉnh trực tiếp cùng nhà đầu tư.
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            {data.benchmarks
              .filter((b) => ['p25', 'median', 'p75', 'p90'].includes(b.key))
              .map((b) => (
                <button
                  key={b.key}
                  type="button"
                  onClick={() => onApplyBenchmark(b)}
                  className="rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-amber-500/60 hover:text-amber-300"
                >
                  {b.label} ({formatMillions(b.monthlyRevenue)})
                </button>
              ))}

            <button
              type="button"
              onClick={onResetDefaults}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Mặc định
            </button>
          </div>
        </div>

        {/* Clone theo 1 chi nhánh thực tế */}
        <div className="no-print mt-4 flex flex-col gap-2 border-t border-slate-800 pt-4 sm:flex-row sm:items-center">
          <span className="text-xs font-medium text-slate-400 shrink-0">
            Hoặc lấy số liệu thực tế từ 1 chi nhánh đang chạy:
          </span>
          <select
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) handleCloneBranch(e.target.value);
            }}
            className="w-full max-w-md rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 outline-none focus:border-amber-500"
          >
            <option value="">-- Chọn 1 chi nhánh thật trong chuỗi ({reliableBranches.length} mẫu chuẩn) --</option>
            {reliableBranches.map((b) => (
              <option key={b.branchCode} value={b.branchCode}>
                {b.branchCode} · {b.branchName} — DT {formatMillions(b.avgMonthlyRevenue)}/th | Nhập Kho {formatPercent(b.avgPurchaseRatio)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 4 Chỉ số Sinh lời & Hoàn vốn then chốt */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="print-card rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-slate-400">
            <span>Tổng vốn đầu tư (CAPEX)</span>
            <DollarSign className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-white">
            {formatCompactVnd(projection.totalCapex)}
          </div>
          <div className="mt-1.5 text-xs text-slate-400">
            Khấu hao:{' '}
            <span className="font-mono text-slate-200">
              {formatCompactVnd(projection.depreciableCapex)}
            </span>{' '}
            · Cọc &amp; VLĐ:{' '}
            <span className="font-mono text-slate-200">
              {formatCompactVnd(projection.totalCapex - projection.depreciableCapex)}
            </span>
          </div>
        </div>

        <div className="print-card rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-slate-400">
            <span>Lợi nhuận ròng / tháng</span>
            <TrendingUp className="h-4 w-4 text-emerald-400" />
          </div>
          <div
            className={`mt-2 font-mono text-2xl font-bold ${
              isProfitable ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {formatMillions(projection.monthlyNetProfit)}
          </div>
          <div className="mt-1.5 flex items-center justify-between text-xs text-slate-400">
            <span>
              EBITDA:{' '}
              <strong className="font-mono text-sky-300">
                {formatMillions(projection.monthlyEbitda)}
              </strong>
            </span>
            <span>
              Biên ròng:{' '}
              <strong className="font-mono text-emerald-300">
                {formatPercent(projection.netMarginPercent)}
              </strong>
            </span>
          </div>
        </div>

        <div className="print-card rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-slate-400">
            <span>Thời gian hoàn vốn</span>
            <Clock className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-amber-300">
            {projection.paybackMonthsEbitda !== null
              ? `${projection.paybackMonthsEbitda.toFixed(1).replace('.', ',')} tháng`
              : 'Chưa hoàn vốn'}
          </div>
          <div className="mt-1.5 text-xs text-slate-400">
            Có tính {inputs.rampUpMonths} tháng chạy đà · Hoàn vốn tĩnh:{' '}
            <strong className="font-mono text-slate-200">
              {projection.paybackMonthsSimple !== null
                ? `${projection.paybackMonthsSimple} th`
                : '—'}
            </strong>
          </div>
        </div>

        <div className="print-card rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-slate-400">
            <span>ROI Năm &amp; Hòa vốn</span>
            <ShieldCheck className="h-4 w-4 text-purple-400" />
          </div>
          <div
            className={`mt-2 font-mono text-2xl font-bold ${
              projection.annualRoiPercent > 0 ? 'text-purple-300' : 'text-rose-400'
            }`}
          >
            {formatPercent(projection.annualRoiPercent, 1)}
            <span className="ml-1 text-xs font-normal text-slate-400">/năm</span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-xs text-slate-400">
            <span>
              DT hòa vốn:{' '}
              <strong className="font-mono text-white">
                {Number.isFinite(projection.breakEvenRevenue)
                  ? formatMillions(projection.breakEvenRevenue)
                  : '—'}
              </strong>
            </span>
            <span>
              An toàn:{' '}
              <strong
                className={`font-mono ${
                  projection.safetyMarginPercent >= 20
                    ? 'text-emerald-300'
                    : projection.safetyMarginPercent > 0
                      ? 'text-amber-300'
                      : 'text-rose-400'
                }`}
              >
                {formatPercent(projection.safetyMarginPercent, 0)}
              </strong>
            </span>
          </div>
        </div>
      </div>

      {/* Khu vực 2 cột: Trái (Nhập dự toán) — Phải (Biểu đồ dòng tiền + P&L + Độ nhạy) */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Cột trái: Form tham số CAPEX & OPEX */}
        <div className="xl:col-span-5 space-y-5">
          {/* Doanh thu & Giá vốn */}
          <div className="print-card rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Calculator className="h-4 w-4 text-amber-400" />
                <h3 className="text-sm font-semibold text-white">
                  1. Doanh thu &amp; Cơ cấu Giá vốn (COGS)
                </h3>
              </div>
              <span className="font-mono text-xs text-emerald-400">
                Biên gộp: {formatPercent(projection.grossMarginPercent)}
              </span>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-300">
                  Doanh thu mục tiêu / tháng
                </span>
                <span className="font-mono text-sm font-bold text-amber-300">
                  {formatVnd(inputs.monthlyRevenue)}
                </span>
              </div>
              <input
                type="range"
                min={200_000_000}
                max={2_500_000_000}
                step={10_000_000}
                value={Math.min(2_500_000_000, Math.max(200_000_000, inputs.monthlyRevenue))}
                onChange={(e) => updateField('monthlyRevenue', Number(e.target.value))}
                className="w-full accent-amber-500 cursor-pointer"
              />
              <div className="flex justify-between text-[11px] font-mono text-slate-500">
                <span>200 tr</span>
                <span>P50: {formatMillions(data.overview.medianMonthlyRevenue)}</span>
                <span>2,5 tỷ</span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <NumberField
                label="Nhập Tổng kho KiotViet"
                value={inputs.kiotVietCogsPercent}
                unit="% DT"
                step={0.5}
                max={90}
                scaleMillions={false}
                hint={`Chuỗi: ${formatPercent(data.overview.medianPurchaseRatio)}`}
                onChange={(v) => updateField('kiotVietCogsPercent', v)}
              />
              <NumberField
                label="Hàng tươi mua ngoài"
                value={inputs.localFreshCogsPercent}
                unit="% DT"
                step={0.5}
                max={40}
                scaleMillions={false}
                hint="Rau, đá, tươi sống"
                onChange={(v) => updateField('localFreshCogsPercent', v)}
              />
              <NumberField
                label="Phí quản lý thương hiệu"
                value={inputs.managementFeePercent}
                unit="% DT"
                step={0.5}
                max={10}
                scaleMillions={false}
                hint="Chuẩn Yagami: 1%"
                onChange={(v) => updateField('managementFeePercent', v)}
              />
              <NumberField
                label="Tháng chạy đà ban đầu"
                value={inputs.rampUpMonths}
                unit="tháng"
                step={1}
                max={12}
                scaleMillions={false}
                hint="70% → 100% DT"
                onChange={(v) => updateField('rampUpMonths', Math.round(v))}
              />
            </div>
          </div>

          {/* Chi phí vận hành hàng tháng OPEX */}
          <div className="print-card rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-semibold text-white">
                2. Chi phí vận hành hàng tháng (OPEX)
              </h3>
              <span className="font-mono text-xs text-sky-300">
                {formatMillions(projection.monthlyFixedOpex)}/tháng
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <NumberField
                label="Thuê mặt bằng"
                value={inputs.monthlyRent}
                step={2}
                onChange={(v) => updateField('monthlyRent', v)}
              />
              <NumberField
                label="Điện, nước, gas, internet"
                value={inputs.utilitiesCost}
                step={1}
                onChange={(v) => updateField('utilitiesCost', v)}
              />
              <NumberField
                label="Số lượng nhân sự"
                value={inputs.staffCount}
                unit="người"
                step={1}
                scaleMillions={false}
                onChange={(v) => updateField('staffCount', Math.round(v))}
              />
              <NumberField
                label="Lương TB / nhân sự"
                value={inputs.avgStaffSalary}
                step={0.5}
                hint={`Tổng: ${formatMillions(projection.monthlyPayroll)}`}
                onChange={(v) => updateField('avgStaffSalary', v)}
              />
              <NumberField
                label="Marketing & khuyến mãi"
                value={inputs.marketingCost}
                step={1}
                onChange={(v) => updateField('marketingCost', v)}
              />
              <NumberField
                label="Thuế khoán, bảo trì, khác"
                value={inputs.otherOpexCost}
                step={1}
                onChange={(v) => updateField('otherOpexCost', v)}
              />
            </div>
          </div>

          {/* Dự toán vốn đầu tư ban đầu CAPEX */}
          <div className="print-card rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-semibold text-white">
                3. Dự toán Vốn đầu tư ban đầu (CAPEX)
              </h3>
              <span className="font-mono text-xs text-amber-300">
                {formatCompactVnd(projection.totalCapex)}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <NumberField
                label="Phí nhượng quyền"
                value={inputs.franchiseFee}
                step={10}
                onChange={(v) => updateField('franchiseFee', v)}
              />
              <NumberField
                label="Cải tạo & thi công mặt bằng"
                value={inputs.renovationCost}
                step={10}
                onChange={(v) => updateField('renovationCost', v)}
              />
              <NumberField
                label="Bếp, bàn ghế, bảng hiệu"
                value={inputs.equipmentAndSignage}
                step={10}
                onChange={(v) => updateField('equipmentAndSignage', v)}
              />
              <NumberField
                label="POS, camera, máy lạnh"
                value={inputs.posAndSecurity}
                step={5}
                onChange={(v) => updateField('posAndSecurity', v)}
              />
              <NumberField
                label="Nhập hàng tồn kho đợt đầu"
                value={inputs.initialInventory}
                step={5}
                hint="Không khấu hao"
                onChange={(v) => updateField('initialInventory', v)}
              />
              <NumberField
                label="Đặt cọc mặt bằng"
                value={inputs.rentDeposit}
                step={10}
                hint="Thu hồi cuối HĐ"
                onChange={(v) => updateField('rentDeposit', v)}
              />
              <NumberField
                label="Vốn lưu động dự phòng"
                value={inputs.workingCapitalReserve}
                step={5}
                onChange={(v) => updateField('workingCapitalReserve', v)}
              />
              <NumberField
                label="Thời gian khấu hao TSCĐ"
                value={inputs.depreciationMonths}
                unit="tháng"
                step={6}
                scaleMillions={false}
                hint={`${formatMillions(projection.monthlyDepreciation)}/th`}
                onChange={(v) => updateField('depreciationMonths', Math.max(1, Math.round(v)))}
              />
            </div>
          </div>
        </div>

        {/* Cột phải: Biểu đồ dòng tiền + P&L + Độ nhạy */}
        <div className="xl:col-span-7 space-y-6">
          {/* Biểu đồ Dòng tiền Tích lũy 24 tháng */}
          <div className="print-card rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg">
            <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-base font-semibold text-white">
                  Lộ trình Dòng tiền Tích lũy &amp; Điểm Hoàn Vốn (24 Tháng)
                </h3>
                <p className="text-xs text-slate-400">
                  Khởi điểm âm {formatCompactVnd(projection.totalCapex)} vốn đầu tư, tích lũy theo EBITDA thực hàng tháng (đơn vị: Triệu đồng)
                </p>
              </div>
              {projection.paybackMonthsEbitda !== null && (
                <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono text-xs font-semibold text-emerald-300">
                  Hoàn vốn tại tháng {projection.paybackMonthsEbitda}
                </span>
              )}
            </div>

            <div className="h-[290px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={cashflowChartData}
                  margin={{ top: 10, right: 16, left: 4, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="cashflowSplitColor" x1="0" y1="0" x2="0" y2="1">
                      <stop offset={zeroOffset} stopColor="#10b981" stopOpacity={0.45} />
                      <stop offset={zeroOffset} stopColor="#f43f5e" stopOpacity={0.35} />
                    </linearGradient>
                    <linearGradient id="cashflowSplitStroke" x1="0" y1="0" x2="0" y2="1">
                      <stop offset={zeroOffset} stopColor="#10b981" stopOpacity={1} />
                      <stop offset={zeroOffset} stopColor="#f43f5e" stopOpacity={1} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis
                    dataKey="label"
                    stroke="#94a3b8"
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                  />
                  <YAxis
                    stroke="#94a3b8"
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                    tickFormatter={(v: number) => `${v}tr`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                    formatter={(value: number, name: string) => [
                      `${Number(value).toLocaleString('vi-VN')} triệu đ`,
                      name === 'cumulativeTr'
                        ? 'Dòng tiền tích lũy'
                        : 'EBITDA tháng',
                    ]}
                  />
                  <ReferenceLine
                    y={0}
                    stroke="#f59e0b"
                    strokeWidth={2}
                    strokeDasharray="5 5"
                    label={{
                      value: 'Mốc hoàn vốn (0 đ)',
                      fill: '#fbbf24',
                      fontSize: 11,
                      position: 'insideTopRight',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="cumulativeTr"
                    stroke="url(#cashflowSplitStroke)"
                    strokeWidth={2.5}
                    fill="url(#cashflowSplitColor)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Bảng Báo cáo Kết quả Kinh doanh Dự phóng (P&L) */}
          <div className="print-card rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">
                Báo cáo Lãi Lỗ Dự phóng (P&amp;L — Giai đoạn ổn định)
              </h3>
              <span className="font-mono text-xs text-slate-400">
                Cash-on-Cash: {formatPercent(projection.annualCashOnCashPercent)}/năm
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-800 text-xs uppercase tracking-wider text-slate-400">
                    <th className="py-2.5 pr-3">Hạng mục tài chính</th>
                    <th className="py-2.5 px-3 text-right">Hàng tháng</th>
                    <th className="py-2.5 px-3 text-right">% DT</th>
                    <th className="py-2.5 pl-3 text-right">Cả năm (12 tháng)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  <tr className="bg-amber-500/[0.06] font-semibold">
                    <td className="py-2.5 pr-3 text-amber-300">1. Doanh thu bán lẻ dự kiến</td>
                    <td className="py-2.5 px-3 text-right font-mono text-amber-300">
                      {formatVnd(inputs.monthlyRevenue)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-amber-200">100,0%</td>
                    <td className="py-2.5 pl-3 text-right font-mono text-amber-300">
                      {formatCompactVnd(inputs.monthlyRevenue * 12)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-3 pl-4 text-slate-300">
                      (-) Giá vốn nhập Tổng kho KiotViet
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-sky-300">
                      -{formatVnd(projection.monthlyKiotVietCost)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-slate-400">
                      {formatPercent(inputs.kiotVietCogsPercent)}
                    </td>
                    <td className="py-2 pl-3 text-right font-mono text-slate-300">
                      -{formatCompactVnd(projection.monthlyKiotVietCost * 12)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-3 pl-4 text-slate-300">
                      (-) Hàng tươi sống / mua ngoài địa phương
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-slate-300">
                      -{formatVnd(projection.monthlyLocalFreshCost)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-slate-400">
                      {formatPercent(inputs.localFreshCogsPercent)}
                    </td>
                    <td className="py-2 pl-3 text-right font-mono text-slate-300">
                      -{formatCompactVnd(projection.monthlyLocalFreshCost * 12)}
                    </td>
                  </tr>
                  <tr className="bg-slate-800/40 font-semibold">
                    <td className="py-2.5 pr-3 text-white">2. Lợi nhuận gộp (Gross Profit)</td>
                    <td className="py-2.5 px-3 text-right font-mono text-white">
                      {formatVnd(projection.monthlyGrossProfit)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-emerald-300">
                      {formatPercent(projection.grossMarginPercent)}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono text-white">
                      {formatCompactVnd(projection.monthlyGrossProfit * 12)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-3 pl-4 text-slate-300">
                      (-) Phí quản lý thương hiệu ({formatPercent(inputs.managementFeePercent)})
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-slate-300">
                      -{formatVnd(projection.monthlyManagementFee)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-slate-400">
                      {formatPercent(inputs.managementFeePercent)}
                    </td>
                    <td className="py-2 pl-3 text-right font-mono text-slate-300">
                      -{formatCompactVnd(projection.monthlyManagementFee * 12)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-3 pl-4 text-slate-300">(-) Thuê mặt bằng</td>
                    <td className="py-2 px-3 text-right font-mono text-slate-300">
                      -{formatVnd(inputs.monthlyRent)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-slate-400">
                      {formatPercent(
                        inputs.monthlyRevenue > 0
                          ? (inputs.monthlyRent / inputs.monthlyRevenue) * 100
                          : 0
                      )}
                    </td>
                    <td className="py-2 pl-3 text-right font-mono text-slate-300">
                      -{formatCompactVnd(inputs.monthlyRent * 12)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-3 pl-4 text-slate-300">
                      (-) Lương nhân sự ({inputs.staffCount} người)
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-slate-300">
                      -{formatVnd(projection.monthlyPayroll)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-slate-400">
                      {formatPercent(
                        inputs.monthlyRevenue > 0
                          ? (projection.monthlyPayroll / inputs.monthlyRevenue) * 100
                          : 0
                      )}
                    </td>
                    <td className="py-2 pl-3 text-right font-mono text-slate-300">
                      -{formatCompactVnd(projection.monthlyPayroll * 12)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-3 pl-4 text-slate-300">
                      (-) Điện, nước, MKT, thuế khoán &amp; vận hành khác
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-slate-300">
                      -{formatVnd(inputs.utilitiesCost + inputs.marketingCost + inputs.otherOpexCost)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-slate-400">
                      {formatPercent(
                        inputs.monthlyRevenue > 0
                          ? ((inputs.utilitiesCost + inputs.marketingCost + inputs.otherOpexCost) /
                              inputs.monthlyRevenue) *
                              100
                          : 0
                      )}
                    </td>
                    <td className="py-2 pl-3 text-right font-mono text-slate-300">
                      -{formatCompactVnd((inputs.utilitiesCost + inputs.marketingCost + inputs.otherOpexCost) * 12)}
                    </td>
                  </tr>
                  <tr className="bg-sky-500/[0.08] font-semibold">
                    <td className="py-2.5 pr-3 text-sky-300">
                      3. Dòng tiền hoạt động (EBITDA)
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-sky-300">
                      {formatVnd(projection.monthlyEbitda)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-sky-200">
                      {formatPercent(projection.ebitdaMarginPercent)}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono text-sky-300">
                      {formatCompactVnd(projection.annualEbitda)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-3 pl-4 text-slate-400">
                      (-) Khấu hao TSCĐ ({inputs.depreciationMonths} tháng)
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-slate-400">
                      -{formatVnd(projection.monthlyDepreciation)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-slate-500">
                      {formatPercent(
                        inputs.monthlyRevenue > 0
                          ? (projection.monthlyDepreciation / inputs.monthlyRevenue) * 100
                          : 0
                      )}
                    </td>
                    <td className="py-2 pl-3 text-right font-mono text-slate-400">
                      -{formatCompactVnd(projection.monthlyDepreciation * 12)}
                    </td>
                  </tr>
                  <tr
                    className={`font-bold ${
                      isProfitable ? 'bg-emerald-500/[0.12]' : 'bg-rose-500/[0.12]'
                    }`}
                  >
                    <td
                      className={`py-3 pr-3 ${
                        isProfitable ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      4. LỢI NHUẬN RÒNG (NET PROFIT)
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-mono ${
                        isProfitable ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {formatVnd(projection.monthlyNetProfit)}
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-mono ${
                        isProfitable ? 'text-emerald-200' : 'text-rose-200'
                      }`}
                    >
                      {formatPercent(projection.netMarginPercent)}
                    </td>
                    <td
                      className={`py-3 pl-3 text-right font-mono ${
                        isProfitable ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {formatCompactVnd(projection.annualNetProfit)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Ma trận Phân tích Độ nhạy (Stress Test cho Chủ đầu tư) */}
          <div className="print-card rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg">
            <div className="mb-3">
              <h3 className="text-base font-semibold text-white">
                Kiểm tra độ nhạy rủi ro (Stress Test: Doanh thu × Giá vốn)
              </h3>
              <p className="text-xs text-slate-400">
                Đánh giá khả năng sinh lời và tốc độ hoàn vốn trong các kịch bản thị trường thuận lợi hoặc khó khăn
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-center text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2.5 px-2 text-left">Kịch bản Doanh thu</th>
                    {cogsDeltas.map((cd) => (
                      <th key={cd} className="py-2.5 px-2">
                        Giá vốn {cd === 0 ? 'Chuẩn' : cd > 0 ? `+${cd}%` : `${cd}%`} (
                        {formatPercent(projection.totalCogsPercent + cd)})
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {revenueDeltas.map((rd) => {
                    const scenarioRev = inputs.monthlyRevenue * (1 + rd / 100);
                    return (
                      <tr key={rd}>
                        <td className="py-2.5 px-2 text-left font-medium text-slate-200">
                          {rd === 0
                            ? 'Cơ sở (0%)'
                            : rd > 0
                              ? `+${rd}%`
                              : `${rd}%`}{' '}
                          <span className="font-mono text-slate-400">
                            ({formatMillions(scenarioRev)})
                          </span>
                        </td>
                        {cogsDeltas.map((cd) => {
                          const cell = sensitivityCells.find(
                            (c) =>
                              c.revenueDeltaPercent === rd &&
                              c.cogsDeltaPercent === cd
                          );
                          if (!cell) return <td key={cd}>—</td>;
                          const isBase = rd === 0 && cd === 0;
                          const tone =
                            cell.monthlyNetProfit <= 0
                              ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                              : (cell.paybackMonths ?? 99) <= 18
                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                : 'bg-amber-500/15 text-amber-300 border-amber-500/30';

                          return (
                            <td key={cd} className="p-1.5">
                              <div
                                className={`rounded-lg border px-2 py-2 ${tone} ${
                                  isBase ? 'ring-2 ring-amber-400' : ''
                                }`}
                              >
                                <div className="font-mono font-bold">
                                  {formatMillions(cell.monthlyNetProfit)}/th
                                </div>
                                <div className="mt-0.5 text-[11px] opacity-90">
                                  {cell.paybackMonths !== null
                                    ? `Hoàn vốn ${cell.paybackMonths} th`
                                    : 'Lỗ / >48 th'}
                                </div>
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
