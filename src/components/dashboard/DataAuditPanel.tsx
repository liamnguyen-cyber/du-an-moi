'use client';

import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  ShieldCheck,
} from 'lucide-react';
import { formatCompactVnd, formatInteger, formatPercent } from '@/lib/format';
import type { AnalyticsPayload } from '@/lib/types';

interface DataAuditPanelProps {
  data: AnalyticsPayload;
}

export function DataAuditPanel({ data }: DataAuditPanelProps) {
  const branchesWithWarnings = data.branches.filter((b) => b.warnings.length > 0);
  const unmatchedCsvBranches = data.branches.filter(
    (b) => b.matchMethod === 'unmatched'
  );

  return (
    <div className="space-y-6">
      {/* Phương pháp kiểm toán & minh bạch */}
      <div className="print-card rounded-2xl border border-slate-800 bg-slate-900/80 p-6 shadow-lg space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-white">
              Phương pháp đối chiếu &amp; Minh bạch nguồn số liệu
            </h3>
            <p className="text-xs text-slate-400">
              Đồng bộ trực tiếp từ API KiotViet ({data.retailer}) lúc{' '}
              {new Date(data.syncedAt).toLocaleString('vi-VN')}
            </p>
          </div>
        </div>

        <ul className="space-y-2.5 text-sm text-slate-300">
          {data.dataQualityNotes.map((note, idx) => (
            <li key={idx} className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>{note}</span>
            </li>
          ))}
        </ul>

        <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <div className="text-xs text-slate-400">Tỷ lệ ghép cặp chi nhánh CSV ↔ KiotViet</div>
            <div className="mt-1 font-mono text-xl font-bold text-emerald-400">
              {formatPercent(data.overview.matchRatePercent)}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              {data.overview.totalMatchedCustomers} / {data.overview.totalCsvBranches} chi nhánh
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <div className="text-xs text-slate-400">Mẫu chi nhánh chuẩn (Benchmark)</div>
            <div className="mt-1 font-mono text-xl font-bold text-sky-300">
              {data.overview.reliableSampleCount} chi nhánh
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              Tỷ lệ Mua/DT nằm trong vùng hợp lý 10%–85%
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <div className="text-xs text-slate-400">Chi nhánh có cờ cần lưu ý</div>
            <div className="mt-1 font-mono text-xl font-bold text-amber-300">
              {branchesWithWarnings.length} chi nhánh
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              Gồm doanh số lặp T10–T11 hoặc tháng khai trương
            </div>
          </div>
        </div>
      </div>

      {/* 2 cột: Cảnh báo dữ liệu & Khách KiotViet ngoài bảng CSV */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="print-card rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg">
          <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
            <AlertTriangle className="h-4 w-4 text-amber-400" />
            Danh sách cảnh báo dữ liệu ({branchesWithWarnings.length})
          </h4>
          {branchesWithWarnings.length === 0 ? (
            <p className="text-xs text-slate-500">Không có cảnh báo nào.</p>
          ) : (
            <div className="max-h-96 overflow-y-auto space-y-2.5 pr-1">
              {branchesWithWarnings.map((b) => (
                <div
                  key={b.branchCode}
                  className="rounded-xl border border-amber-500/20 bg-amber-500/[0.05] p-3 text-xs"
                >
                  <div className="font-semibold text-amber-300">
                    {b.branchCode} · {b.branchName}
                  </div>
                  <div className="mt-1 space-y-0.5 text-slate-300">
                    {b.warnings.map((w, i) => (
                      <div key={i}>• {w}</div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {unmatchedCsvBranches.length > 0 && (
            <div className="mt-4 border-t border-slate-800 pt-3">
              <div className="mb-2 text-xs font-semibold text-slate-400">
                Chi nhánh CSV chưa phát sinh tài khoản KiotViet ({unmatchedCsvBranches.length} — đều chưa có doanh thu):
              </div>
              <div className="flex flex-wrap gap-1.5">
                {unmatchedCsvBranches.map((b) => (
                  <span
                    key={b.branchCode}
                    className="rounded-md border border-slate-700 bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300"
                  >
                    {b.branchCode} ({b.branchName})
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="print-card rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg">
          <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
            <Database className="h-4 w-4 text-sky-400" />
            Khách hàng KiotViet phát sinh giao dịch ngoài 6 file CSV ({data.unmatchedKiotVietCustomers.length})
          </h4>
          <p className="mb-3 text-xs text-slate-400">
            Bao gồm Kho trung chuyển (Kho Tổng Trà Vinh), thương hiệu khác (Hakimi, Ngưu Đình, Lẩu A Long...) hoặc chi nhánh chưa nằm trong file CSV doanh thu — đã được tách biệt để không làm sai lệch tỷ lệ COGS chuỗi Yagami.
          </p>
          <div className="max-h-96 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-slate-900 text-slate-400">
                <tr className="border-b border-slate-800">
                  <th className="py-2 pr-2">Mã KH</th>
                  <th className="py-2 px-2">Tên khách hàng</th>
                  <th className="py-2 px-2">Nhóm</th>
                  <th className="py-2 px-2 text-right">Đơn</th>
                  <th className="py-2 pl-2 text-right">Mua T6–T11</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {data.unmatchedKiotVietCustomers.map((c) => (
                  <tr key={c.code}>
                    <td className="py-2 pr-2 font-mono text-sky-300">{c.code}</td>
                    <td className="py-2 px-2 text-slate-200">{c.name}</td>
                    <td className="py-2 px-2 text-slate-400">{c.groups}</td>
                    <td className="py-2 px-2 text-right font-mono text-slate-400">
                      {formatInteger(c.invoiceCount)}
                    </td>
                    <td className="py-2 pl-2 text-right font-mono font-semibold text-white">
                      {formatCompactVnd(c.netPurchase)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
