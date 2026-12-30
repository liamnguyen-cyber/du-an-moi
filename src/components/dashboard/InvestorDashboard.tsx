'use client';

import React, { useCallback, useState } from 'react';
import {
  BarChart3,
  Calculator,
  ClipboardCheck,
  Loader2,
  Map as MapIcon,
  Printer,
  RefreshCw,
  Store,
} from 'lucide-react';
import { AlertDialog, type AlertVariant } from '@/components/ui/AlertDialog';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { BranchDetailDrawer } from '@/components/dashboard/BranchDetailDrawer';
import { BranchExplorer } from '@/components/dashboard/BranchExplorer';
import { BranchMapExplorer } from '@/components/dashboard/BranchMapExplorer';
import { DataAuditPanel } from '@/components/dashboard/DataAuditPanel';
import { ExecutiveOverview } from '@/components/dashboard/ExecutiveOverview';
import { InvestmentSimulator } from '@/components/dashboard/InvestmentSimulator';
import { buildDefaultInvestmentInputs } from '@/lib/analytics/financial-model';
import type {
  AnalyticsPayload,
  BenchmarkPercentile,
  BranchReconciliation,
  InvestmentInputs,
} from '@/lib/types';

interface InvestorDashboardProps {
  initialData: AnalyticsPayload;
}

type ActiveTab = 'overview' | 'simulator' | 'map' | 'branches' | 'audit';

