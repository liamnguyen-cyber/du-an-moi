import fs from 'node:fs';
import path from 'node:path';
import type { CsvRevenueRow } from '@/lib/types';

/**
 * Parse một dòng CSV chuẩn có hỗ trợ dấu ngoặc kép (ví dụ địa chỉ có dấu phẩy).
 */
export function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

/**
 * Parse chuỗi số tiếng Việt (hỗ trợ cả "0,5" và số nguyên lớn).
 */
export function parseVietnameseNumber(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/\s+/g, '');
  if (!cleaned) return null;

  // Trường hợp dấu phẩy thập phân ngắn như "0,5" hoặc "1,5"
  if (/^-?\d+,\d{1,2}$/.test(cleaned)) {
    const num = Number(cleaned.replace(',', '.'));
    return Number.isFinite(num) ? num : null;
  }

  const normalized = cleaned.replace(/,/g, '');
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

/**
 * Chuyển "T6/2026" -> "2026-06"
 */
export function parseMonthLabelToYm(monthLabel: string): string {
  const match = monthLabel.trim().match(/^T(\d{1,2})\/(\d{4})$/i);
  if (!match) return monthLabel.trim();
  const monthPart = (match[1] ?? '').padStart(2, '0');
  const yearPart = match[2] ?? '';
  return `${yearPart}-${monthPart}`;
}

/**
 * Đọc toàn bộ các file CSV doanh thu trong thư mục data/revenue.
 */
export function loadRevenueCsvDirectory(
  dirPath = path.resolve(process.cwd(), 'data', 'revenue')
): CsvRevenueRow[] {
  if (!fs.existsSync(dirPath)) {
    return [];
  }

  const files = fs
    .readdirSync(dirPath)
    .filter((file) => file.toLowerCase().endsWith('.csv'))
    .sort();

  const rows: CsvRevenueRow[] = [];

  for (const file of files) {
    const fullPath = path.join(dirPath, file);
    const rawContent = fs.readFileSync(fullPath, 'utf8').replace(/^\uFEFF/, '');
    const lines = rawContent.split(/\r?\n/).filter((l) => l.trim().length > 0);

    // Bỏ qua dòng header
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      if (!line) continue;
      const cols = parseCsvLine(line);
      if (cols.length < 7) continue;

      const branchCode = (cols[0] ?? '').trim();
      const branchName = (cols[1] ?? '').trim();
      if (!branchCode || !branchName) continue;

      const monthLabel = (cols[5] ?? '').trim();
      const month = parseMonthLabelToYm(monthLabel);

      rows.push({
        branchCode,
        branchName,
        brand: (cols[2] ?? 'Yagami').trim(),
        region: (cols[3] ?? '').trim(),
        phone: (cols[4] ?? '').trim(),
        monthLabel,
        month,
        revenue: parseVietnameseNumber(cols[6]),
        feePercent: parseVietnameseNumber(cols[7]) ?? 0,
        fixedAnnualFee: parseVietnameseNumber(cols[8]),
        managementFee: parseVietnameseNumber(cols[9]),
        carriedDebt: parseVietnameseNumber(cols[10]),
        totalReceivable: parseVietnameseNumber(cols[11]),
        invoiceStatus: (cols[12] ?? '').trim(),
        collectedAmount: parseVietnameseNumber(cols[13]),
        collectedDate: (cols[14] ?? '').trim(),
      });
    }
  }

  return rows;
}
