'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  FileSpreadsheet,
  Loader2,
  Package,
  X,
} from 'lucide-react';
import {
  formatCompactVnd,
  formatPercent,
  formatVnd,
} from '@/lib/format';
import type {
  BranchReconciliation,
  KiotVietInvoiceCompact,
  KiotVietReturnCompact,
} from '@/lib/types';

interface BranchDetailDrawerProps {
  branch: BranchReconciliation | null;
  selectedWarehouse: 'all' | number;
  onClose: () => void;
  onSimulateFromBranch: (branch: BranchReconciliation) => void;
}

interface BranchDetailResponse {
  branch: BranchReconciliation;
  invoices: KiotVietInvoiceCompact[];
  returns: KiotVietReturnCompact[];
}

export function BranchDetailDrawer({
  branch,
  selectedWarehouse,
  onClose,
  onSimulateFromBranch,
}: BranchDetailDrawerProps) {
  const [detail, setDetail] = useState<BranchDetailResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!branch) {
      setDetail(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    const url = `/api/branches/${encodeURIComponent(branch.branchCode)}?warehouse=${selectedWarehouse}`;
    fetch(url)
      .then(async (res) => {
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error ?? `Lỗi tải dữ liệu (${res.status})`);
        }
        return (await res.json()) as BranchDetailResponse;
      })
      .then((json) => {
        if (!cancelled) setDetail(json);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Không thể tải hóa đơn chi nhánh.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [branch, selectedWarehouse]);

  if (!branch) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-slate-700 bg-[#0d1424] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-800 p-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-amber-500/20 px-2 py-0.5 font-mono text-xs font-bold text-amber-300">
                {branch.branchCode}
              </span>
              <span className="rounded-md bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
                {branch.brand}
              </span>
              {branch.kiotVietCustomerCode && (
                <span className="rounded-md bg-sky-500/15 px-2 py-0.5 font-mono text-xs text-sky-300">
                  KiotViet: {branch.kiotVietCustomerCode}
                </span>
              )}
            </div>
            <h3 className="mt-2 text-lg font-bold text-white">
              {branch.branchName}
            </h3>
            <p className="text-xs text-slate-400">
              KH KiotViet ghép cặp:{' '}
              <strong className="text-slate-200">
                {branch.kiotVietCustomerName ?? 'Chưa tìm thấy trên KiotViet'}
              </strong>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Đóng chi tiết"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Nội dung cuộn */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Tóm tắt nhanh */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
              <div className="text-[11px] text-slate-400">DT TB / tháng</div>
              <div className="mt-1 font-mono text-sm font-bold text-amber-300">
                {formatCompactVnd(branch.avgMonthlyRevenue)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
              <div className="text-[11px] text-slate-400">Nhập Kho TB</div>
              <div className="mt-1 font-mono text-sm font-bold text-sky-300">
                {formatCompactVnd(branch.avgMonthlyNetPurchase)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
              <div className="text-[11px] text-slate-400">Tỷ lệ Mua/DT</div>
              <div className="mt-1 font-mono text-sm font-bold text-white">
                {formatPercent(branch.avgPurchaseRatio)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
              <div className="text-[11px] text-slate-400">Biên sau Kho</div>
              <div className="mt-1 font-mono text-sm font-bold text-emerald-400">
                {formatPercent(branch.avgGrossMarginAfterKiotViet)}
              </div>
            </div>
          </div>

          {branch.warnings.length > 0 && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-amber-300">
                <AlertTriangle className="h-4 w-4" />
                Lưu ý kiểm toán dữ liệu
              </div>
              {branch.warnings.map((w, i) => (
                <p key={i}>• {w}</p>
              ))}
            </div>
          )}

          {/* Bảng 6 tháng */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
              <FileSpreadsheet className="h-4 w-4 text-amber-400" />
              Đối chiếu từng tháng (T6–T11/2026)
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 pr-2">Tháng</th>
                    <th className="py-2 px-2 text-right">Doanh thu</th>
                    <th className="py-2 px-2 text-right">Nhập KiotViet</th>
                    <th className="py-2 px-2 text-right">Trả hàng</th>
                    <th className="py-2 px-2 text-right">Đơn</th>
                    <th className="py-2 pl-2 text-right">Mua/DT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {branch.monthly.map((m) => (
                    <tr key={m.month}>
                      <td className="py-2 pr-2 font-medium text-slate-200">
                        {m.monthLabel}
                        {m.isDuplicateRevenueFlag && (
                          <span className="ml-1.5 rounded bg-amber-500/20 px-1 py-0.5 text-[10px] text-amber-300">
                            Lặp DT
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-2 text-right font-mono text-amber-300">
                        {m.revenue !== null ? formatCompactVnd(m.revenue) : '—'}
                      </td>
                      <td className="py-2 px-2 text-right font-mono text-sky-300">
                        {m.netPurchase > 0 ? formatCompactVnd(m.netPurchase) : '—'}
                      </td>
                      <td className="py-2 px-2 text-right font-mono text-rose-300">
                        {m.returnTotal > 0 ? `-${formatCompactVnd(m.returnTotal)}` : '—'}
                      </td>
                      <td className="py-2 px-2 text-right font-mono text-slate-400">
                        {m.invoiceCount}
                      </td>
                      <td className="py-2 pl-2 text-right font-mono font-semibold text-white">
                        {formatPercent(m.purchaseRatio)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Danh sách hóa đơn KiotViet thực tế */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
              <Package className="h-4 w-4 text-sky-400" />
              Hóa đơn xuất hàng từ KiotViet ({detail?.invoices.length ?? branch.totalInvoices} hóa đơn)
            </h4>

            {loading ? (
              <div className="flex items-center justify-center py-8 text-xs text-slate-400 gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-sky-400" />
                Đang tải danh sách hóa đơn từ cache KiotViet...
              </div>
            ) : error ? (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                {error}
              </div>
            ) : detail && detail.invoices.length > 0 ? (
              <div className="max-h-80 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-900 text-slate-400">
                    <tr className="border-b border-slate-800">
                      <th className="py-2 pr-2">Mã HĐ</th>
                      <th className="py-2 px-2">Ngày xuất</th>
                      <th className="py-2 px-2">Kho xuất</th>
                      <th className="py-2 pl-2 text-right">Giá trị</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/50">
                    {detail.invoices.slice(0, 80).map((inv) => (
                      <tr key={inv.id} className="hover:bg-slate-800/40">
                        <td className="py-2 pr-2 font-mono text-sky-300">
                          {inv.code}
                        </td>
                        <td className="py-2 px-2 font-mono text-slate-300">
                          {inv.purchaseDate.slice(0, 10)}
                        </td>
                        <td className="py-2 px-2 text-slate-400">
                          {inv.branchName}
                        </td>
                        <td className="py-2 pl-2 text-right font-mono font-medium text-white">
                          {formatVnd(inv.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {detail.invoices.length > 80 && (
                  <p className="mt-2 text-center text-[11px] text-slate-500">
                    Đang hiển thị 80 hóa đơn gần nhất trên tổng số {detail.invoices.length} hóa đơn.
                  </p>
                )}
              </div>
            ) : (
              <p className="py-4 text-center text-xs text-slate-500">
                Không có hóa đơn KiotViet phát sinh trong giai đoạn T6–T11/2026.
              </p>
            )}
          </div>
        </div>

        {/* Footer hành động */}
        <div className="flex items-center justify-between border-t border-slate-800 bg-slate-900/60 p-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-800 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-700"
          >
            Đóng lại
          </button>

          {branch.avgMonthlyRevenue && branch.avgPurchaseRatio && (
            <button
              type="button"
              onClick={() => {
                onSimulateFromBranch(branch);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-2 text-xs font-bold text-slate-950 hover:from-amber-400 hover:to-orange-400"
            >
              Mô phỏng đầu tư theo chi nhánh này
              <ArrowUpRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
