export interface KiotVietConfig {
  retailer: string;
  clientId: string;
  clientSecret: string;
  branchId: number;
  branchName: string;
  autoSyncOnCheck: boolean;
}

const parseBranchId = (rawValue: string | undefined, fallback: number): number => {
  if (!rawValue) return fallback;
  const parsed = Number(rawValue);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};

const parseBoolean = (rawValue: string | undefined, fallback: boolean): boolean => {
  if (!rawValue) return fallback;
  return rawValue.trim().toLowerCase() === 'true';
};

export const DEFAULT_KIOTVIET_CONFIG: KiotVietConfig = {
  retailer: process.env.KIOTVIET_RETAILER ?? 'tongkhoyagami',
  clientId: process.env.KIOTVIET_CLIENT_ID ?? '',
  clientSecret: process.env.KIOTVIET_CLIENT_SECRET ?? '',
  branchId: parseBranchId(process.env.KIOTVIET_BRANCH_ID, 385885),
  branchName: process.env.KIOTVIET_BRANCH_NAME ?? 'Tổng kho YAGAMI',
  autoSyncOnCheck: parseBoolean(process.env.KIOTVIET_AUTO_SYNC_ON_CHECK, true),
};

/**
 * Lấy và kiểm tra cấu hình KiotViet bắt buộc trước khi gọi API.
 */
export function getKiotVietConfig(
  overrides?: Partial<KiotVietConfig>
): KiotVietConfig {
  const config: KiotVietConfig = {
    ...DEFAULT_KIOTVIET_CONFIG,
    ...overrides,
  };

  if (!config.retailer || !config.clientId || !config.clientSecret) {
    throw new Error(
      'Thiếu cấu hình KiotViet API (KIOTVIET_RETAILER, KIOTVIET_CLIENT_ID, KIOTVIET_CLIENT_SECRET). Hãy kiểm tra file .env.local.'
    );
  }

  return config;
}
