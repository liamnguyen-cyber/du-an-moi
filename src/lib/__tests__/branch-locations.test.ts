import fs from 'node:fs';
import path from 'node:path';
import {
  buildRegionalStats,
  getAllMappedBranchCodes,
  getBranchGeoLocation,
} from '@/lib/geo/branch-locations';
import { loadRevenueCsvDirectory } from '@/lib/revenue/parser';
import { loadKiotVietCache } from '@/lib/kiotviet/client';
import { buildAnalyticsPayload } from '@/lib/analytics/reconcile';

describe('branch-locations geo coverage', () => {
  test('100% chi nhánh trong dữ liệu CSV đều có tọa độ hợp lệ tại Việt Nam', () => {
    const csvRows = loadRevenueCsvDirectory();
    const uniqueBranchCodes = Array.from(new Set(csvRows.map((r) => r.branchCode)));
    const missing: string[] = [];

    for (const code of uniqueBranchCodes) {
      const geo = getBranchGeoLocation(code);
      if (!geo) {
        missing.push(code);
        continue;
      }
      // Phạm vi tọa độ đất liền + Phú Quốc miền Nam & Nam Trung Bộ Việt Nam
      expect(geo.lat).toBeGreaterThanOrEqual(8.5);
      expect(geo.lat).toBeLessThanOrEqual(13.5);
      expect(geo.lng).toBeGreaterThanOrEqual(103.8);
      expect(geo.lng).toBeLessThanOrEqual(109.5);
      expect(geo.province.length).toBeGreaterThan(2);
    }

    expect(missing).toEqual([]);
    expect(getAllMappedBranchCodes().length).toBeGreaterThanOrEqual(212);
  });

  test('tổng hợp doanh thu và phân bổ theo Tỉnh/Thành và 3 Vùng kinh tế chính xác', () => {
    const csvRows = loadRevenueCsvDirectory();
    const kvCache = loadKiotVietCache();
    expect(kvCache).not.toBeNull();

    const payload = buildAnalyticsPayload(csvRows, kvCache!);
    const { provinces, regions } = buildRegionalStats(payload.branches);

    expect(regions).toHaveLength(3);
    expect(provinces.length).toBeGreaterThanOrEqual(20);

    const totalBranchesAcrossRegions = regions.reduce(
      (sum, r) => sum + r.totalBranches,
      0
    );
    expect(totalBranchesAcrossRegions).toBe(payload.branches.length);

    // Đảm bảo file GeoJSON ranh giới tỉnh có đủ 100% các tỉnh xuất hiện trong chuỗi
    const geojsonPath = path.resolve(
      process.cwd(),
      'public',
      'geo',
      'yagami-provinces.geojson'
    );
    const geojson = JSON.parse(fs.readFileSync(geojsonPath, 'utf8')) as {
      features: Array<{ properties: { province: string } }>;
    };
    const geoProvinces = new Set(
      geojson.features.map((f) => f.properties.province)
    );
    for (const p of provinces) {
      expect(geoProvinces.has(p.province)).toBe(true);
    }
  });
});