export function InvestorDashboard({ initialData }: InvestorDashboardProps) {
  const [data, setData] = useState<AnalyticsPayload>(initialData);
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [selectedWarehouse, setSelectedWarehouse] = useState<'all' | number>(
    initialData.selectedWarehouse
  );
  const [selectedBrand, setSelectedBrand] = useState<'all' | 'Yagami' | 'Chiba'>(
    initialData.selectedBrand
  );
  const [loadingFilter, setLoadingFilter] = useState(false);

  // State bộ dự toán đầu tư (mặc định dùng Trung vị P50 thực tế của chuỗi)
  const [inputs, setInputs] = useState<InvestmentInputs>(() =>
    buildDefaultInvestmentInputs(
      initialData.overview.medianMonthlyRevenue,
      initialData.overview.medianPurchaseRatio
    )
  );
  const [scenarioLabel, setScenarioLabel] = useState<string>(
    'Trung vị chuỗi thực tế (P50)'
  );

  // Drawer chi tiết chi nhánh
  const [selectedBranch, setSelectedBranch] =
    useState<BranchReconciliation | null>(null);

  // Dialog xác nhận đồng bộ KiotViet & thông báo kết quả
  const [confirmSyncOpen, setConfirmSyncOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [alertState, setAlertState] = useState<{
    open: boolean;
    variant: AlertVariant;
    title: string;
    description: string;
  }>({
    open: false,
    variant: 'info',
    title: '',
    description: '',
  });

  const fetchFilteredAnalytics = useCallback(
    async (warehouse: 'all' | number, brand: 'all' | 'Yagami' | 'Chiba') => {
      setLoadingFilter(true);
      try {
        const res = await fetch(
          `/api/analytics?warehouse=${warehouse}&brand=${brand}`,
          { cache: 'no-store' }
        );
        if (!res.ok) {
          const errBody = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          throw new Error(errBody.error ?? `Lỗi máy chủ (${res.status})`);
        }
        const nextData = (await res.json()) as AnalyticsPayload;
        setData(nextData);
      } catch (err) {
        setAlertState({
          open: true,
          variant: 'error',
          title: 'Không thể lọc dữ liệu',
          description:
            err instanceof Error
              ? err.message
              : 'Đã có lỗi xảy ra khi tải dữ liệu đối chiếu.',
        });
      } finally {
        setLoadingFilter(false);
      }
    },
    []
  );

  const handleWarehouseChange = (rawValue: string) => {
    const nextW: 'all' | number = rawValue === 'all' ? 'all' : Number(rawValue);
    setSelectedWarehouse(nextW);
    void fetchFilteredAnalytics(nextW, selectedBrand);
  };

  const handleBrandChange = (nextB: 'all' | 'Yagami' | 'Chiba') => {
    setSelectedBrand(nextB);
    void fetchFilteredAnalytics(selectedWarehouse, nextB);
  };

  const handleSyncKiotViet = async () => {
    setSyncing(true);
    try {
      const res = await fetch('/api/kiotviet/sync', { method: 'POST' });
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        invoicesCount?: number;
        customersCount?: number;
        syncedAt?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(body.error ?? `Lỗi đồng bộ (${res.status})`);
      }

      await fetchFilteredAnalytics(selectedWarehouse, selectedBrand);
      setConfirmSyncOpen(false);
      setAlertState({
        open: true,
        variant: 'success',
        title: 'Đồng bộ KiotViet thành công',
        description: `Đã cập nhật mới nhất ${body.invoicesCount?.toLocaleString('vi-VN') ?? 0} hóa đơn hoàn thành và ${body.customersCount ?? 0} khách hàng từ KiotViet.`,
      });
    } catch (err) {
      setConfirmSyncOpen(false);
      setAlertState({
        open: true,
        variant: 'error',
        title: 'Đồng bộ KiotViet thất bại',
        description:
          err instanceof Error
            ? err.message
            : 'Không thể kết nối tới API KiotViet.',
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleApplyBenchmark = (b: BenchmarkPercentile) => {
    setInputs((prev) => ({
      ...prev,
      monthlyRevenue: Math.round(b.monthlyRevenue / 1_000_000) * 1_000_000,
      kiotVietCogsPercent: Number(b.purchaseRatio.toFixed(1)),
    }));
    setScenarioLabel(b.label);
    setActiveTab('simulator');
  };

  const handleSimulateFromBranch = (branch: BranchReconciliation) => {
    if (!branch.avgMonthlyRevenue || !branch.avgPurchaseRatio) return;
    setInputs((prev) => ({
      ...prev,
      monthlyRevenue:
        Math.round(branch.avgMonthlyRevenue! / 1_000_000) * 1_000_000,
      kiotVietCogsPercent: Number(branch.avgPurchaseRatio!.toFixed(1)),
      managementFeePercent: branch.feePercent > 0 ? branch.feePercent : 1,
    }));
    setScenarioLabel(`Mô phỏng theo ${branch.branchCode} – ${branch.branchName}`);
    setActiveTab('simulator');
  };

  const handleResetDefaults = () => {
    setInputs(
      buildDefaultInvestmentInputs(
        data.overview.medianMonthlyRevenue,
        data.overview.medianPurchaseRatio
      )
    );
    setScenarioLabel('Trung vị chuỗi thực tế (P50)');
  };

  const tabs: Array<{
    id: ActiveTab;
    label: string;
    icon: React.ReactNode;
    badge?: string;
  }> = [
    {
      id: 'overview',
      label: 'Tổng quan & Đối chiếu',
      icon: <BarChart3 className="h-4 w-4" />,
    },
    {
      id: 'simulator',
      label: 'Dự toán & Hoàn vốn 1 CN',
      icon: <Calculator className="h-4 w-4" />,
      badge: 'Pitch',
    },
    {
      id: 'map',
      label: 'Bản đồ Khu vực',
      icon: <MapIcon className="h-4 w-4" />,
      badge: String(data.overview.totalCsvBranches),
    },
    {
      id: 'branches',
      label: 'Chi tiết từng chi nhánh',
      icon: <Store className="h-4 w-4" />,
      badge: String(data.overview.branchesWithPairedData),
    },
    {
      id: 'audit',
      label: 'Minh bạch & Kiểm toán',
      icon: <ClipboardCheck className="h-4 w-4" />,
    },
  ];

  return (
    <div className="min-h-screen bg-[#090d16]">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#090d16]/90 backdrop-blur-md">
        <div className="mx-auto max-w-[1440px] px-4 py-3.5 sm:px-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* Brand Title */}
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 font-black text-slate-950 shadow-lg shadow-amber-900/30">
                YG
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-base font-bold tracking-tight text-white sm:text-lg">
                    YAGAMI INVESTMENT DECK
                  </h1>
                  <span className="hidden rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-emerald-300 sm:inline-block">
                    KiotViet Live Data
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  Hồ sơ gọi vốn mở chi nhánh · Đối chiếu nhập hàng KiotViet &amp; Doanh thu T6–T11/2026
                </p>
              </div>
            </div>

            {/* Bộ lọc toàn cục & Công cụ */}
            <div className="no-print flex flex-wrap items-center gap-2">
              <select
                value={String(selectedWarehouse)}
                onChange={(e) => handleWarehouseChange(e.target.value)}
                disabled={loadingFilter}
                aria-label="Chọn kho KiotViet"
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 outline-none focus:border-amber-500"
              >
                <option value="all">
                  Tất cả kho ({data.warehouses.length} kho)
                </option>
                {data.warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>

              <select
                value={selectedBrand}
                onChange={(e) =>
                  handleBrandChange(
                    e.target.value as 'all' | 'Yagami' | 'Chiba'
                  )
                }
                disabled={loadingFilter}
                aria-label="Chọn thương hiệu"
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 outline-none focus:border-amber-500"
              >
                <option value="all">Tất cả thương hiệu</option>
                <option value="Yagami">Chuỗi Yagami</option>
                <option value="Chiba">Chuỗi Chiba</option>
              </select>

              <button
                type="button"
                onClick={() => setConfirmSyncOpen(true)}
                disabled={syncing || loadingFilter}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-300 transition-colors hover:bg-sky-500/20 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`}
                />
                Đồng bộ KiotViet
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-700"
              >
                <Printer className="h-3.5 w-3.5" />
                In / PDF
              </button>
            </div>
          </div>

          {/* Tabs Navigation */}
          <nav className="no-print mt-3 flex items-center gap-1 overflow-x-auto pb-0.5">
            {tabs.map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all sm:text-sm ${
                    active
                      ? 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/40'
                      : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                  {t.badge && (
                    <span
                      className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] ${
                        active
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {t.badge}
                    </span>
                  )}
                </button>
              );
            })}

            {loadingFilter && (
              <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-amber-300">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Đang tính toán...
              </span>
            )}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
        {activeTab === 'overview' && (
          <ExecutiveOverview
            data={data}
            onApplyBenchmark={handleApplyBenchmark}
          />
        )}

        {activeTab === 'simulator' && (
          <InvestmentSimulator
            data={data}
            inputs={inputs}
            activeScenarioLabel={scenarioLabel}
            onChangeInputs={(next, label) => {
              setInputs(next);
              if (label) setScenarioLabel(label);
            }}
            onApplyBenchmark={handleApplyBenchmark}
            onResetDefaults={handleResetDefaults}
          />
        )}

        {activeTab === 'map' && (
          <BranchMapExplorer
            data={data}
            onInspectBranch={(b) => setSelectedBranch(b)}
            onSimulateFromBranch={handleSimulateFromBranch}
          />
        )}

        {activeTab === 'branches' && (
          <BranchExplorer
            data={data}
            onSelectBranch={(b) => setSelectedBranch(b)}
            onSimulateFromBranch={handleSimulateFromBranch}
          />
        )}

        {activeTab === 'audit' && <DataAuditPanel data={data} />}
      </main>

      {/* Drawer xem hóa đơn chi tiết từng chi nhánh */}
      <BranchDetailDrawer
        branch={selectedBranch}
        selectedWarehouse={selectedWarehouse}
        onClose={() => setSelectedBranch(null)}
        onSimulateFromBranch={handleSimulateFromBranch}
      />

      {/* Hộp thoại xác nhận đồng bộ KiotViet */}
      <ConfirmDialog
        open={confirmSyncOpen}
        title="Đồng bộ lại dữ liệu từ KiotViet?"
        description="Hệ thống sẽ kết nối trực tiếp tới API KiotViet (cả 2 kho: Tổng kho YAGAMI và Kho Bình Dương) để kéo mới toàn bộ hóa đơn, phiếu trả hàng và khách hàng T6–T12/2026. Quá trình có thể mất 2–4 phút do lượng hóa đơn lớn (~9.400 hóa đơn)."
        confirmLabel="Bắt đầu đồng bộ"
        cancelLabel="Hủy"
        isLoading={syncing}
        onConfirm={() => void handleSyncKiotViet()}
        onCancel={() => setConfirmSyncOpen(false)}
      />

      {/* Hộp thoại thông báo */}
      <AlertDialog
        open={alertState.open}
        variant={alertState.variant}
        title={alertState.title}
        description={alertState.description}
        onClose={() => setAlertState((prev) => ({ ...prev, open: false }))}
      />
    </div>
  );
}
