'use client';

import React, { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  Calculator,
  Compass,
  Eye,
  Layers,
  MapPin,
  Search,
  Warehouse,
} from 'lucide-react';
import {
  formatCompactVnd,
  formatMillions,
  formatPercent,
} from '@/lib/format';
import {
  buildRegionalStats,
  getBranchGeoLocation,
  type ProvinceSummary,
  type VietnamRegion,
} from '@/lib/geo/branch-locations';
import type {
  MapColorMode,
  MappedBranchItem,
  MapTileStyle,
  MapViewportTarget,
} from '@/components/dashboard/BranchMapCanvas';
import type { AnalyticsPayload, BranchReconciliation } from '@/lib/types';

const BranchMapCanvas = dynamic(
  () =>
    import('@/components/dashboard/BranchMapCanvas').then(
      (mod) => mod.BranchMapCanvas
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[540px] w-full items-center justify-center rounded-xl border border-slate-800 bg-slate-950/70 text-sm text-slate-400">
        Đang tải bản đồ tương tác khu vực...
      </div>
    ),
  }
);

interface BranchMapExplorerProps {
  data: AnalyticsPayload;
  onInspectBranch: (branch: BranchReconciliation) => void;
  onSimulateFromBranch: (branch: BranchReconciliation) => void;
}

const REGION_FILTERS: Array<'ALL' | VietnamRegion> = [
  'ALL',
  'Miền Tây (ĐBSCL)',
  'Đông Nam Bộ',
  'Nam Trung Bộ & Tây Nguyên',
];

