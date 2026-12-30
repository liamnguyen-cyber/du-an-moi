import React from 'react';
import { InvestorDashboard } from '@/components/dashboard/InvestorDashboard';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { buildAnalyticsPayload } from '@/lib/analytics/reconcile';
import { loadKiotVietCache, syncKiotVietData } from '@/lib/kiotviet/client';
import { loadRevenueCsvDirectory } from '@/lib/revenue/parser';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const csvRows = loadRevenueCsvDirectory();
  let kvCache = loadKiotVietCache();

  if (!kvCache) {
    kvCache = await syncKiotVietData();
  }

  const initialData = buildAnalyticsPayload(csvRows, kvCache, {
    warehouse: 'all',
    brand: 'all',
  });

  return (
    <ErrorBoundary>
      <InvestorDashboard initialData={initialData} />
    </ErrorBoundary>
  );
}
