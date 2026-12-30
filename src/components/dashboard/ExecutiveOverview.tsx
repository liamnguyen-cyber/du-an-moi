'use client';

import React from 'react';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  Building2,
  PackageCheck,
  Percent,
  Sparkles,
  TrendingUp,
  Warehouse,
} from 'lucide-react';
import {
  formatCompactVnd,
  formatInteger,
  formatMillions,
  formatPercent,
  formatVnd,
} from '@/lib/format';
import type { AnalyticsPayload, BenchmarkPercentile } from '@/lib/types';

interface ExecutiveOverviewProps {
  data: AnalyticsPayload;
  onApplyBenchmark: (benchmark: BenchmarkPercentile) => void;
}

const CATEGORY_COLORS = [
  '#f59e0b',
  '#38bdf8',
  '#10b981',
  '#a855f7',
  '#f43f5e',
  '#eab308',
  '#6366f1',
  '#14b8a6',
  '#fb7185',
  '#94a3b8',
];

export function ExecutiveOverview({
  data,
  onApplyBenchmark,
}: ExecutiveOverviewProps) {
  const { overview, monthlySeries, benchmarks, categoryTotals, warehouseTotals } =
    data;

  const chartMonthly = monthlySeries.map((m) => ({
    monthLabel: m.monthLabel,
    matchedRevenueTr: Number((m.matchedRevenue / 1_000_000).toFixed(1)),
    matchedPurchaseTr: Number((m.matchedNetPurchase / 1_000_000).toFixed(1)),
    avgRevTr: m.avgRevenuePerBranch
      ? Number((m.avgRevenuePerBranch / 1_000_000).toFixed(1))
      : 0,
    purchaseRatio: m.purchaseRatio ? Number(m.purchaseRatio.toFixed(1)) : 0,
    branchesMatchedBoth: m.branchesMatchedBoth,
  }));

  const topCategories = categoryTotals.slice(0, 7);
  const equipmentShare = categoryTotals
    .filter((c) => c.isEquipment)
    .reduce((sum, c) => sum + c.sharePercent, 0);

  return (
    <div className="space-y-6">
      {/* Banner tóm tắt thuyết phục nhà đầu tư */}
      <div className="print-card relative overflow-hidden rounded-2xl border border-amber-500/25 bg-gradient-to-br from-slate-900 via-[#11192c] to-slate-900 p-6 shadow-2xl">
        <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-amber-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-emerald-500/10 blur-3xl" />

        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-3xl space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
              <Sparkles className="h-3.5 w-3.5" />
              BẰNG CHỨNG TÀI CHÍNH THỰC TẾ TỪ ERP KIOTVIET &amp; CHUỖI {overview.totalCsvBranches} CHI NHÁNH
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Hiệu quả vận hành &amp; Biên lợi nhuận thực tế chuỗi Yagami
            </h2>
            <p className="text-sm leading-relaxed text-slate-300">
              Đối chiếu trực tiếp{' '}
              <span className="font-semibold text-white">
                {formatCompactVnd(overview.totalMatchedRevenue)}
              </span>{' '}
              doanh thu bán lẻ với{' '}
              <span className="font-semibold text-sky-300">
                {formatCompactVnd(overview.totalMatchedNetPurchase)}
              </span>{' '}
              giá trị hàng hóa xuất từ KiotViet ({data.warehouses.length} kho phân phối, T6–T11/2026) trên{' '}
              <span className="font-semibold text-emerald-300">
                {overview.branchesWithPairedData} chi nhánh
              </span>{' '}
              có dữ liệu song song. Tỷ lệ giá vốn nhập Tổng kho trung vị chỉ{' '}
              <span className="font-mono font-bold text-amber-300">
                {formatPercent(overview.medianPurchaseRatio)}
              </span>{' '}
              doanh thu — tạo biên đóng góp lớn trước chi phí mặt bằng và vận hành.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap gap-3">
            {benchmarks[1] && (
              <button
                type="button"
                onClick={() => onApplyBenchmark(benchmarks[1]!)}
                className="no-print inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-amber-900/30 transition-all hover:from-amber-400 hover:to-orange-400"
              >
                Lập dự toán mở 1 chi nhánh
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 4 KPI Chính */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="print-card rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Doanh thu TB / Chi nhánh
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 font-mono text-2xl font-bold text-white">
            {formatMillions(overview.avgMonthlyRevenue)}
            <span className="ml-1 text-xs font-normal text-slate-400">/tháng</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
            <span>
              Trung vị (P50):{' '}
              <strong className="font-mono text-amber-300">
                {formatMillions(overview.medianMonthlyRevenue)}
              </strong>
            </span>
            <span>
              Top P75:{' '}
              <strong className="font-mono text-emerald-300">
                {formatMillions(overview.p75MonthlyRevenue)}
              </strong>
            </span>
          </div>
        </div>

        <div className="print-card rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Tỷ lệ Mua Tổng kho / DT
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
              <PackageCheck className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 font-mono text-2xl font-bold text-sky-300">
            {formatPercent(overview.medianPurchaseRatio)}
            <span className="ml-1.5 text-xs font-normal text-slate-400">
              (trung vị chuẩn)
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
            <span>
              Riêng NVL (trừ vật dụng):{' '}
              <strong className="font-mono text-sky-200">
                {formatPercent(overview.medianIngredientRatio)}
              </strong>
            </span>
            <span>
              Trọng số:{' '}
              <strong className="font-mono text-slate-200">
                {formatPercent(overview.weightedPurchaseRatio)}
              </strong>
            </span>
          </div>
        </div>

        <div className="print-card rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Biên còn lại sau Tổng kho
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <Percent className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 font-mono text-2xl font-bold text-emerald-400">
            {formatPercent(100 - overview.medianPurchaseRatio)}
          </div>
          <div className="mt-2 text-xs text-slate-400">
            Tương đương{' '}
            <strong className="font-mono text-emerald-300">
              {formatMillions(
                overview.medianMonthlyRevenue *
                  (1 - overview.medianPurchaseRatio / 100)
              )}
              /tháng
            </strong>{' '}
            ở mức trung vị (trước hàng tươi ngoài &amp; OPEX)
          </div>
        </div>

        <div className="print-card rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Độ phủ đối chiếu ERP
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-500/15 text-purple-400">
              <Building2 className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 font-mono text-2xl font-bold text-white">
            {overview.branchesWithPairedData}
            <span className="ml-1 text-sm font-normal text-slate-400">
              chi nhánh có đủ 2 nguồn
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
            <span>
              Khớp KH KiotViet:{' '}
              <strong className="text-purple-300">
                {overview.totalMatchedCustomers}/{overview.totalCsvBranches}
              </strong>
            </span>
            <span>
              ~{overview.avgOrdersPerBranchPerMonth.toFixed(1)} đơn/CN/tháng
            </span>
          </div>
        </div>
      </div>

      {/* Hàng biểu đồ chính */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Biểu đồ 6 tháng Doanh thu vs Mua hàng KiotViet */}
        <div className="print-card xl:col-span-8 rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg">
          <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-base font-semibold text-white">
                Đối chiếu Doanh thu bán lẻ vs Tiền nhập hàng KiotViet (T6–T11/2026)
              </h3>
              <p className="text-xs text-slate-400">
                Chỉ tổng hợp đúng các chi nhánh có đồng thời doanh thu CSV và hóa đơn KiotViet từng tháng (đơn vị: Triệu đồng)
              </p>
            </div>
            <span className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 font-mono text-xs text-amber-300">
              Mẫu tin cậy: {overview.reliableSampleCount} chi nhánh
            </span>
          </div>

          <div className="h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={chartMonthly}
                margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="monthLabel"
                  stroke="#94a3b8"
                  tick={{ fill: '#cbd5e1', fontSize: 12 }}
                />
                <YAxis
                  yAxisId="left"
                  stroke="#94a3b8"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  tickFormatter={(v: number) =>
                    v >= 1000 ? `${(v / 1000).toFixed(0)}tỷ` : `${v}tr`
                  }
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[0, 80]}
                  stroke="#10b981"
                  tick={{ fill: '#10b981', fontSize: 11 }}
                  tickFormatter={(v: number) => `${v}%`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                  formatter={(value: number, name: string) => {
                    if (name === 'Tỷ lệ Mua/DT (%)') {
                      return [`${value}%`, name];
                    }
                    return [
                      `${Number(value).toLocaleString('vi-VN')} triệu đ`,
                      name,
                    ];
                  }}
                  labelFormatter={(label: string, payload) => {
                    const row = payload?.[0]?.payload as
                      | { branchesMatchedBoth?: number }
                      | undefined;
                    return `${label} (${row?.branchesMatchedBoth ?? 0} chi nhánh đối chiếu)`;
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Bar
                  yAxisId="left"
                  dataKey="matchedRevenueTr"
                  name="Tổng Doanh thu (tr đ)"
                  fill="#f59e0b"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={42}
                />
                <Bar
                  yAxisId="left"
                  dataKey="matchedPurchaseTr"
                  name="Nhập hàng KiotViet (tr đ)"
                  fill="#38bdf8"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={42}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="purchaseRatio"
                  name="Tỷ lệ Mua/DT (%)"
                  stroke="#10b981"
                  strokeWidth={3}
                  dot={{ r: 5, fill: '#10b981', strokeWidth: 2, stroke: '#0f172a' }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Cơ cấu nhóm hàng & 2 Kho */}
        <div className="print-card xl:col-span-4 flex flex-col justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg">
          <div>
            <h3 className="text-base font-semibold text-white">
              Cơ cấu nhóm hàng nhập Tổng kho
            </h3>
            <p className="text-xs text-slate-400">
              Tách biệt nguyên liệu F&amp;B với nhóm Vật dụng ({formatPercent(equipmentShare)})
            </p>
          </div>

          <div className="h-[190px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={topCategories}
                  dataKey="amount"
                  nameKey="category"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={78}
                  paddingAngle={2}
                >
                  {topCategories.map((entry, idx) => (
                    <Cell
                      key={entry.category}
                      fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                  formatter={(value: number) => [formatCompactVnd(value), 'Giá trị']}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-1.5 text-xs">
            {topCategories.slice(0, 5).map((cat, idx) => (
              <div
                key={cat.category}
                className="flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 truncate">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{
                      backgroundColor:
                        CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
                    }}
                  />
                  <span className="truncate text-slate-300">{cat.category}</span>
                </div>
                <span className="font-mono font-semibold text-slate-200">
                  {formatPercent(cat.sharePercent)}
                </span>
              </div>
            ))}
          </div>

          <div className="border-t border-slate-800 pt-3">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <Warehouse className="h-3.5 w-3.5 text-sky-400" />
              Phân bổ theo Kho KiotViet (T6–T11)
            </div>
            <div className="space-y-2">
              {warehouseTotals.map((w) => (
                <div key={w.branchId} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="truncate text-slate-300">{w.branchName}</span>
                    <span className="font-mono text-slate-200">
                      {formatCompactVnd(w.netPurchase)} ({formatPercent(w.sharePercent, 0)})
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-400"
                      style={{ width: `${Math.min(100, w.sharePercent)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bảng 5 Kịch bản Phân vị Thực tế của Chuỗi */}
      <div className="print-card rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg">
        <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-semibold text-white">
              Thang phân vị hiệu suất chi nhánh thực tế (Benchmark Đầu tư)
            </h3>
            <p className="text-xs text-slate-400">
              Chọn 1 mức hiệu suất thực tế của chuỗi để tự động đưa vào mô hình dự toán CAPEX / OPEX và tính thời gian hoàn vốn
            </p>
          </div>
          <span className="text-xs text-slate-400">
            Đơn hàng TB KiotViet:{' '}
            <strong className="font-mono text-white">
              {formatCompactVnd(overview.avgOrderValueKiotViet)}
            </strong>
            /hóa đơn
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs uppercase tracking-wider text-slate-400">
                <th className="py-3 pr-4">Mức hiệu suất chuỗi</th>
                <th className="py-3 px-4 text-right">Doanh thu / tháng</th>
                <th className="py-3 px-4 text-right">Tỷ lệ nhập Tổng kho</th>
                <th className="py-3 px-4 text-right">Tiền nhập Tổng kho / tháng</th>
                <th className="py-3 px-4 text-right">Còn lại sau Tổng kho / tháng</th>
                <th className="py-3 pl-4 text-right no-print">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {benchmarks.map((b) => {
                const isHighlight = b.key === 'median' || b.key === 'p75';
                return (
                  <tr
                    key={b.key}
                    className={`transition-colors hover:bg-slate-800/50 ${
                      isHighlight ? 'bg-amber-500/[0.04]' : ''
                    }`}
                  >
                    <td className="py-3.5 pr-4 font-medium text-white">
                      <div className="flex items-center gap-2">
                        <span>{b.label}</span>
                        {b.key === 'median' && (
                          <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                            Đề xuất gốc
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold text-amber-300">
                      {formatVnd(b.monthlyRevenue)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-sky-300">
                      {formatPercent(b.purchaseRatio)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-slate-200">
                      {formatVnd(b.monthlyNetPurchase)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold text-emerald-400">
                      {formatVnd(b.monthlyGrossContribution)}
                    </td>
                    <td className="py-3.5 pl-4 text-right no-print">
                      <button
                        type="button"
                        onClick={() => onApplyBenchmark(b)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 transition-colors hover:bg-amber-500 hover:text-slate-950"
                      >
                        Dự toán mức này
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bảng tóm tắt số liệu 6 tháng */}
      <div className="print-card rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg">
        <h3 className="mb-3 text-base font-semibold text-white">
          Chi tiết đối chiếu theo từng tháng (T6/2026 – T11/2026)
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs uppercase tracking-wider text-slate-400">
                <th className="py-2.5 pr-3">Tháng</th>
                <th className="py-2.5 px-3 text-right">CN báo cáo DT</th>
                <th className="py-2.5 px-3 text-right">CN đủ 2 nguồn</th>
                <th className="py-2.5 px-3 text-right">DT đối chiếu</th>
                <th className="py-2.5 px-3 text-right">Nhập KiotViet đối chiếu</th>
                <th className="py-2.5 px-3 text-right">Tỷ lệ Mua/DT</th>
                <th className="py-2.5 px-3 text-right">DT TB/CN</th>
                <th className="py-2.5 pl-3 text-right">Tổng xuất KiotViet toàn mạng</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {monthlySeries.map((m) => (
                <tr key={m.month} className="hover:bg-slate-800/40">
                  <td className="py-2.5 pr-3 font-semibold text-white">
                    {m.monthLabel}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-300">
                    {formatInteger(m.branchesReportingRevenue)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-emerald-300">
                    {formatInteger(m.branchesMatchedBoth)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-amber-300">
                    {formatCompactVnd(m.matchedRevenue)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-sky-300">
                    {formatCompactVnd(m.matchedNetPurchase)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-semibold text-white">
                    {formatPercent(m.purchaseRatio)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-200">
                    {formatMillions(m.avgRevenuePerBranch)}
                  </td>
                  <td className="py-2.5 pl-3 text-right font-mono text-slate-400">
                    {formatCompactVnd(m.allNetworkNetPurchase)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
