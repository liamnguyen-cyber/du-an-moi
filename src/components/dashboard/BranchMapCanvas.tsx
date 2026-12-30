'use client';

import React, { useEffect, useRef, useState } from 'react';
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

interface ProvinceGeoFeature {
  type: 'Feature';
  properties: {
    province: string;
    sourceName?: string;
  };
  geometry: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: number[][][] | number[][][][];
  };
}

interface ProvinceFeatureCollection {
  type: 'FeatureCollection';
  features: ProvinceGeoFeature[];
}

interface BranchMapCanvasProps {
  items: MappedBranchItem[];
  tileStyle: MapTileStyle;
  colorMode: MapColorMode;
  showWarehouses: boolean;
  selectedProvince: string; // 'ALL' hoặc tên tỉnh cụ thể
  selectedBranchCode: string | null;
  viewportTarget: MapViewportTarget | null;
  onSelectBranch: (item: MappedBranchItem) => void;
  onSelectProvince: (province: string) => void;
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

const WORLD_OUTER_RING: L.LatLngExpression[] = [
  [-85, -180],
  [-85, 180],
  [85, 180],
  [85, -180],
];

function getRevenueColor(branch: BranchReconciliation): string {
  switch (branch.tier) {
    case 'S':
      return '#f59e0b';
    case 'A':
      return '#10b981';
    case 'B':
      return '#38bdf8';
    case 'C':
      return '#a855f7';
    default:
      return '#64748b';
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

function getMarkerRadius(
  branch: BranchReconciliation,
  isSelected: boolean,
  isIsolatedProvince: boolean
): number {
  const rev = branch.avgMonthlyRevenue;
  let base = isIsolatedProvince ? 6.5 : 5;
  if (rev !== null && rev > 0) {
    if (rev >= 1_800_000_000) base = 17;
    else if (rev >= 1_200_000_000) base = 14.5;
    else if (rev >= 800_000_000) base = 12;
    else if (rev >= 500_000_000) base = 9.5;
    else base = 7.5;
  }
  return isSelected ? base + 3.5 : base;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Trích xuất các vòng ranh giới ngoài (outer rings) của 1 Feature Polygon/MultiPolygon
 * ở định dạng [lat, lng] để tạo lỗ khoét (holes) trong Inverse Mask Polygon của Leaflet.
 */
function extractProvinceOuterRings(
  feature: ProvinceGeoFeature
): L.LatLngExpression[][] {
  const rings: L.LatLngExpression[][] = [];
  if (feature.geometry.type === 'Polygon') {
    const coords = feature.geometry.coordinates as number[][][];
    const outer = coords[0];
    if (outer && outer.length >= 3) {
      rings.push(outer.map((pt) => [pt[1] ?? 0, pt[0] ?? 0]));
    }
  } else if (feature.geometry.type === 'MultiPolygon') {
    const polys = feature.geometry.coordinates as number[][][][];
    for (const poly of polys) {
      const outer = poly[0];
      if (outer && outer.length >= 3) {
        rings.push(outer.map((pt) => [pt[1] ?? 0, pt[0] ?? 0]));
      }
    }
  }
  return rings;
}

export function BranchMapCanvas({
  items,
  tileStyle,
  colorMode,
  showWarehouses,
  selectedProvince,
  selectedBranchCode,
  viewportTarget,
  onSelectBranch,
  onSelectProvince,
}: BranchMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const labelLayerRef = useRef<L.TileLayer | null>(null);
  const boundaryLayerRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const warehousesLayerRef = useRef<L.LayerGroup | null>(null);

  const onSelectRef = useRef(onSelectBranch);
  const onSelectProvinceRef = useRef(onSelectProvince);
  onSelectRef.current = onSelectBranch;
  onSelectProvinceRef.current = onSelectProvince;

  const [geoCollection, setGeoCollection] =
    useState<ProvinceFeatureCollection | null>(null);

  // Tải GeoJSON ranh giới 23 tỉnh 1 lần duy nhất
  useEffect(() => {
    let cancelled = false;
    fetch('/geo/yagami-provinces.geojson')
      .then((res) => (res.ok ? res.json() : null))
      .then((json: ProvinceFeatureCollection | null) => {
        if (!cancelled && json?.features) {
          setGeoCollection(json);
        }
      })
      .catch((err) => {
        console.error('Không thể tải GeoJSON ranh giới tỉnh:', err);
      });
    return () => {
      cancelled = true;
    };
  }, []);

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
    boundaryLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    warehousesLayerRef.current = L.layerGroup().addTo(map);

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      labelLayerRef.current = null;
      boundaryLayerRef.current = null;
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

  // Vẽ lớp ranh giới tỉnh & hiệu ứng cô lập (Inverse Mask + FitBounds) khi chọn riêng 1 tỉnh
  useEffect(() => {
    const map = mapRef.current;
    const layer = boundaryLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    if (!geoCollection) return;

    if (selectedProvince === 'ALL') {
      // Toàn bản đồ: vẽ ranh giới mảnh cho 23 tỉnh và cho phép click thẳng vào 1 tỉnh để cô lập
      const allLayer = L.geoJSON(
        geoCollection as unknown as GeoJSON.GeoJsonObject,
        {
          style: () => ({
            color: '#475569',
            weight: 1,
            opacity: 0.55,
            fillColor: '#1e293b',
            fillOpacity: 0.06,
          }),
          onEachFeature: (feature, featureLayer) => {
            const provName = (feature.properties as { province?: string })?.province;
            if (!provName) return;

            featureLayer.on('mouseover', () => {
              (featureLayer as L.Path).setStyle({
                color: '#f59e0b',
                weight: 1.8,
                fillColor: '#f59e0b',
                fillOpacity: 0.14,
              });
            });
            featureLayer.on('mouseout', () => {
              (featureLayer as L.Path).setStyle({
                color: '#475569',
                weight: 1,
                fillColor: '#1e293b',
                fillOpacity: 0.06,
              });
            });
            featureLayer.on('click', () => {
              onSelectProvinceRef.current(provName);
            });
          },
        }
      );
      allLayer.addTo(layer);
      return;
    }

    // Chế độ CÔ LẬP RIÊNG 1 TỈNH
    const targetFeature = geoCollection.features.find(
      (f) => f.properties.province === selectedProvince
    );
    if (!targetFeature) return;

    // 1. Tạo lớp phủ che mờ toàn bộ khu vực NGOÀI tỉnh đang chọn (Inverse Mask)
    const holes = extractProvinceOuterRings(targetFeature);
    if (holes.length > 0) {
      const maskPolygon = L.polygon([WORLD_OUTER_RING, ...holes], {
        stroke: false,
        fillColor: tileStyle === 'street' ? '#0f172a' : '#050811',
        fillOpacity: tileStyle === 'street' ? 0.72 : 0.86,
        interactive: false,
      });
      maskPolygon.addTo(layer);
    }

    // 2. Vẽ đường viền phát sáng đúng ranh giới tỉnh đang chọn
    const highlightLayer = L.geoJSON(
      targetFeature as unknown as GeoJSON.GeoJsonObject,
      {
        style: {
          color: '#fbbf24',
          weight: 2.8,
          opacity: 0.98,
          fillColor: '#f59e0b',
          fillOpacity: 0.07,
          interactive: false,
        },
      }
    );
    highlightLayer.addTo(layer);

    // 3. Tự động FitBounds ôm khít ranh giới tỉnh + toàn bộ chi nhánh trong tỉnh
    const combinedBounds = highlightLayer.getBounds();
    for (const item of items) {
      combinedBounds.extend([item.geo.lat, item.geo.lng]);
    }
    if (combinedBounds.isValid() && !viewportTarget) {
      map.fitBounds(combinedBounds, {
        padding: [36, 36],
        maxZoom: 11,
        animate: true,
        duration: 0.75,
      });
    }
  }, [geoCollection, selectedProvince, tileStyle, items, viewportTarget]);

  // Vẽ lại các điểm chi nhánh
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;

    layer.clearLayers();
    const isIsolated = selectedProvince !== 'ALL';

    const sortedItems = [...items].sort(
      (a, b) =>
        (a.branch.avgMonthlyRevenue ?? -1) - (b.branch.avgMonthlyRevenue ?? -1)
    );

    for (const item of sortedItems) {
      const { branch, geo } = item;
      const isSelected = branch.branchCode === selectedBranchCode;
      const fillColor =
        colorMode === 'revenue' ? getRevenueColor(branch) : getCogsColor(branch);
      const radius = getMarkerRadius(branch, isSelected, isIsolated);
      const hasRev =
        branch.avgMonthlyRevenue !== null && branch.avgMonthlyRevenue > 0;

      const marker = L.circleMarker([geo.lat, geo.lng], {
        radius,
        fillColor,
        color: isSelected ? '#ffffff' : hasRev ? '#0f172a' : '#94a3b8',
        weight: isSelected ? 3 : hasRev ? 1.8 : 1,
        opacity: 1,
        fillOpacity: isSelected ? 0.98 : hasRev ? 0.88 : 0.55,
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
  }, [items, colorMode, selectedBranchCode, selectedProvince]);

  // Vẽ 2 Tổng kho phân phối KiotViet (khi cô lập 1 tỉnh thì chỉ hiện kho nằm trong tỉnh đó)
  useEffect(() => {
    const layer = warehousesLayerRef.current;
    if (!layer) return;

    layer.clearLayers();
    if (!showWarehouses) return;

    const visibleWarehouses =
      selectedProvince === 'ALL'
        ? WAREHOUSE_GEO_LOCATIONS
        : WAREHOUSE_GEO_LOCATIONS.filter((w) => w.province === selectedProvince);

    for (const w of visibleWarehouses) {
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
  }, [showWarehouses, selectedProvince]);

  // Bay mượt tới tọa độ được yêu cầu thủ công (chọn vùng, tìm chi nhánh hoặc reset toàn miền Nam)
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
