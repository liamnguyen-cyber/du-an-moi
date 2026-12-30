'use client';

import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { formatMillions, formatPercent } from '@/lib/format';
import {
  WAREHOUSE_GEO_LOCATIONS,
  type BranchGeoLocation,
} from '@/lib/geo/branch-locations';
import type { BranchReconciliation } from '@/lib/types';

export type MapTileStyle = 'dark' | 'street' | 'satellite';
export type MapColorMode = 'revenue' | 'cogs';

export interface MappedBranchItem {
  branch: BranchReconciliation;
  geo: BranchGeoLocation;
}

export interface MapViewportTarget {
  lat: number;
  lng: number;
  zoom: number;
  nonce: number;
}

interface BranchMapCanvasProps {
  items: MappedBranchItem[];
  tileStyle: MapTileStyle;
  colorMode: MapColorMode;
  showWarehouses: boolean;
  selectedBranchCode: string | null;
  viewportTarget: MapViewportTarget | null;
  onSelectBranch: (item: MappedBranchItem) => void;
}

const TILE_CONFIGS: Record<
  MapTileStyle,
  {
    url: string;
    labelOverlayUrl?: string;
    attribution: string;
    maxZoom: number;
  }
> = {
  dark: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    labelOverlayUrl:
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Esri, HERE, Garmin',
    maxZoom: 16,
  },
  street: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    labelOverlayUrl:
      'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri',
    maxZoom: 18,
  },
};

function getRevenueColor(branch: BranchReconciliation): string {
  switch (branch.tier) {
    case 'S':
      return '#f59e0b'; // Vàng hổ phách >= 1.2 tỷ
    case 'A':
      return '#10b981'; // Xanh ngọc 800tr - 1.2 tỷ
    case 'B':
      return '#38bdf8'; // Xanh dương 500tr - 800tr
    case 'C':
      return '#a855f7'; // Tím < 500tr
    default:
      return '#64748b'; // Xám (chưa nhập DT CSV)
  }
}

function getCogsColor(branch: BranchReconciliation): string {
  const ratio = branch.avgPurchaseRatio;
  if (ratio === null) return '#64748b';
  if (ratio < 25) return '#10b981';
  if (ratio <= 35) return '#38bdf8';
  if (ratio <= 45) return '#f59e0b';
  return '#f43f5e';
}

