import {
  parseCsvLine,
  parseMonthLabelToYm,
  parseVietnameseNumber,
} from '@/lib/revenue/parser';
import { matchBranchesToKiotVietCustomers } from '@/lib/analytics/matcher';
import { buildAnalyticsPayload } from '@/lib/analytics/reconcile';
import type { CsvRevenueRow, KiotVietCacheData, KiotVietCustomer } from '@/lib/types';

describe('parser & matcher & reconcile', () => {
  test('parse CSV giữ nguyên chuỗi địa chỉ có dấu phẩy trong ngoặc kép', () => {
    const line =
      'CB-4,CHIBA BẠC LIÊU,Chiba,"Số 37/A, đường Trần Huỳnh, khóm 8",0945 743 595,T11/2026,726990600,1';
    const cols = parseCsvLine(line);
    expect(cols[0]).toBe('CB-4');
    expect(cols[3]).toBe('Số 37/A, đường Trần Huỳnh, khóm 8');
    expect(cols[5]).toBe('T11/2026');
    expect(cols[6]).toBe('726990600');
  });

  test('parse số tiếng Việt có dấu phẩy thập phân và định dạng tháng', () => {
    expect(parseVietnameseNumber('0,5')).toBe(0.5);
    expect(parseVietnameseNumber('2487336596')).toBe(2_487_336_596);
    expect(parseVietnameseNumber('')).toBeNull();
    expect(parseMonthLabelToYm('T6/2026')).toBe('2026-06');
    expect(parseMonthLabelToYm('T11/2026')).toBe('2026-11');
  });

  test('ghép cặp chuẩn xác alias đặc biệt và không ghép nhầm thương hiệu', () => {
    const customers: KiotVietCustomer[] = [
      {
        id: 1,
        code: 'KH000075',
        name: 'YAGAMI PHƯỚC LONG - BẠC LIÊU',
        contactNumber: '',
        groups: 'YAGAMI',
        address: '',
        locationName: '',
        totalInvoiced: 0,
        totalRevenue: 1_000_000_000,
      },
      {
        id: 2,
        code: 'KH000185',
        name: 'YAGAMI PHƯỚC LONG - BÌNH PHƯỚC',
        contactNumber: '',
        groups: 'YAGAMI',
        address: '',
        locationName: '',
        totalInvoiced: 0,
        totalRevenue: 800_000_000,
      },
      {
        id: 3,
        code: 'KH000198',
        name: 'CHIBA CAO LÃNH',
        contactNumber: '',
        groups: 'CHIBA',
        address: '',
        locationName: '',
        totalInvoiced: 0,
        totalRevenue: 500_000_000,
      },
      {
        id: 4,
        code: 'KH000001',
        name: 'YAGAMI CAO LÃNH',
        contactNumber: '',
        groups: 'YAGAMI',
        address: '',
        locationName: '',
        totalInvoiced: 0,
        totalRevenue: 2_000_000_000,
      },
    ];

    const matches = matchBranchesToKiotVietCustomers(
      [
        {
          branchCode: 'YGM-77',
          branchName: 'YAGAMI PHƯỚC LONG',
          brand: 'Yagami',
          phone: '2916270093',
          hasAnyRevenue: true,
        },
        {
          branchCode: 'YGM-179',
          branchName: 'Yagami Phước Long - Đồng Nai',
          brand: 'Yagami',
          phone: '0876527979',
          hasAnyRevenue: true,
        },
        {
          branchCode: 'YGM-1',
          branchName: 'Yagami Cao Lãnh',
          brand: 'Yagami',
          phone: '',
          hasAnyRevenue: true,
        },
        {
          branchCode: 'CB-1',
          branchName: 'Chiba Cao Lãnh',
          brand: 'Chiba',
          phone: '',
          hasAnyRevenue: true,
        },
      ],
      customers
    );

    expect(matches.get('YGM-77')?.customer?.code).toBe('KH000075');
    expect(matches.get('YGM-179')?.customer?.code).toBe('KH000185');
    expect(matches.get('YGM-1')?.customer?.code).toBe('KH000001');
    expect(matches.get('CB-1')?.customer?.code).toBe('KH000198');
  });

  test('đối chiếu tách vật dụng, khấu trừ trả hàng và gắn cờ doanh số lặp', () => {
    const csvRows: CsvRevenueRow[] = [
      {
        branchCode: 'YGM-1',
        branchName: 'Yagami Cao Lãnh',
        brand: 'Yagami',
        region: '',
        phone: '',
        monthLabel: 'T10/2026',
        month: '2026-10',
        revenue: 1_000_000_000,
        feePercent: 1,
        fixedAnnualFee: null,
        managementFee: 10_000_000,
        carriedDebt: null,
        totalReceivable: 10_000_000,
        invoiceStatus: 'Đã thu',
        collectedAmount: 10_000_000,
        collectedDate: '01/11/2026',
      },
      {
        branchCode: 'YGM-1',
        branchName: 'Yagami Cao Lãnh',
        brand: 'Yagami',
        region: '',
        phone: '',
        monthLabel: 'T11/2026',
        month: '2026-11',
        revenue: 1_000_000_000, // Trùng hệt T10 -> phải bật cờ cảnh báo
        feePercent: 1,
        fixedAnnualFee: null,
        managementFee: 10_000_000,
        carriedDebt: null,
        totalReceivable: 10_000_000,
        invoiceStatus: 'Đã thu',
        collectedAmount: 10_000_000,
        collectedDate: '01/12/2026',
      },
    ];

    const kvData: KiotVietCacheData = {
      syncedAt: '2026-12-30T07:00:00.000Z',
      retailer: 'tongkhoyagami',
      defaultBranchId: 385885,
      branches: [{ id: 385885, name: 'Tổng kho YAGAMI' }],
      customers: [
        {
          id: 1,
          code: 'KH000001',
          name: 'YAGAMI CAO LÃNH',
          contactNumber: '',
          groups: 'YAGAMI',
          address: '',
          locationName: '',
          totalInvoiced: 0,
          totalRevenue: 600_000_000,
        },
      ],
      invoices: [
        {
          id: 101,
          code: 'HD001',
          purchaseDate: '2026-10-15T10:00:00',
          month: '2026-10',
          branchId: 385885,
          branchName: 'Tổng kho YAGAMI',
          customerId: 1,
          customerCode: 'KH000001',
          customerName: 'YAGAMI CAO LÃNH',
          total: 320_000_000,
          discount: 0,
          totalPayment: 0,
          categories: { 'HÀNG ĐÔNG LẠNH': 300_000_000, 'VẬT DỤNG': 20_000_000 },
          detailsSum: 320_000_000,
        },
        {
          id: 102,
          code: 'HD002',
          purchaseDate: '2026-11-15T10:00:00',
          month: '2026-11',
          branchId: 385885,
          branchName: 'Tổng kho YAGAMI',
          customerId: 1,
          customerCode: 'KH000001',
          customerName: 'YAGAMI CAO LÃNH',
          total: 300_000_000,
          discount: 0,
          totalPayment: 0,
          categories: { 'HÀNG ĐÔNG LẠNH': 300_000_000 },
          detailsSum: 300_000_000,
        },
      ],
      returns: [
        {
          id: 201,
          code: 'TH001',
          returnDate: '2026-10-20T10:00:00',
          month: '2026-10',
          branchId: 385885,
          branchName: 'Tổng kho YAGAMI',
          customerId: 1,
          customerCode: 'KH000001',
          customerName: 'YAGAMI CAO LÃNH',
          returnTotal: 20_000_000,
        },
      ],
    };

    const payload = buildAnalyticsPayload(csvRows, kvData);
    expect(payload.overview.branchesWithPairedData).toBe(1);
    // T10 net = 320 - 20 = 300tr; T11 net = 300tr -> tổng mua = 600tr / tổng DT 2000tr = 30%
    expect(payload.overview.weightedPurchaseRatio).toBeCloseTo(30, 2);
    const branch = payload.branches[0]!;
    expect(branch.monthly[1]!.isDuplicateRevenueFlag).toBe(true);
    expect(branch.warnings.length).toBeGreaterThan(0);
    // Riêng NVL (trừ 20tr vật dụng) = 580tr / 2000tr = 29%
    expect(branch.avgIngredientRatio).toBeCloseTo(29, 2);
  });
});
