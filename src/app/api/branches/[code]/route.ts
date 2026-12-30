import { NextRequest, NextResponse } from 'next/server';
import { loadKiotVietCache } from '@/lib/kiotviet/client';
import { loadRevenueCsvDirectory } from '@/lib/revenue/parser';
import { buildAnalyticsPayload } from '@/lib/analytics/reconcile';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const branchCode = decodeURIComponent(code).trim();
    if (!branchCode || branchCode.length > 32) {
      return NextResponse.json(
        { error: 'Mã chi nhánh không hợp lệ.' },
        { status: 400 }
      );
    }

    const { searchParams } = new URL(request.url);
    const warehouseParam = searchParams.get('warehouse') ?? 'all';
    const warehouse: 'all' | number =
      warehouseParam === 'all' ? 'all' : Number(warehouseParam);

    const csvRows = loadRevenueCsvDirectory();
    const kvCache = loadKiotVietCache();
    if (!kvCache) {
      return NextResponse.json(
        { error: 'Chưa có dữ liệu cache KiotViet.' },
        { status: 404 }
      );
    }

    const analytics = buildAnalyticsPayload(csvRows, kvCache, {
      warehouse:
        warehouse === 'all' || (Number.isInteger(warehouse) && warehouse > 0)
          ? warehouse
          : 'all',
    });

    const branch = analytics.branches.find(
      (b) => b.branchCode.toLowerCase() === branchCode.toLowerCase()
    );

    if (!branch) {
      return NextResponse.json(
        { error: `Không tìm thấy chi nhánh ${branchCode}.` },
        { status: 404 }
      );
    }

    const monthSet = new Set(analytics.months);
    const custCode = branch.kiotVietCustomerCode;

    const invoices = custCode
      ? kvCache.invoices
          .filter((inv) => {
            if (inv.customerCode !== custCode) return false;
            if (!monthSet.has(inv.month)) return false;
            if (warehouse !== 'all' && inv.branchId !== warehouse) return false;
            return true;
          })
          .sort((a, b) => b.purchaseDate.localeCompare(a.purchaseDate))
      : [];

    const returns = custCode
      ? kvCache.returns
          .filter((ret) => {
            if (ret.customerCode !== custCode) return false;
            if (!monthSet.has(ret.month)) return false;
            if (warehouse !== 'all' && ret.branchId !== warehouse) return false;
            return true;
          })
          .sort((a, b) => b.returnDate.localeCompare(a.returnDate))
      : [];

    return NextResponse.json(
      {
        branch,
        invoices,
        returns,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('[GET /api/branches/[code]] Lỗi:', error);
    return NextResponse.json(
      { error: 'Không thể tải chi tiết chi nhánh.' },
      { status: 500 }
    );
  }
}
