import { NextRequest, NextResponse } from 'next/server';
import { loadKiotVietCache, syncKiotVietData } from '@/lib/kiotviet/client';
import { loadRevenueCsvDirectory } from '@/lib/revenue/parser';
import { buildAnalyticsPayload } from '@/lib/analytics/reconcile';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const warehouseParam = searchParams.get('warehouse') ?? 'all';
    const brandParam = searchParams.get('brand') ?? 'all';

    let warehouse: 'all' | number = 'all';
    if (warehouseParam !== 'all') {
      const parsedId = Number(warehouseParam);
      if (!Number.isInteger(parsedId) || parsedId <= 0) {
        return NextResponse.json(
          { error: 'Tham số warehouse không hợp lệ.' },
          { status: 400 }
        );
      }
      warehouse = parsedId;
    }

    const brand: 'all' | 'Yagami' | 'Chiba' =
      brandParam === 'Yagami' || brandParam === 'Chiba' ? brandParam : 'all';

    const csvRows = loadRevenueCsvDirectory();
    if (csvRows.length === 0) {
      return NextResponse.json(
        {
          error:
            'Không tìm thấy dữ liệu doanh thu CSV trong thư mục data/revenue.',
        },
        { status: 404 }
      );
    }

    let kvCache = loadKiotVietCache();
    if (!kvCache) {
      kvCache = await syncKiotVietData();
    }

    const payload = buildAnalyticsPayload(csvRows, kvCache, {
      warehouse,
      brand,
    });

    return NextResponse.json(payload, { status: 200 });
  } catch (error) {
    console.error('[GET /api/analytics] Lỗi xử lý:', error);
    const message =
      error instanceof Error ? error.message : 'Lỗi máy chủ không xác định.';
    return NextResponse.json(
      { error: `Không thể tải dữ liệu phân tích: ${message}` },
      { status: 500 }
    );
  }
}
