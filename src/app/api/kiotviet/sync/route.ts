import { NextResponse } from 'next/server';
import { syncKiotVietData } from '@/lib/kiotviet/client';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function POST() {
  try {
    const cache = await syncKiotVietData();
    return NextResponse.json(
      {
        ok: true,
        syncedAt: cache.syncedAt,
        branchesCount: cache.branches.length,
        customersCount: cache.customers.length,
        invoicesCount: cache.invoices.length,
        returnsCount: cache.returns.length,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('[POST /api/kiotviet/sync] Lỗi đồng bộ:', error);
    const message =
      error instanceof Error ? error.message : 'Không rõ nguyên nhân.';
    return NextResponse.json(
      { error: `Đồng bộ KiotViet thất bại: ${message}` },
      { status: 500 }
    );
  }
}