function getMarkerRadius(branch: BranchReconciliation, isSelected: boolean): number {
  const rev = branch.avgMonthlyRevenue;
  let base = 5;
  if (rev !== null && rev > 0) {
    if (rev >= 1_800_000_000) base = 17;
    else if (rev >= 1_200_000_000) base = 14;
    else if (rev >= 800_000_000) base = 11.5;
    else if (rev >= 500_000_000) base = 9;
    else base = 7;
  }
  return isSelected ? base + 3 : base;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function BranchMapCanvas({
  items,
  tileStyle,
  colorMode,
  showWarehouses,
  selectedBranchCode,
  viewportTarget,
  onSelectBranch,
}: BranchMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const labelLayerRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const warehousesLayerRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelectBranch);

  onSelectRef.current = onSelectBranch;

  // Khởi tạo bản đồ Leaflet 1 lần duy nhất
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [10.42, 106.12],
      zoom: 8,
      minZoom: 6,
      maxZoom: 18,
      zoomControl: true,
    });

    mapRef.current = map;
    markersLayerRef.current = L.layerGroup().addTo(map);
    warehousesLayerRef.current = L.layerGroup().addTo(map);

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      labelLayerRef.current = null;
      markersLayerRef.current = null;
      warehousesLayerRef.current = null;
    };
  }, []);

  // Đổi nền bản đồ (Dark / Đường phố / Vệ tinh)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }
    if (labelLayerRef.current) {
      map.removeLayer(labelLayerRef.current);
      labelLayerRef.current = null;
    }

    const cfg = TILE_CONFIGS[tileStyle];
    tileLayerRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
    }).addTo(map);

    if (cfg.labelOverlayUrl) {
      labelLayerRef.current = L.tileLayer(cfg.labelOverlayUrl, {
        maxZoom: cfg.maxZoom,
        opacity: 0.9,
      }).addTo(map);
    }
  }, [tileStyle]);

  // Vẽ lại các điểm chi nhánh khi bộ lọc hoặc chế độ màu thay đổi
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;

    layer.clearLayers();

    // Vẽ chi nhánh chưa có DT trước, chi nhánh doanh thu cao lên trên cùng để dễ click
    const sortedItems = [...items].sort(
      (a, b) =>
        (a.branch.avgMonthlyRevenue ?? -1) - (b.branch.avgMonthlyRevenue ?? -1)
    );

    for (const item of sortedItems) {
      const { branch, geo } = item;
      const isSelected = branch.branchCode === selectedBranchCode;
      const fillColor =
        colorMode === 'revenue' ? getRevenueColor(branch) : getCogsColor(branch);
      const radius = getMarkerRadius(branch, isSelected);
      const hasRev =
        branch.avgMonthlyRevenue !== null && branch.avgMonthlyRevenue > 0;

      const marker = L.circleMarker([geo.lat, geo.lng], {
        radius,
        fillColor,
        color: isSelected ? '#ffffff' : hasRev ? '#0f172a' : '#94a3b8',
        weight: isSelected ? 3 : hasRev ? 1.5 : 1,
        opacity: 1,
        fillOpacity: isSelected ? 0.96 : hasRev ? 0.82 : 0.45,
      });

      const tooltipHtml = `
        <div style="min-width: 195px; line-height: 1.45;">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:4px;">
            <strong style="color:#fbbf24; font-family:monospace;">${escapeHtml(branch.branchCode)}</strong>
            <span style="font-size:10px; padding:1px 6px; border-radius:4px; background:#1e293b; color:#cbd5e1;">Tier ${escapeHtml(branch.tier)}</span>
          </div>
          <div style="font-weight:700; color:#ffffff; margin-bottom:2px;">${escapeHtml(branch.branchName)}</div>
          <div style="font-size:11px; color:#94a3b8; margin-bottom:6px;">${escapeHtml(geo.district)}, ${escapeHtml(geo.province)}</div>
          <div style="display:flex; justify-content:space-between; font-size:11px;">
            <span style="color:#94a3b8;">DT TB/tháng:</span>
            <strong style="color:#fbbf24; font-family:monospace;">${escapeHtml(formatMillions(branch.avgMonthlyRevenue))}</strong>
          </div>
          <div style="display:flex; justify-content:space-between; font-size:11px;">
            <span style="color:#94a3b8;">Nhập KiotViet:</span>
            <strong style="color:#38bdf8; font-family:monospace;">${escapeHtml(formatMillions(branch.avgMonthlyNetPurchase))}</strong>
          </div>
          <div style="display:flex; justify-content:space-between; font-size:11px;">
            <span style="color:#94a3b8;">Mua/DT:</span>
            <strong style="color:#34d399; font-family:monospace;">${escapeHtml(formatPercent(branch.avgPurchaseRatio))}</strong>
          </div>
        </div>
      `;

      marker.bindTooltip(tooltipHtml, {
        direction: 'top',
        offset: [0, -radius],
        className: 'yagami-map-tooltip',
      });

      marker.on('click', () => {
        onSelectRef.current(item);
      });

      marker.addTo(layer);
    }
  }, [items, colorMode, selectedBranchCode]);

  // Vẽ 2 Tổng kho phân phối KiotViet
  useEffect(() => {
    const layer = warehousesLayerRef.current;
    if (!layer) return;

    layer.clearLayers();
    if (!showWarehouses) return;

    for (const w of WAREHOUSE_GEO_LOCATIONS) {
      const icon = L.divIcon({
        className: 'yagami-warehouse-pin',
        html: `
          <div style="
            display:flex; align-items:center; justify-content:center;
            width:26px; height:26px; border-radius:7px;
            background:linear-gradient(135deg,#0284c7,#06b6d4);
            border:2px solid #ffffff;
            box-shadow:0 0 18px rgba(56,189,248,0.85);
            color:#ffffff; font-weight:800; font-size:11px;
          ">K</div>
        `,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });

      const pin = L.marker([w.lat, w.lng], { icon, zIndexOffset: 900 });
      pin.bindTooltip(
        `<div style="line-height:1.4;">
          <div style="font-size:10px; color:#38bdf8; font-weight:700; text-transform:uppercase;">Kho phân phối KiotViet</div>
          <div style="font-weight:700; color:#ffffff;">${escapeHtml(w.name)}</div>
          <div style="font-size:11px; color:#94a3b8;">${escapeHtml(w.province)} · ID ${w.branchId}</div>
        </div>`,
        {
          direction: 'top',
          offset: [0, -14],
          className: 'yagami-map-tooltip',
        }
      );
      pin.addTo(layer);
    }
  }, [showWarehouses]);

  // Bay mượt tới Tỉnh / Chi nhánh / Toàn miền Nam khi người dùng bấm chọn
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !viewportTarget) return;
    map.flyTo([viewportTarget.lat, viewportTarget.lng], viewportTarget.zoom, {
      duration: 0.75,
    });
  }, [viewportTarget]);

  return (
    <div
      ref={containerRef}
      className="h-[540px] w-full rounded-xl overflow-hidden border border-slate-800"
      aria-label="Bản đồ phân bổ chi nhánh Yagami & Chiba"
    />
  );
}
