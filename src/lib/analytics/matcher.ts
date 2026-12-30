import type { KiotVietCustomer, MatchMethod } from '@/lib/types';

export interface CsvBranchCandidate {
  branchCode: string;
  branchName: string;
  brand: string;
  phone: string;
  hasAnyRevenue: boolean;
}

export interface BranchMatchResult {
  customer: KiotVietCustomer | null;
  method: MatchMethod;
}

/**
 * Bảng ánh xạ thủ công (ưu tiên cao nhất) cho các chi nhánh có tên khác biệt
 * giữa bảng quản lý doanh thu CSV và danh mục khách hàng trên KiotViet.
 * (Được kiểm chứng đối chiếu trực tiếp với dữ liệu KiotViet thực tế).
 */
export const EXPLICIT_BRANCH_TO_KIOTVIET_CODE: Record<string, string> = {
  // Đã đối chiếu thủ công 1-1 theo mã vùng SĐT và lịch sử phát sinh hóa đơn T6-T12/2026
  'YGM-18': 'KH000020', // YAGAMI HOÀ PHÚ (Vĩnh Long) -> YAGAMI HÒA PHÚ - VĨNH LONG
  'YGM-49': 'KH000032', // YAGAMI NGÃ BẢY -> YAGAMI NGÃ 7 HẬU GIANG
  'YGM-77': 'KH000075', // YAGAMI PHƯỚC LONG (mã vùng 291 Bạc Liêu) -> YAGAMI PHƯỚC LONG - BẠC LIÊU
  'YGM-86': 'KH000083', // YAGAMI MỸ AN (TT. Mỹ An, huyện Tháp Mười) -> YAGAMI THÁP MƯỜI
  'YGM-156': 'KH000160', // Yagami Gò Công - TG -> YAGAMI GÒ CÔNG (đang hoạt động)
  'YGM-16': 'KH000036', // YAGAMI GÒ CÔNG (cũ, không phát sinh) -> YAGAMI GÒ CÔNG (CŨ)
  'YGM-179': 'KH000185', // Yagami Phước Long - Đồng Nai -> YAGAMI PHƯỚC LONG - BÌNH PHƯỚC
  'YGM-194': 'KH000202', // Yagami Thứ Mười Một -> YAGAMI TT. THỨ 11
};

const PROVINCE_SUFFIXES = [
  'long an',
  'tay ninh',
  'dong nai',
  'dong thap',
  'soc trang',
  'binh duong',
  'tien giang',
  'an giang',
  'vung tau',
  'tg',
  'ag',
  'tn',
  'bd',
  'dt',
  'st',
  'la',
];

export function stripVietnameseDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

export function normalizeText(input: string): string {
  return stripVietnameseDiacritics(input)
    .toLowerCase()
    .replace(/^yagam\s+/i, 'yagami ')
    .replace(/\(cu\)/g, ' cu ')
    .replace(/\(.*?\)/g, ' ')
    .replace(/[\-_–—.,/]+/g, ' ')
    .replace(/\btp\b/g, ' ')
    .replace(/\bthi tran\b/g, ' ')
    .replace(/\btt\b/g, ' ')
    .replace(/\bthu dau 1\b/g, 'thu dau mot')
    .replace(/\s+/g, ' ')
    .trim();
}

export function detectBrandFromName(name: string, fallbackGroup?: string): string {
  const norm = normalizeText(name);
  if (norm.startsWith('chiba') || norm.includes(' chiba')) return 'chiba';
  if (norm.startsWith('hakimi') || norm.includes(' hakimi')) return 'hakimi';
  if (norm.startsWith('yagami') || norm.includes(' yagami')) return 'yagami';
  const groupNorm = normalizeText(fallbackGroup ?? '');
  if (groupNorm.includes('chiba')) return 'chiba';
  if (groupNorm.includes('hakimi')) return 'hakimi';
  if (groupNorm.includes('yagami')) return 'yagami';
  return 'unknown';
}

export function extractCoreLocation(name: string): string {
  const norm = normalizeText(name)
    .replace(/^(yagami|chiba|hakimi)\s+/i, '')
    .trim();
  return norm;
}

export function stripProvinceSuffix(coreLocation: string): string {
  let result = coreLocation;
  for (const suffix of PROVINCE_SUFFIXES) {
    const regex = new RegExp(`\\s+${suffix}$`, 'i');
    if (regex.test(result)) {
      const candidate = result.replace(regex, '').trim();
      // Không rút gọn nếu tên địa danh chính là tên tỉnh (ví dụ: "bến tre", "trà vinh", "sóc trăng")
      if (candidate.length >= 3) {
        result = candidate;
      }
    }
  }
  return result.trim();
}

