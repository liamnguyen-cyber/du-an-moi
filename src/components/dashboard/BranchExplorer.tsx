'use client';

import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowUpDown,
  Calculator,
  Eye,
  Search,
} from 'lucide-react';
import {
  formatCompactVnd,
  formatMillions,
  formatPercent,
} from '@/lib/format';
import type { AnalyticsPayload, BranchReconciliation } from '@/lib/types';

interface BranchExplorerProps {
  data: AnalyticsPayload;
  onSelectBranch: (branch: BranchReconciliation) => void;
  onSimulateFromBranch: (branch: BranchReconciliation) => void;
}

type SortKey =
  | 'avgMonthlyRevenue'
  | 'avgMonthlyNetPurchase'
  | 'avgPurchaseRatio'
  | 'avgGrossMarginAfterKiotViet'
  | 'matchedMonthsCount';

export function BranchExplorer({
  data,
  onSelectBranch,
  onSimulateFromBranch,
}: BranchExplorerProps) {
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<'ALL' | 'S' | 'A' | 'B' | 'C'>('ALL');
  const [modeFilter, setModeFilter] = useState<'paired' | 'all' | 'warnings'>('paired');
  const [sortKey, setSortKey] = useState<SortKey>('avgMonthlyRevenue');
  const [sortDesc, setSortDesc] = useState(true);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDesc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortDesc(true);
    }
  };

  const filteredBranches = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.branches
      .filter((b) => {
        if (modeFilter === 'paired' && b.matchedMonthsCount === 0) return false;
        if (modeFilter === 'warnings' && b.warnings.length === 0) return false;
        if (tierFilter !== 'ALL' && b.tier !== tierFilter) return false;
        if (q) {
          const hay = `${b.branchCode} ${b.branchName} ${b.kiotVietCustomerName ?? ''} ${b.kiotVietCustomerCode ?? ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aVal = a[sortKey] ?? -1;
        const bVal = b[sortKey] ?? -1;
        return sortDesc ? Number(bVal) - Number(aVal) : Number(aVal) - Number(bVal);
      });
  }, [data.branches, modeFilter, search, sortDesc, sortKey, tierFilter]);

  const scatterPoints = useMemo(() => {
    return data.branches
      .filter(
        (b) =>
          b.matchedMonthsCount > 0 &&
          (b.avgMonthlyRevenue ?? 0) > 0 &&
          (b.avgMonthlyNetPurchase ?? 0) > 0
      )
      .map((b) => ({
        code: b.branchCode,
        name: b.branchName,
        tier: b.tier,
        revenueTr: Number(((b.avgMonthlyRevenue ?? 0) / 1_000_000).toFixed(1)),
        purchaseTr: Number(((b.avgMonthlyNetPurchase ?? 0) / 1_000_000).toFixed(1)),
        ratio: Number((b.avgPurchaseRatio ?? 0).toFixed(1)),
        months: b.matchedMonthsCount,
      }));
  }, [data.branches]);

  const tierBadge = (tier: BranchReconciliation['tier']) => {
    switch (tier) {
      case 'S':
        return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
      case 'A':
        return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
      case 'B':
        return 'bg-sky-500/20 text-sky-300 border-sky-500/40';
      case 'C':
        return 'bg-slate-700/60 text-slate-300 border-slate-600';
      default:
        return 'bg-slate-800 text-slate-500 border-slate-700';
    }
  };

  return (
    <div className="space-y-6">
      {/* Scatter Plot tương quan Doanh thu vs Tiền nhập hàng KiotViet */}
      <div className="print-card rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg">
        <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-semibold text-white">
              Biểu đồ tương quan Doanh thu TB vs Tiền nhập Tổng kho KiotViet ({scatterPoints.length} chi nhánh)
            </h3>
            <p className="text-xs text-slate-400">
              Mỗi điểm là 1 chi nhánh thực tế (Trục ngang: Doanh thu TB/tháng · Trục dọc: Nhập hàng KiotViet TB/tháng — đơn vị: Triệu đồng)
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span>
              Tỷ lệ chuẩn chuỗi:{' '}
              <strong className="font-mono text-emerald-300">
                {formatPercent(data.overview.medianPurchaseRatio)}
              </strong>
            </span>
          </div>
        </div>

        <div className="h-[320px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 10, right: 20, bottom: 10, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis
                type="number"
                dataKey="revenueTr"
                name="Doanh thu TB"
                unit=" tr"
                stroke="#94a3b8"
                tick={{ fill: '#94a3b8', fontSize: 11 }}
              />
              <YAxis
                type="number"
                dataKey="purchaseTr"
                name="Nhập KiotViet TB"
                unit=" tr"
                stroke="#94a3b8"
                tick={{ fill: '#94a3b8', fontSize: 11 }}
              />
              <ZAxis type="number" dataKey="months" range={[45, 160]} />
              <Tooltip
                cursor={{ strokeDasharray: '3 3', stroke: '#475569' }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const p = payload[0]?.payload as
                    | {
                        code: string;
                        name: string;
                        tier: string;
                        revenueTr: number;
                        purchaseTr: number;
                        ratio: number;
                        months: number;
                      }
                    | undefined;
                  if (!p) return null;
                  return (
                    <div className="rounded-xl border border-slate-700 bg-slate-950/95 p-3 text-xs shadow-xl">
                      <div className="font-bold text-white">
                        {p.code} · {p.name}
                      </div>
                      <div className="mt-1.5 space-y-0.5 text-slate-300">
                        <div>
                          Doanh thu TB:{' '}
                          <strong className="font-mono text-amber-300">
                            {p.revenueTr.toLocaleString('vi-VN')} tr/th
                          </strong>
                        </div>
                        <div>
                          Nhập KiotViet TB:{' '}
                          <strong className="font-mono text-sky-300">
                            {p.purchaseTr.toLocaleString('vi-VN')} tr/th
                          </strong>
                        </div>
                        <div>
                          Tỷ lệ Mua/DT:{' '}
                          <strong className="font-mono text-emerald-300">
                            {p.ratio}%
                          </strong>{' '}
                          ({p.months} tháng đối chiếu)
                        </div>
                      </div>
                    </div>
                  );
                }}
              />
              <ReferenceLine
                x={Number((data.overview.medianMonthlyRevenue / 1_000_000).toFixed(1))}
                stroke="#f59e0b"
                strokeDasharray="4 4"
                label={{
                  value: 'Trung vị DT',
                  fill: '#fbbf24',
                  fontSize: 10,
                  position: 'insideTopRight',
                }}
              />
              <Scatter
                name="Chi nhánh đối chiếu"
                data={scatterPoints}
                fill="#38bdf8"
                fillOpacity={0.78}
              />
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Bộ lọc & Bảng chi nhánh */}
      <div className="print-card rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="text-base font-semibold text-white">
              Bảng đối chiếu chi tiết từng chi nhánh ({filteredBranches.length} chi nhánh)
            </h3>
            <p className="text-xs text-slate-400">
              Bấm &ldquo;Soi HĐ&rdquo; để xem lịch sử từng tháng và danh sách hóa đơn KiotViet gốc, hoặc &ldquo;Mô phỏng&rdquo; để lấy làm mẫu gọi vốn
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm mã hoặc tên chi nhánh..."
                className="w-56 rounded-lg border border-slate-700 bg-slate-950 py-1.5 pl-8 pr-3 text-xs text-white outline-none focus:border-amber-500"
              />
            </div>

            <select
              value={modeFilter}
              onChange={(e) =>
                setModeFilter(e.target.value as 'paired' | 'all' | 'warnings')
              }
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-amber-500"
            >
              <option value="paired">Đủ cả DT &amp; KiotViet</option>
              <option value="all">Tất cả chi nhánh CSV</option>
              <option value="warnings">Chỉ chi nhánh có cảnh báo</option>
            </select>

            <div className="flex items-center rounded-lg border border-slate-700 bg-slate-950 p-0.5 text-xs">
              {(['ALL', 'S', 'A', 'B', 'C'] as const).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setTierFilter(tier)}
                  className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                    tierFilter === tier
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tier === 'ALL' ? 'Mọi Tier' : `Tier ${tier}`}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs uppercase tracking-wider text-slate-400">
                <th className="py-3 pr-3">Chi nhánh</th>
                <th className="py-3 px-2 text-center">Tier</th>
                <th className="py-3 px-3">KH KiotViet</th>
                <th className="py-3 px-2 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('matchedMonthsCount')}
                    className="inline-flex items-center gap-1 hover:text-white"
                  >
                    Tháng
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-3 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('avgMonthlyRevenue')}
                    className="inline-flex items-center gap-1 hover:text-white"
                  >
                    DT TB / th
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-3 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('avgMonthlyNetPurchase')}
                    className="inline-flex items-center gap-1 hover:text-white"
                  >
                    Nhập Kho TB
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-3 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('avgPurchaseRatio')}
                    className="inline-flex items-center gap-1 hover:text-white"
                  >
                    Mua / DT
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-3 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('avgGrossMarginAfterKiotViet')}
                    className="inline-flex items-center gap-1 hover:text-white"
                  >
                    Biên sau Kho
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-3 pl-3 text-right no-print">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredBranches.map((b) => (
                <tr
                  key={b.branchCode}
                  className="transition-colors hover:bg-slate-800/45"
                >
                  <td className="py-3 pr-3">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-amber-300">
                        {b.branchCode}
                      </span>
                      <span className="font-medium text-white">
                        {b.branchName}
                      </span>
                      {b.warnings.length > 0 && (
                        <span
                          title={b.warnings.join(' | ')}
                          className="text-amber-400"
                        >
                          <AlertTriangle className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-2 text-center">
                    <span
                      className={`inline-block rounded-md border px-2 py-0.5 font-mono text-[11px] font-bold ${tierBadge(
                        b.tier
                      )}`}
                    >
                      {b.tier}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-xs text-slate-300">
                    {b.kiotVietCustomerCode ? (
                      <div>
                        <span className="font-mono text-sky-300">
                          {b.kiotVietCustomerCode}
                        </span>{' '}
                        <span className="text-slate-400">
                          · {b.kiotVietCustomerName}
                        </span>
                      </div>
                    ) : (
                      <span className="text-slate-500">Chưa khớp</span>
                    )}
                  </td>
                  <td className="py-3 px-2 text-right font-mono text-slate-300">
                    {b.matchedMonthsCount}/6
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-semibold text-amber-300">
                    {formatMillions(b.avgMonthlyRevenue)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-sky-300">
                    {formatMillions(b.avgMonthlyNetPurchase)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-semibold text-white">
                    {formatPercent(b.avgPurchaseRatio)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-semibold text-emerald-400">
                    {formatPercent(b.avgGrossMarginAfterKiotViet)}
                  </td>
                  <td className="py-3 pl-3 text-right no-print">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectBranch(b)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:border-sky-500/60 hover:text-sky-300"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Soi HĐ
                      </button>
                      {b.avgMonthlyRevenue && b.avgPurchaseRatio && (
                        <button
                          type="button"
                          onClick={() => onSimulateFromBranch(b)}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-300 hover:bg-amber-500 hover:text-slate-950"
                        >
                          <Calculator className="h-3.5 w-3.5" />
                          Mô phỏng
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}

              {filteredBranches.length === 0 && (
                <tr>
                  <td
                    colSpan={9}
                    className="py-10 text-center text-sm text-slate-500"
                  >
                    Không tìm thấy chi nhánh nào phù hợp với bộ lọc hiện tại.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3 text-xs text-slate-400">
          <span>
            Phân hạng Tier: <strong>S</strong> ≥ 1,2 tỷ/th · <strong>A</strong> 800tr–1,2 tỷ · <strong>B</strong> 500–800tr · <strong>C</strong> &lt; 500tr
          </span>
          <span>
            Tổng xuất KiotViet toàn mạng T6–T11:{' '}
            <strong className="font-mono text-sky-300">
              {formatCompactVnd(data.overview.totalAllKiotVietNetPurchase)}
            </strong>
          </span>
        </div>
      </div>
    </div>
  );
}
