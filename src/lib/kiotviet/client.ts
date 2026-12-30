import fs from 'node:fs';
import path from 'node:path';
import { getKiotVietConfig } from '@/lib/kiotviet/config';
import type {
  KiotVietBranch,
  KiotVietCacheData,
  KiotVietCustomer,
  KiotVietInvoiceCompact,
  KiotVietReturnCompact,
} from '@/lib/types';

interface RawKiotVietTokenResponse {
  access_token: string;
  expires_in: number;
  token_type: string;
}

interface RawKiotVietPagedResponse<T> {
  total: number;
  pageSize: number;
  data: T[];
}

interface RawInvoiceDetail {
  categoryName?: string;
  subTotal?: number;
}

interface RawInvoice {
  id: number;
  code: string;
  purchaseDate: string;
  branchId: number;
  branchName: string;
  customerId?: number;
  customerCode?: string;
  customerName?: string;
  total?: number;
  discount?: number;
  totalPayment?: number;
  status?: number;
  invoiceDetails?: RawInvoiceDetail[];
}

interface RawReturn {
  id: number;
  code: string;
  returnDate: string;
  branchId: number;
  branchName: string;
  customerId?: number;
  customerCode?: string;
  customerName?: string;
  returnTotal?: number;
  status?: number;
}

interface RawCustomer {
  id: number;
  code: string;
  name: string;
  contactNumber?: string;
  groups?: string;
  address?: string;
  locationName?: string;
  totalInvoiced?: number;
  totalRevenue?: number;
}

interface RawBranch {
  id: number;
  branchName: string;
}

const BUNDLED_CACHE_PATH = path.resolve(process.cwd(), 'data', 'kiotviet-cache.json');
const RUNTIME_TMP_CACHE_PATH = path.join(
  process.env.VERCEL ? '/tmp' : path.resolve(process.cwd(), 'data'),
  'kiotviet-cache.json'
);

let cachedToken: { token: string; expiresAt: number } | null = null;
let memoryCacheData: KiotVietCacheData | null = null;

/**
 * Lấy OAuth2 Access Token từ KiotViet (có cache trong memory cho đến gần hết hạn).
 */
export async function getKiotVietAccessToken(): Promise<string> {
  const now = Date.now();
  if (cachedToken && cachedToken.expiresAt > now + 60_000) {
    return cachedToken.token;
  }

  const config = getKiotVietConfig();
  const body = new URLSearchParams({
    scopes: 'PublicApi.Access',
    grant_type: 'client_credentials',
    client_id: config.clientId,
    client_secret: config.clientSecret,
  });

  const response = await fetch('https://id.kiotviet.vn/connect/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
    cache: 'no-store',
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `Không thể xác thực KiotViet API (${response.status}): ${errorText.slice(0, 300)}`
    );
  }

  const data = (await response.json()) as RawKiotVietTokenResponse;
  cachedToken = {
    token: data.access_token,
    expiresAt: now + (data.expires_in || 3600) * 1000,
  };
  return data.access_token;
}

async function kiotVietFetch<T>(endpoint: string): Promise<T> {
  const config = getKiotVietConfig();
  const token = await getKiotVietAccessToken();

  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(`https://public.kiotapi.com${endpoint}`, {
      headers: {
        Retailer: config.retailer,
        Authorization: `Bearer ${token}`,
      },
      cache: 'no-store',
    });

    if (res.status === 429 || res.status >= 500) {
      await new Promise((resolve) => setTimeout(resolve, 900 * (attempt + 1)));
      continue;
    }

    if (!res.ok) {
      const text = await res.text();
      throw new Error(
        `Lỗi gọi KiotViet ${endpoint} (${res.status}): ${text.slice(0, 300)}`
      );
    }

    return (await res.json()) as T;
  }

  throw new Error(`Hết số lần thử lại khi gọi KiotViet API: ${endpoint}`);
}

async function fetchAllPages<T>(
  baseEndpoint: string,
  concurrency = 4
): Promise<T[]> {
  const sep = baseEndpoint.includes('?') ? '&' : '?';
  const first = await kiotVietFetch<RawKiotVietPagedResponse<T>>(
    `${baseEndpoint}${sep}pageSize=100&currentItem=0`
  );
  const total = first.total || 0;
  const items: T[] = [...(first.data || [])];

  const offsets: number[] = [];
  for (let offset = 100; offset < total; offset += 100) {
    offsets.push(offset);
  }

  for (let i = 0; i < offsets.length; i += concurrency) {
    const batch = offsets.slice(i, i + concurrency);
    const results = await Promise.all(
      batch.map((offset) =>
        kiotVietFetch<RawKiotVietPagedResponse<T>>(
          `${baseEndpoint}${sep}pageSize=100&currentItem=${offset}`
        )
      )
    );
    for (const page of results) {
      items.push(...(page.data || []));
    }
  }

  return items;
}

function getMonthDateRange(ym: string): { from: string; to: string } {
  const [yearStr, monthStr] = ym.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const lastDay = new Date(year, month, 0).getDate();
  return {
    from: `${year}-${String(month).padStart(2, '0')}-01`,
    to: `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}T23:59:59`,
  };
}

/**
 * Đọc dữ liệu KiotViet đã đồng bộ từ memory / runtime cache (/tmp trên Vercel) / file đóng gói sẵn.
 */