export function BranchMapExplorer({
  data,
  onInspectBranch,
  onSimulateFromBranch,
}: BranchMapExplorerProps) {
  const [regionFilter, setRegionFilter] = useState<'ALL' | VietnamRegion>('ALL');
  const [provinceFilter, setProvinceFilter] = useState<string>('ALL');
  const [tierFilter, setTierFilter] = useState<'ALL' | 'S' | 'A' | 'B' | 'C'>('ALL');
  const [onlyWithRevenue, setOnlyWithRevenue] = useState<boolean>(false);
  const [tileStyle, setTileStyle] = useState<MapTileStyle>('dark');
  const [colorMode, setColorMode] = useState<MapColorMode>('revenue');
  const [showWarehouses, setShowWarehouses] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedItem, setSelectedItem] = useState<MappedBranchItem | null>(null);
  const [viewportTarget, setViewportTarget] = useState<MapViewportTarget | null>(
    null
  );

  const { provinces, regions } = useMemo(
    () => buildRegionalStats(data.branches),
    [data.branches]
  );

  const allMappedItems = useMemo<MappedBranchItem[]>(() => {
    const list: MappedBranchItem[] = [];
    for (const branch of data.branches) {
      const geo = getBranchGeoLocation(branch.branchCode);
      if (geo) {
        list.push({ branch, geo });
      }
    }
    return list;
  }, [data.branches]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allMappedItems.filter(({ branch, geo }) => {
      if (regionFilter !== 'ALL' && geo.region !== regionFilter) return false;
      if (provinceFilter !== 'ALL' && geo.province !== provinceFilter) return false;
      if (tierFilter !== 'ALL' && branch.tier !== tierFilter) return false;
      if (onlyWithRevenue && (!branch.avgMonthlyRevenue || branch.avgMonthlyRevenue <= 0)) {
        return false;
      }
      if (q) {
        const hay = `${branch.branchCode} ${branch.branchName} ${geo.district} ${geo.province}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    allMappedItems,
    onlyWithRevenue,
    provinceFilter,
    regionFilter,
    searchQuery,
    tierFilter,
  ]);

  const visibleProvinces = useMemo(() => {
    if (regionFilter === 'ALL') return provinces;
    return provinces.filter((p) => p.region === regionFilter);
  }, [provinces, regionFilter]);

  const focusProvince = (p: ProvinceSummary) => {
    setProvinceFilter(p.province);
    setViewportTarget({
      lat: p.centerLat,
      lng: p.centerLng,
      zoom: 10,
      nonce: Date.now(),
    });
  };

  const focusBranch = (item: MappedBranchItem) => {
    setSelectedItem(item);
    setViewportTarget({
      lat: item.geo.lat,
      lng: item.geo.lng,
      zoom: 12,
      nonce: Date.now(),
    });
  };

  const resetViewport = () => {
    setRegionFilter('ALL');
    setProvinceFilter('ALL');
    setTierFilter('ALL');
    setSearchQuery('');
    setViewportTarget({
      lat: 10.42,
      lng: 106.12,
      zoom: 8,
      nonce: Date.now(),
    });
  };

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return allMappedItems
      .filter(({ branch, geo }) =>
        `${branch.branchCode} ${branch.branchName} ${geo.district} ${geo.province}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 8);
  }, [allMappedItems, searchQuery]);

  return (
    <div className="space-y-6">
      {/* 3 Thẻ Tổng quan theo Vùng kinh tế */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {regions.map((r) => {
          const isActive = regionFilter === r.region;
          return (
            <button
              key={r.region}
              type="button"
              onClick={() => {
                const nextRegion = isActive ? 'ALL' : r.region;
                setRegionFilter(nextRegion);
                setProvinceFilter('ALL');
                if (nextRegion === 'Miền Tây (ĐBSCL)') {
                  setViewportTarget({ lat: 10.0, lng: 105.65, zoom: 8, nonce: Date.now() });
                } else if (nextRegion === 'Đông Nam Bộ') {
                  setViewportTarget({ lat: 11.05, lng: 106.75, zoom: 9, nonce: Date.now() });
                } else if (nextRegion === 'Nam Trung Bộ & Tây Nguyên') {
                  setViewportTarget({ lat: 11.65, lng: 108.55, zoom: 8, nonce: Date.now() });
                } else {
                  setViewportTarget({ lat: 10.42, lng: 106.12, zoom: 8, nonce: Date.now() });
                }
              }}
              className={`print-card text-left rounded-2xl border p-5 transition-all ${
                isActive
                  ? 'border-amber-500/60 bg-amber-500/10 ring-1 ring-amber-500/40'
                  : 'border-slate-800 bg-slate-900/80 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  {r.region}
                </span>
                <span className="shrink-0 whitespace-nowrap rounded-md bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                  {r.provinceCount} tỉnh/TP
                </span>
              </div>
              <div className="mt-2.5 flex items-baseline justify-between gap-2">
                <div className="font-mono text-xl font-bold text-white">
                  {formatMillions(r.avgMonthlyRevenue)}
                  <span className="ml-1 text-xs font-normal text-slate-400">
                    DT TB/CN
                  </span>
                </div>
                <span className="font-mono text-xs text-sky-300">
                  Mua/DT {formatPercent(r.avgPurchaseRatio)}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-slate-400">
                <span className="whitespace-nowrap">
                  Phủ sóng:{' '}
                  <strong className="text-slate-200">{r.totalBranches} CN</strong> ({r.branchesWithRevenue} có DT)
                </span>
                <span className="whitespace-nowrap">
                  Tổng DT:{' '}
                  <strong className="font-mono text-emerald-300">
                    {formatCompactVnd(r.totalMonthlyRevenue)}/th
                  </strong>
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Thanh điều khiển Bản đồ */}
      <div className="print-card relative z-20 rounded-2xl border border-slate-800 bg-slate-900/80 p-4 shadow-lg space-y-3">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm chi nhánh, huyện, tỉnh..."
                className="w-60 rounded-lg border border-slate-700 bg-slate-950 py-1.5 pl-8 pr-3 text-xs text-white outline-none focus:border-amber-500"
              />
              {searchMatches.length > 0 && (
                <div className="absolute left-0 top-full z-[1500] mt-1 w-72 overflow-hidden rounded-xl border border-slate-700 bg-slate-900 shadow-2xl">
                  {searchMatches.map((item) => (
                    <button
                      key={item.branch.branchCode}
                      type="button"
                      onClick={() => {
                        focusBranch(item);
                        setSearchQuery('');
                      }}
                      className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-slate-800"
                    >
                      <div className="truncate">
                        <span className="font-mono font-semibold text-amber-300">
                          {item.branch.branchCode}
                        </span>{' '}
                        <span className="text-white">{item.branch.branchName}</span>
                        <div className="text-[11px] text-slate-400">
                          {item.geo.district}, {item.geo.province}
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] text-emerald-300">
                        {formatMillions(item.branch.avgMonthlyRevenue)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <select
              value={regionFilter}
              onChange={(e) => {
                setRegionFilter(e.target.value as 'ALL' | VietnamRegion);
                setProvinceFilter('ALL');
              }}
              aria-label="Lọc theo vùng"
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-amber-500"
            >
              {REGION_FILTERS.map((rf) => (
                <option key={rf} value={rf}>
                  {rf === 'ALL' ? 'Tất cả vùng miền' : rf}
                </option>
              ))}
            </select>

            <select
              value={provinceFilter}
              onChange={(e) => {
                const val = e.target.value;
                setProvinceFilter(val);
                const found = provinces.find((p) => p.province === val);
                if (found) {
                  setViewportTarget({
                    lat: found.centerLat,
                    lng: found.centerLng,
                    zoom: 10,
                    nonce: Date.now(),
                  });
                }
              }}
              aria-label="Lọc theo tỉnh thành"
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-amber-500"
            >
              <option value="ALL">Tất cả tỉnh/TP ({provinces.length})</option>
              {visibleProvinces.map((p) => (
                <option key={p.province} value={p.province}>
                  {p.province} ({p.totalBranches} CN)
                </option>
              ))}
            </select>

            <select
              value={tierFilter}
              onChange={(e) =>
                setTierFilter(e.target.value as 'ALL' | 'S' | 'A' | 'B' | 'C')
              }
              aria-label="Lọc theo Tier"
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-amber-500"
            >
              <option value="ALL">Mọi Tier</option>
              <option value="S">Tier S (≥ 1,2 tỷ)</option>
              <option value="A">Tier A (800tr–1,2 tỷ)</option>
              <option value="B">Tier B (500–800tr)</option>
              <option value="C">Tier C (&lt; 500tr)</option>
            </select>

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={onlyWithRevenue}
                onChange={(e) => setOnlyWithRevenue(e.target.checked)}
                className="accent-amber-500"
              />
              Chỉ CN có doanh thu
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Chế độ tô màu */}
            <div className="flex items-center rounded-lg border border-slate-700 bg-slate-950 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setColorMode('revenue')}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                  colorMode === 'revenue'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Màu theo Doanh thu
              </button>
              <button
                type="button"
                onClick={() => setColorMode('cogs')}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                  colorMode === 'cogs'
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Màu theo % Nhập Kho
              </button>
            </div>

            {/* Lớp nền bản đồ */}
            <div className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 p-0.5 text-xs">
              <Layers className="ml-1.5 h-3.5 w-3.5 text-slate-500" />
              {(
                [
                  ['dark', 'Tối'],
                  ['street', 'Đường phố'],
                  ['satellite', 'Vệ tinh'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTileStyle(id)}
                  className={`rounded-md px-2 py-1 font-medium transition-colors ${
                    tileStyle === id
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowWarehouses((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                showWarehouses
                  ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                  : 'border-slate-700 bg-slate-950 text-slate-400'
              }`}
            >
              <Warehouse className="h-3.5 w-3.5" />2 Kho
            </button>

            <button
              type="button"
              onClick={resetViewport}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              <Compass className="h-3.5 w-3.5" />
              Toàn miền Nam
            </button>
          </div>
        </div>
      </div>

      {/* Khu vực Bản đồ (8 cột) + Bảng Xếp hạng Tỉnh & Chi tiết Chi nhánh chọn (4 cột) */}
      <div className="relative z-10 grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-8 space-y-3">
          <div className="relative rounded-2xl border border-slate-800 bg-slate-900/80 p-3 shadow-xl">
            <BranchMapCanvas
              items={filteredItems}
              tileStyle={tileStyle}
              colorMode={colorMode}
              showWarehouses={showWarehouses}
              selectedBranchCode={selectedItem?.branch.branchCode ?? null}
              viewportTarget={viewportTarget}
              onSelectBranch={(item) => setSelectedItem(item)}
            />

            {/* Chú giải bản đồ (Legend) */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-400">
              {colorMode === 'revenue' ? (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-semibold text-slate-300">Chú giải doanh thu:</span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded-full bg-amber-500" /> Tier S (≥1,2 tỷ)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded-full bg-emerald-500" /> Tier A (800tr–1,2 tỷ)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded-full bg-sky-400" /> Tier B (500–800tr)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded-full bg-purple-500" /> Tier C (&lt;500tr)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-slate-500" /> Chưa nhập DT CSV
                  </span>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-semibold text-slate-300">Tỷ lệ Nhập Tổng kho / DT:</span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded-full bg-emerald-500" /> &lt;25%
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded-full bg-sky-400" /> 25–35%
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded-full bg-amber-500" /> 35–45%
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded-full bg-rose-500" /> &gt;45%
                  </span>
                </div>
              )}

              <span className="font-mono text-slate-300">
                Đang hiển thị: <strong>{filteredItems.length}</strong>/{allMappedItems.length} chi nhánh
              </span>
            </div>
          </div>

          {/* Card chi tiết chi nhánh đang chọn trên bản đồ */}
          {selectedItem ? (
            <div className="rounded-2xl border border-amber-500/35 bg-gradient-to-r from-slate-900 via-[#121c30] to-slate-900 p-4 shadow-lg">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-amber-500/20 px-2 py-0.5 font-mono text-xs font-bold text-amber-300">
                      {selectedItem.branch.branchCode}
                    </span>
                    <span className="rounded-md bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
                      Tier {selectedItem.branch.tier}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                      <MapPin className="h-3.5 w-3.5 text-amber-400" />
                      {selectedItem.geo.district}, {selectedItem.geo.province} ({selectedItem.geo.region})
                    </span>
                  </div>
                  <h4 className="text-base font-bold text-white">
                    {selectedItem.branch.branchName}
                  </h4>
                  {selectedItem.geo.address && (
                    <p className="text-xs text-slate-400">
                      Địa chỉ: {selectedItem.geo.address}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-4 pt-1 text-xs">
                    <span>
                      DT TB/tháng:{' '}
                      <strong className="font-mono text-amber-300">
                        {formatMillions(selectedItem.branch.avgMonthlyRevenue)}
                      </strong>
                    </span>
                    <span>
                      Nhập KiotViet TB:{' '}
                      <strong className="font-mono text-sky-300">
                        {formatMillions(selectedItem.branch.avgMonthlyNetPurchase)}
                      </strong>
                    </span>
                    <span>
                      Tỷ lệ Mua/DT:{' '}
                      <strong className="font-mono text-white">
                        {formatPercent(selectedItem.branch.avgPurchaseRatio)}
                      </strong>
                    </span>
                    <span>
                      Biên sau Kho:{' '}
                      <strong className="font-mono text-emerald-400">
                        {formatPercent(selectedItem.branch.avgGrossMarginAfterKiotViet)}
                      </strong>
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onInspectBranch(selectedItem.branch)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-sky-500/60 hover:text-sky-300"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Soi hóa đơn KiotViet
                  </button>
                  {selectedItem.branch.avgMonthlyRevenue &&
                    selectedItem.branch.avgPurchaseRatio && (
                      <button
                        type="button"
                        onClick={() => onSimulateFromBranch(selectedItem.branch)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:from-amber-400 hover:to-orange-400"
                      >
                        <Calculator className="h-3.5 w-3.5" />
                        Mô phỏng mở CN tại đây
                      </button>
                    )}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-800/80 bg-slate-900/50 px-4 py-3 text-xs text-slate-400">
              💡 <strong>Mẹo thao tác:</strong> Di chuột vào bất kỳ chấm tròn nào để xem nhanh doanh thu &amp; nhập kho; bấm trực tiếp vào chấm tròn để soi hóa đơn KiotViet hoặc lấy làm mẫu mô phỏng đầu tư. Bấm vào 1 tỉnh bên phải để zoom thẳng vào tỉnh đó.
            </div>
          )}
        </div>

        {/* Cột phải: Xếp hạng doanh thu theo Tỉnh / Thành phố */}
        <div className="xl:col-span-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-4 shadow-lg flex flex-col">
          <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Doanh thu theo Tỉnh / Thành phố ({visibleProvinces.length})
              </h3>
              <p className="text-[11px] text-slate-400">
                Bấm vào 1 tỉnh để zoom bản đồ tới khu vực đó
              </p>
            </div>
            {provinceFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => {
                  setProvinceFilter('ALL');
                  setViewportTarget({ lat: 10.42, lng: 106.12, zoom: 8, nonce: Date.now() });
                }}
                className="text-xs font-medium text-amber-400 hover:underline"
              >
                Bỏ chọn tỉnh
              </button>
            )}
          </div>

          <div className="max-h-[590px] overflow-y-auto space-y-2 pr-1">
            {visibleProvinces.map((p, idx) => {
              const isSelected = provinceFilter === p.province;
              return (
                <button
                  key={p.province}
                  type="button"
                  onClick={() => focusProvince(p)}
                  className={`w-full rounded-xl border p-3 text-left transition-all ${
                    isSelected
                      ? 'border-amber-500/60 bg-amber-500/15'
                      : 'border-slate-800/80 bg-slate-950/60 hover:border-slate-700 hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 truncate">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-slate-800 font-mono text-[10px] font-bold text-slate-300">
                        {idx + 1}
                      </span>
                      <span className="truncate text-sm font-semibold text-white">
                        {p.province}
                      </span>
                    </div>
                    <span className="shrink-0 font-mono text-xs font-bold text-amber-300">
                      {p.avgMonthlyRevenue
                        ? `${formatMillions(p.avgMonthlyRevenue)}/CN`
                        : 'Chưa có DT'}
                    </span>
                  </div>

                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
                    <span>
                      {p.totalBranches} CN ({p.branchesWithRevenue} có DT)
                    </span>
                    <span className="font-mono text-emerald-300">
                      Tổng: {formatCompactVnd(p.totalMonthlyRevenue)}/th
                    </span>
                  </div>

                  {p.topBranchName && (
                    <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                      <span className="truncate pr-2">
                        Top: <span className="text-slate-300">{p.topBranchName}</span>
                      </span>
                      <span className="shrink-0 font-mono text-sky-300">
                        {formatPercent(p.avgPurchaseRatio)} kho
                      </span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
