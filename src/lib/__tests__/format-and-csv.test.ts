import {
  formatCompactVnd,
  formatInteger,
  formatMillions,
  formatMonthLabel,
  formatPercent,
  formatVnd,
} from '@/lib/format';
import { loadRevenueCsvDirectory } from '@/lib/revenue/parser';
import { matchBranchesToKiotVietCustomers } from '@/lib/analytics/matcher';
import type { KiotVietCustomer } from '@/lib/types';

describe('format utilities & real CSV directory', () => {
  test('định dạng tiền tệ, triệu đồng, tỷ đồng, phần trăm và tháng tiếng Việt', () => {
    expect(formatVnd(1_500_000)).toContain('1.500.000');
    expect(formatVnd(null)).toBe('—');
    expect(formatCompactVnd(1_250_000_000)).toBe('1,25 tỷ');
    expect(formatCompactVnd(450_500_000)).toBe('450,5 tr');
    expect(formatCompactVnd(85_000)).toBe('85k');
    expect(formatCompactVnd(500)).toBe('500 đ');
    expect(formatCompactVnd(-200_000_000)).toBe('-200,0 tr');
    expect(formatCompactVnd(undefined)).toBe('—');
    expect(formatMillions(595_800_000)).toContain('595,8');
    expect(formatMillions(null)).toBe('—');
    expect(formatPercent(29.17)).toBe('29,2%');
    expect(formatPercent(null)).toBe('—');
    expect(formatInteger(137)).toBe('137');
    expect(formatInteger(null)).toBe('—');
    expect(formatMonthLabel('2026-06')).toBe('T6/2026');
    expect(formatMonthLabel('invalid')).toBe('invalid');
  });

  test('đọc đầy đủ 6 file CSV thực tế trong thư mục data/revenue', () => {
    const rows = loadRevenueCsvDirectory();
    expect(rows.length).toBeGreaterThan(1200);
    const months = new Set(rows.map((r) => r.month));
    expect(months.has('2026-06')).toBe(true);
    expect(months.has('2026-11')).toBe(true);
    // Kiểm tra dòng có dấu phẩy thập phân "0,5" (YGM-189)
    const tanAn = rows.find((r) => r.branchCode === 'YGM-189');
    expect(tanAn?.feePercent).toBe(0.5);
  });

  test('hỗ trợ khớp tên bỏ hậu tố tỉnh và fuzzy token matching', () => {
    const customers: KiotVietCustomer[] = [
      {
        id: 1,
        code: 'KH1',
        name: 'YAGAMI BÀ RỊA - VŨNG TÀU',
        contactNumber: '',
        groups: 'YAGAMI',
        address: '',
        locationName: '',
        totalInvoiced: 0,
        totalRevenue: 100,
      },
      {
        id: 2,
        code: 'KH2',
        name: 'YAGAMI BÌNH TÂN - VL',
        contactNumber: '',
        groups: 'YAGAMI',
        address: '',
        locationName: '',
        totalInvoiced: 0,
        totalRevenue: 100,
      },
    ];

    const res = matchBranchesToKiotVietCustomers(
      [
        {
          branchCode: 'YGM-66',
          branchName: 'YAGAMI TP. BÀ RỊA',
          brand: 'Yagami',
          phone: '',
          hasAnyRevenue: true,
        },
        {
          branchCode: 'YGM-126',
          branchName: 'Yagami Bình Tân',
          brand: 'Yagami',
          phone: '',
          hasAnyRevenue: true,
        },
        {
          branchCode: 'YGM-999',
          branchName: 'Yagami Không Tồn Tại',
          brand: 'Yagami',
          phone: '',
          hasAnyRevenue: false,
        },
      ],
      customers
    );

    expect(res.get('YGM-66')?.customer?.code).toBe('KH1');
    expect(res.get('YGM-66')?.method).toBe('normalized_name');
    expect(res.get('YGM-126')?.customer?.code).toBe('KH2');
    expect(res.get('YGM-126')?.method).toBe('token_fuzzy');
    expect(res.get('YGM-999')?.method).toBe('unmatched');
  });
});