function jaccardSimilarity(a: string, b: string): number {
  const setA = new Set(a.split(' ').filter(Boolean));
  const setB = new Set(b.split(' ').filter(Boolean));
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Ghép cặp 1-1 tối ưu giữa danh sách chi nhánh CSV và khách hàng KiotViet.
 * Ưu tiên các chi nhánh có phát sinh doanh thu để tránh chi nhánh cũ/trùng tên chiếm mất mapping.
 */
export function matchBranchesToKiotVietCustomers(
  branches: CsvBranchCandidate[],
  customers: KiotVietCustomer[],
  customerInvoiceAmounts?: Map<string, number>
): Map<string, BranchMatchResult> {
  const result = new Map<string, BranchMatchResult>();
  const usedCustomerCodes = new Set<string>();
  const customerByCode = new Map<string, KiotVietCustomer>();

  for (const c of customers) {
    customerByCode.set(c.code, c);
  }

  // Sắp xếp ưu tiên: chi nhánh có alias thủ công -> có doanh thu trong CSV -> thứ tự gốc
  const orderedBranches = [...branches].sort((a, b) => {
    const aAlias = EXPLICIT_BRANCH_TO_KIOTVIET_CODE[a.branchCode] ? 1 : 0;
    const bAlias = EXPLICIT_BRANCH_TO_KIOTVIET_CODE[b.branchCode] ? 1 : 0;
    if (aAlias !== bAlias) return bAlias - aAlias;
    if (a.hasAnyRevenue !== b.hasAnyRevenue) return a.hasAnyRevenue ? -1 : 1;
    return 0;
  });

  // Lọc khách hàng thuộc cùng thương hiệu (Yagami/Chiba), loại trừ Hakimi nếu không trùng thương hiệu
  const getCustomerScore = (c: KiotVietCustomer): number => {
    const periodAmt = customerInvoiceAmounts?.get(c.code) ?? 0;
    return periodAmt > 0 ? periodAmt : c.totalRevenue;
  };

  // Vòng 1: Explicit alias map
  for (const branch of orderedBranches) {
    const mappedCode = EXPLICIT_BRANCH_TO_KIOTVIET_CODE[branch.branchCode];
    if (mappedCode) {
      const cust = customerByCode.get(mappedCode) ?? null;
      if (cust && !usedCustomerCodes.has(cust.code)) {
        result.set(branch.branchCode, { customer: cust, method: 'alias_map' });
        usedCustomerCodes.add(cust.code);
      }
    }
  }

  // Vòng 2: Khớp chính xác tên chuẩn hóa (bao gồm thương hiệu)
  for (const branch of orderedBranches) {
    if (result.has(branch.branchCode)) continue;
    const targetBrand = branch.brand.toLowerCase();
    const targetCore = extractCoreLocation(branch.branchName);

    const exactCandidates = customers.filter((c) => {
      if (usedCustomerCodes.has(c.code)) return false;
      const cBrand = detectBrandFromName(c.name, c.groups);
      if (cBrand !== targetBrand && cBrand !== 'unknown') return false;
      if (/\(cu\)/i.test(stripVietnameseDiacritics(c.name))) return false;
      const cCore = extractCoreLocation(c.name);
      return cCore === targetCore;
    });

    if (exactCandidates.length > 0) {
      exactCandidates.sort((a, b) => getCustomerScore(b) - getCustomerScore(a));
      const chosen = exactCandidates[0]!;
      result.set(branch.branchCode, { customer: chosen, method: 'exact_name' });
      usedCustomerCodes.add(chosen.code);
    }
  }

  // Vòng 3: Khớp sau khi bỏ hậu tố tỉnh/thành (ví dụ "Gò Công - TG" <-> "Gò Công")
  for (const branch of orderedBranches) {
    if (result.has(branch.branchCode)) continue;
    const targetBrand = branch.brand.toLowerCase();
    const targetCore = extractCoreLocation(branch.branchName);
    const targetStripped = stripProvinceSuffix(targetCore);

    const normCandidates = customers.filter((c) => {
      if (usedCustomerCodes.has(c.code)) return false;
      const cBrand = detectBrandFromName(c.name, c.groups);
      if (cBrand !== targetBrand && cBrand !== 'unknown') return false;
      if (/\(cu\)/i.test(stripVietnameseDiacritics(c.name))) return false;
      const cCore = extractCoreLocation(c.name);
      const cStripped = stripProvinceSuffix(cCore);
      return (
        cCore === targetStripped ||
        cStripped === targetCore ||
        (cStripped === targetStripped && cStripped.length >= 4)
      );
    });

    if (normCandidates.length > 0) {
      normCandidates.sort((a, b) => getCustomerScore(b) - getCustomerScore(a));
      const chosen = normCandidates[0]!;
      result.set(branch.branchCode, {
        customer: chosen,
        method: 'normalized_name',
      });
      usedCustomerCodes.add(chosen.code);
    }
  }

  // Vòng 4: Fuzzy token matching cao (>= 0.65) cho các tên có thêm khu vực/cụm từ phụ
  for (const branch of orderedBranches) {
    if (result.has(branch.branchCode)) continue;
    const targetBrand = branch.brand.toLowerCase();
    const targetCore = stripProvinceSuffix(extractCoreLocation(branch.branchName));

    let bestCust: KiotVietCustomer | null = null;
    let bestSim = 0;

    for (const c of customers) {
      if (usedCustomerCodes.has(c.code)) continue;
      const cBrand = detectBrandFromName(c.name, c.groups);
      if (cBrand !== targetBrand) continue;
      if (/\(cu\)/i.test(stripVietnameseDiacritics(c.name))) continue;

      const cCore = stripProvinceSuffix(extractCoreLocation(c.name));
      const sim = jaccardSimilarity(targetCore, cCore);
      if (sim >= 0.66 && sim > bestSim) {
        bestSim = sim;
        bestCust = c;
      }
    }

    if (bestCust) {
      result.set(branch.branchCode, {
        customer: bestCust,
        method: 'token_fuzzy',
      });
      usedCustomerCodes.add(bestCust.code);
    } else {
      result.set(branch.branchCode, {
        customer: null,
        method: 'unmatched',
      });
    }
  }

  return result;
}