export function loadKiotVietCache(): KiotVietCacheData | null {
  if (memoryCacheData) {
    return memoryCacheData;
  }

  const candidatePaths = Array.from(
    new Set([RUNTIME_TMP_CACHE_PATH, BUNDLED_CACHE_PATH])
  );

  for (const filePath of candidatePaths) {
    if (!fs.existsSync(filePath)) continue;
    try {
      const raw = fs.readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(raw) as KiotVietCacheData;
      memoryCacheData = parsed;
      return parsed;
    } catch (error) {
      console.error(`Lỗi đọc file cache KiotViet (${filePath}):`, error);
    }
  }

  return null;
}

/**
 * Đồng bộ toàn bộ hóa đơn, trả hàng, khách hàng và kho hàng từ KiotViet API
 * cho các tháng chỉ định (mặc định T6-T12/2026) và lưu xuống cache cục bộ.
 */
export async function syncKiotVietData(
  months: string[] = [
    '2026-06',
    '2026-07',
    '2026-08',
    '2026-09',
    '2026-10',
    '2026-11',
    '2026-12',
  ]
): Promise<KiotVietCacheData> {
  const config = getKiotVietConfig();
  const sortedMonths = [...months].sort();
  const firstRange = getMonthDateRange(sortedMonths[0] ?? '2026-06');
  const lastRange = getMonthDateRange(
    sortedMonths[sortedMonths.length - 1] ?? '2026-12'
  );

  const [branchesRes, rawCustomers, rawReturns] = await Promise.all([
    kiotVietFetch<RawKiotVietPagedResponse<RawBranch>>('/branches?pageSize=100'),
    fetchAllPages<RawCustomer>('/customers?includeCustomerGroup=true', 3),
    fetchAllPages<RawReturn>(
      `/returns?fromReturnDate=${firstRange.from}&toReturnDate=${lastRange.to}`,
      3
    ),
  ]);

  const rawInvoices: RawInvoice[] = [];
  for (const ym of sortedMonths) {
    const { from, to } = getMonthDateRange(ym);
    const monthInvoices = await fetchAllPages<RawInvoice>(
      `/invoices?fromPurchaseDate=${from}&toPurchaseDate=${to}`,
      4
    );
    rawInvoices.push(...monthInvoices);
  }

  const branches: KiotVietBranch[] = (branchesRes.data || []).map((b) => ({
    id: b.id,
    name: b.branchName,
  }));

  const customers: KiotVietCustomer[] = rawCustomers.map((c) => ({
    id: c.id,
    code: c.code,
    name: c.name,
    contactNumber: c.contactNumber ?? '',
    groups: c.groups ?? '',
    address: c.address ?? '',
    locationName: c.locationName ?? '',
    totalInvoiced: Number(c.totalInvoiced ?? 0),
    totalRevenue: Number(c.totalRevenue ?? 0),
  }));

  // Chỉ giữ các hóa đơn có status === 1 (Hoàn thành), loại bỏ status === 2 (Đã hủy)
  const invoices: KiotVietInvoiceCompact[] = rawInvoices
    .filter((inv) => inv.status === 1)
    .map((inv) => {
      const categories: Record<string, number> = {};
      let detailsSum = 0;
      for (const detail of inv.invoiceDetails ?? []) {
        const cat = (detail.categoryName ?? 'Khác').trim() || 'Khác';
        const subTotal = Number(detail.subTotal ?? 0);
        categories[cat] = (categories[cat] ?? 0) + subTotal;
        detailsSum += subTotal;
      }

      return {
        id: inv.id,
        code: inv.code,
        purchaseDate: inv.purchaseDate,
        month: (inv.purchaseDate ?? '').slice(0, 7),
        branchId: inv.branchId,
        branchName: inv.branchName,
        customerId: inv.customerId ?? null,
        customerCode: inv.customerCode ?? '',
        customerName: inv.customerName ?? '',
        total: Number(inv.total ?? 0),
        discount: Number(inv.discount ?? 0),
        totalPayment: Number(inv.totalPayment ?? 0),
        categories,
        detailsSum,
      };
    });

  const returns: KiotVietReturnCompact[] = rawReturns
    .filter((ret) => ret.status === 1)
    .map((ret) => ({
      id: ret.id,
      code: ret.code,
      returnDate: ret.returnDate,
      month: (ret.returnDate ?? '').slice(0, 7),
      branchId: ret.branchId,
      branchName: ret.branchName,
      customerId: ret.customerId ?? null,
      customerCode: ret.customerCode ?? '',
      customerName: ret.customerName ?? '',
      returnTotal: Number(ret.returnTotal ?? 0),
    }));

  const cacheData: KiotVietCacheData = {
    syncedAt: new Date().toISOString(),
    retailer: config.retailer,
    defaultBranchId: config.branchId,
    branches,
    customers,
    invoices,
    returns,
  };

  memoryCacheData = cacheData;

  try {
    fs.mkdirSync(path.dirname(RUNTIME_TMP_CACHE_PATH), { recursive: true });
    fs.writeFileSync(RUNTIME_TMP_CACHE_PATH, JSON.stringify(cacheData), 'utf8');
  } catch (writeError) {
    console.warn(
      'Không thể ghi file cache xuống đĩa (môi trường read-only), giữ cache trong memory:',
      writeError
    );
  }

  return cacheData;
}
