import type { BranchReconciliation } from '@/lib/types';

export type VietnamRegion =
  | 'Miền Tây (ĐBSCL)'
  | 'Đông Nam Bộ'
  | 'Nam Trung Bộ & Tây Nguyên';

export interface BranchGeoLocation {
  branchCode: string;
  lat: number;
  lng: number;
  province: string;
  district: string;
  region: VietnamRegion;
  address?: string;
}

export interface WarehouseGeoLocation {
  branchId: number;
  name: string;
  lat: number;
  lng: number;
  province: string;
  region: VietnamRegion;
}

export interface ProvinceSummary {
  province: string;
  region: VietnamRegion;
  centerLat: number;
  centerLng: number;
  totalBranches: number;
  branchesWithRevenue: number;
  branchesPaired: number;
  totalMonthlyRevenue: number; // Tổng doanh thu TB/tháng của các CN có DT trong tỉnh
  avgMonthlyRevenue: number | null;
  avgPurchaseRatio: number | null;
  topBranchName: string | null;
  topBranchRevenue: number | null;
}

export interface RegionSummary {
  region: VietnamRegion;
  totalBranches: number;
  branchesWithRevenue: number;
  totalMonthlyRevenue: number;
  avgMonthlyRevenue: number | null;
  avgPurchaseRatio: number | null;
  provinceCount: number;
}

export const WAREHOUSE_GEO_LOCATIONS: WarehouseGeoLocation[] = [
  {
    branchId: 385885,
    name: 'Tổng kho YAGAMI',
    lat: 10.4615,
    lng: 105.6352,
    province: 'Đồng Tháp',
    region: 'Miền Tây (ĐBSCL)',
  },
  {
    branchId: 421136,
    name: 'KHO YAGAMI BÌNH DƯƠNG',
    lat: 11.0525,
    lng: 106.6625,
    province: 'Bình Dương',
    region: 'Đông Nam Bộ',
  },
];

type RawGeoTuple = [
  lat: number,
  lng: number,
  province: string,
  district: string,
  region: VietnamRegion,
  address?: string,
];

const MT: VietnamRegion = 'Miền Tây (ĐBSCL)';
const DNB: VietnamRegion = 'Đông Nam Bộ';
const NTBTN: VietnamRegion = 'Nam Trung Bộ & Tây Nguyên';

/**
 * Tọa độ trung tâm hành chính chuẩn xác cho toàn bộ 212 chi nhánh chuỗi Yagami & Chiba.
 * Các chi nhánh cùng địa bàn được tách nhẹ khoảng ~400-600m để không đè lên nhau trên bản đồ.
 */
const RAW_BRANCH_COORDS: Record<string, RawGeoTuple> = {
  'YGM-1': [10.4562, 105.6328, 'Đồng Tháp', 'TP. Cao Lãnh', MT, '66 Lý Thường Kiệt, TP. Cao Lãnh'],
  'YGM-2': [10.8086, 105.3446, 'Đồng Tháp', 'TP. Hồng Ngự', MT],
  'YGM-4': [10.6345, 106.4848, 'Long An', 'H. Bến Lức', MT],
  'YGM-5': [10.2896, 105.6606, 'Đồng Tháp', 'H. Lai Vung', MT],
  'YGM-7': [10.5228, 105.8442, 'Đồng Tháp', 'H. Tháp Mười', MT],
  'YGM-11': [10.4095, 106.1202, 'Tiền Giang', 'TX. Cai Lậy', MT],
  'YGM-12': [10.2925, 105.7568, 'Đồng Tháp', 'TP. Sa Đéc', MT],
  'YGM-13': [10.4488, 105.6435, 'Đồng Tháp', 'Khu ĐH Đồng Tháp, TP. Cao Lãnh', MT],
  'YGM-15': [10.5625, 105.4892, 'Đồng Tháp', 'H. Thanh Bình', MT],
  'YGM-16': [10.3621, 106.6708, 'Tiền Giang', 'TP. Gò Công (Cũ)', MT],
  'YGM-18': [10.1745, 105.9482, 'Vĩnh Long', 'Hòa Phú, H. Long Hồ', MT],
  'YGM-19': [10.8142, 105.3518, 'Đồng Tháp', 'TP. Hồng Ngự (CN 2)', MT],
  'YGM-21': [10.5412, 105.5025, 'Đồng Tháp', 'Tân Bình, H. Thanh Bình', MT],
  'YGM-23': [10.8662, 105.4658, 'Đồng Tháp', 'H. Tân Hồng', MT],
  'YGM-26': [10.6745, 105.2915, 'An Giang', 'H. Phú Tân', MT],
  'YGM-28': [10.2433, 106.3755, 'Bến Tre', 'TP. Bến Tre', MT],
  'YGM-30': [10.5468, 105.4025, 'An Giang', 'H. Chợ Mới', MT],
  'YGM-31': [10.6718, 105.5612, 'Đồng Tháp', 'H. Tam Nông', MT],
  'YGM-34': [10.3324, 106.0315, 'Tiền Giang', 'H. Cái Bè', MT],
  'YGM-36': [10.2738, 105.5342, 'Cần Thơ', 'Q. Thốt Nốt', MT],
  'YGM-39': [10.6928, 105.4795, 'Đồng Tháp', 'An Long, H. Tam Nông', MT],
  'YGM-41': [10.7798, 105.9412, 'Long An', 'TX. Kiến Tường', MT],
  'YGM-42': [10.4578, 106.3788, 'Tiền Giang', 'KCN Tân Hương, H. Châu Thành', MT],
  'YGM-43': [9.6718, 105.5632, 'Hậu Giang', 'TX. Long Mỹ', MT],
  'YGM-44': [10.3612, 105.5218, 'Đồng Tháp', 'H. Lấp Vò', MT],
  'YGM-45': [10.4952, 105.4895, 'An Giang', 'TT. Mỹ Luông, H. Chợ Mới', MT],
  'YGM-46': [10.4525, 106.4842, 'Long An', 'TT. Tầm Vu, H. Châu Thành', MT],
  'YGM-47': [9.5638, 105.5952, 'Sóc Trăng', 'TX. Ngã Năm', MT],
  'YGM-48': [10.3864, 105.4352, 'An Giang', 'TP. Long Xuyên', MT],
  'YGM-49': [9.8142, 105.8245, 'Hậu Giang', 'TP. Ngã Bảy', MT],
  'YGM-51': [10.7035, 105.1182, 'An Giang', 'TP. Châu Đốc', MT],
  'YGM-52': [11.0842, 106.2695, 'Tây Ninh', 'H. Gò Dầu', DNB],
  'YGM-54': [9.9347, 106.3452, 'Trà Vinh', 'TP. Trà Vinh', MT],
  'YGM-55': [10.6485, 107.2452, 'Bà Rịa - Vũng Tàu', 'TT. Ngãi Giao, H. Châu Đức', DNB],
  'YGM-56': [9.1768, 105.1524, 'Cà Mau', 'TP. Cà Mau', MT],
  'YGM-57': [10.0124, 105.0809, 'Kiên Giang', 'TP. Rạch Giá', MT],
  'YGM-58': [10.0958, 105.4295, 'Cần Thơ', 'H. Cờ Đỏ', MT],
  'YGM-59': [9.9685, 105.9218, 'Vĩnh Long', 'H. Trà Ôn', MT],
  'YGM-60': [10.3600, 106.3600, 'Tiền Giang', 'TP. Mỹ Tho', MT],
  'YGM-61': [9.7845, 105.4712, 'Hậu Giang', 'TP. Vị Thanh', MT],
  'YGM-62': [10.0432, 106.5912, 'Bến Tre', 'H. Ba Tri', MT],
  'YGM-63': [10.1945, 106.6962, 'Bến Tre', 'H. Bình Đại', MT],
  'YGM-64': [9.6338, 106.5122, 'Trà Vinh', 'TX. Duyên Hải', MT],
  'YGM-65': [10.2512, 104.5992, 'Kiên Giang', 'H. Kiên Lương', MT],
  'YGM-66': [10.4995, 107.1715, 'Bà Rịa - Vũng Tàu', 'TP. Bà Rịa', DNB],
  'YGM-67': [9.7885, 106.4532, 'Trà Vinh', 'H. Cầu Ngang', MT],
  'YGM-70': [10.1325, 106.3328, 'Bến Tre', 'H. Mỏ Cày Nam', MT],
  'YGM-71': [9.8118, 105.0545, 'Kiên Giang', 'H. An Biên', MT],
  'YGM-72': [10.0628, 105.5578, 'Cần Thơ', 'H. Thới Lai', MT],
  'YGM-73': [11.3100, 106.0982, 'Tây Ninh', 'TP. Tây Ninh', DNB],
  'YGM-74': [10.4225, 105.0025, 'An Giang', 'H. Tri Tôn', MT],
  'YGM-75': [10.6485, 106.5442, 'Long An', 'Gò Đen, H. Bến Lức', MT],
  'YGM-76': [9.3272, 105.9735, 'Sóc Trăng', 'TX. Vĩnh Châu', MT],
  'YGM-77': [9.4425, 105.4585, 'Bạc Liêu', 'H. Phước Long', MT],
  'YGM-78': [9.9145, 105.6892, 'Hậu Giang', 'TT. Cái Tắc, H. Châu Thành A', MT],
  'YGM-79': [10.2575, 105.2652, 'An Giang', 'H. Thoại Sơn', MT],
  'YGM-80': [8.7552, 104.9922, 'Cà Mau', 'H. Năm Căn', MT],
  'YGM-81': [9.2362, 105.4598, 'Bạc Liêu', 'TX. Giá Rai', MT],
  'YGM-82': [9.6995, 106.2562, 'Trà Vinh', 'H. Trà Cú', MT],
  'YGM-83': [10.6198, 105.0112, 'An Giang', 'P. Nhà Bàng, TX. Tịnh Biên', MT],
  'YGM-84': [10.1195, 104.9965, 'Kiên Giang', 'TT. Sóc Sơn, H. Hòn Đất', MT],
  'YGM-86': [10.5255, 105.8498, 'Đồng Tháp', 'TT. Mỹ An, H. Tháp Mười', MT],
  'YGM-87': [9.0412, 104.8265, 'Cà Mau', 'TT. Sông Đốc, H. Trần Văn Thời', MT],
  'YGM-88': [9.8115, 106.1912, 'Trà Vinh', 'H. Tiểu Cần', MT],
  'YGM-89': [11.5472, 106.1785, 'Tây Ninh', 'H. Tân Châu', DNB],
  'YGM-90': [9.0325, 105.4242, 'Bạc Liêu', 'TT. Gành Hào, H. Đông Hải', MT],
  'YGM-91': [9.2775, 105.6305, 'Bạc Liêu', 'H. Hòa Bình', MT],
  'YGM-92': [10.4435, 105.3885, 'An Giang', 'TT. An Châu, H. Châu Thành', MT],
  'YGM-93': [10.1135, 105.2842, 'Kiên Giang', 'H. Tân Hiệp', MT],
  'YGM-94': [11.0315, 106.3562, 'Tây Ninh', 'TX. Trảng Bàng', DNB],
  'YGM-95': [9.7545, 105.5452, 'Hậu Giang', 'TT. Nàng Mau, H. Vị Thủy', MT],
  'YGM-97': [10.3515, 106.4675, 'Tiền Giang', 'H. Chợ Gạo', MT],
  'YGM-98': [8.9852, 105.2072, 'Cà Mau', 'H. Đầm Dơi', MT],
  'YGM-99': [10.3125, 105.3082, 'An Giang', 'TT. Phú Hòa, H. Thoại Sơn', MT],
  'YGM-100': [9.6025, 105.9739, 'Sóc Trăng', 'TP. Sóc Trăng', MT],
  'YGM-101': [9.4932, 106.1972, 'Sóc Trăng', 'H. Trần Đề', MT],
  'YGM-102': [10.5345, 107.4052, 'Bà Rịa - Vũng Tàu', 'H. Xuyên Mộc', DNB],
  'YGM-103': [9.9922, 106.2015, 'Trà Vinh', 'H. Càng Long', MT],
  'YGM-104': [9.9962, 105.6682, 'Cần Thơ', 'H. Phong Điền', MT],
  'YGM-105': [10.8165, 105.6572, 'Long An', 'H. Tân Hưng', MT],
  'YGM-106': [10.8152, 106.4472, 'Long An', 'H. Đức Hòa', MT],
  'YGM-107': [10.2270, 103.9632, 'Kiên Giang', 'TP. Phú Quốc', MT],
  'YGM-108': [10.8115, 105.0912, 'An Giang', 'H. An Phú', MT],
  'YGM-109': [10.5062, 106.6052, 'Long An', 'H. Cần Đước', MT],
  'YGM-110': [10.5925, 107.0562, 'Bà Rịa - Vũng Tàu', 'TX. Phú Mỹ', DNB],
  'YGM-111': [10.2537, 105.9722, 'Vĩnh Long', 'TP. Vĩnh Long', MT],
  'YGM-112': [10.5695, 105.2382, 'An Giang', 'H. Châu Phú', MT],
  'YGM-113': [10.8812, 105.0925, 'An Giang', 'Quốc Thái, H. An Phú', MT],
  'YGM-114': [10.6685, 107.7725, 'Bình Thuận', 'TX. La Gi', NTBTN],
  'YGM-115': [10.8672, 106.6413, 'TP. Hồ Chí Minh', 'Quận 12', DNB],
  'YGM-116': [10.0952, 106.1725, 'Vĩnh Long', 'H. Vũng Liêm', MT],
  'YGM-117': [10.8895, 105.7832, 'Long An', 'H. Vĩnh Hưng', MT],
  'YGM-118': [9.9502, 106.5172, 'Bến Tre', 'H. Thạnh Phú', MT],
  'YGM-119': [10.0715, 105.8165, 'Vĩnh Long', 'TX. Bình Minh', MT],
  'YGM-120': [10.3865, 107.2392, 'Bà Rịa - Vũng Tàu', 'TT. Long Hải, H. Long Điền', DNB],
  'YGM-121': [9.7405, 105.2762, 'Kiên Giang', 'H. Gò Quao', MT],
  'YGM-122': [11.2795, 106.1292, 'Tây Ninh', 'TX. Hòa Thành', DNB],
  'YGM-123': [10.7885, 106.9522, 'Đồng Nai', 'H. Long Thành', DNB],
  'YGM-124': [10.9575, 107.1472, 'Đồng Nai', 'H. Thống Nhất', DNB],
  'YGM-125': [10.9735, 106.4932, 'TP. Hồ Chí Minh', 'H. Củ Chi', DNB],
  'YGM-126': [10.1112, 105.7645, 'Vĩnh Long', 'H. Bình Tân', MT],
  'YGM-127': [10.1942, 106.0772, 'Vĩnh Long', 'H. Mang Thít', MT],
  'YGM-128': [10.3460, 107.0843, 'Bà Rịa - Vũng Tàu', 'TP. Vũng Tàu', DNB],
  'YGM-129': [9.6712, 105.9212, 'Sóc Trăng', 'H. Châu Thành', MT],
  'YGM-130': [10.9035, 106.3965, 'Long An', 'TT. Hậu Nghĩa, H. Đức Hòa', MT],
  'YGM-131': [10.6085, 105.4512, 'Đồng Tháp', 'An Phong, H. Thanh Bình', MT],
  'YGM-132': [10.9289, 108.1021, 'Bình Thuận', 'TP. Phan Thiết', NTBTN],
  'YGM-133': [10.7995, 105.2385, 'An Giang', 'TX. Tân Châu', MT],
  'YGM-134': [9.9082, 105.3135, 'Kiên Giang', 'H. Giồng Riềng', MT],
  'YGM-135': [8.9425, 105.0082, 'Cà Mau', 'H. Cái Nước', MT],
  'YGM-136': [9.9542, 105.1185, 'Kiên Giang', 'P. Rạch Sỏi, TP. Rạch Giá', MT],
  'YGM-137': [10.0442, 105.9772, 'Vĩnh Long', 'H. Tam Bình', MT],
  'YGM-138': [11.4165, 106.6252, 'Bình Phước', 'TX. Chơn Thành', DNB],
  'YGM-139': [11.5643, 108.9886, 'Ninh Thuận', 'TP. Phan Rang - Tháp Chàm', NTBTN],
  'YGM-140': [11.0695, 106.7932, 'Bình Dương', 'TP. Tân Uyên', DNB],
  'YGM-141': [10.3831, 104.4875, 'Kiên Giang', 'TP. Hà Tiên', MT],
  'YGM-142': [10.2205, 105.4012, 'Cần Thơ', 'H. Vĩnh Thạnh', MT],
  'YGM-144': [11.6512, 106.6052, 'Bình Phước', 'TX. Bình Long', DNB],
  'YGM-145': [10.3545, 106.5825, 'Tiền Giang', 'TT. Vĩnh Bình, H. Gò Công Tây', MT],
  'YGM-146': [10.9804, 106.6519, 'Bình Dương', 'TP. Thủ Dầu Một', DNB],
  'YGM-147': [9.9275, 105.6295, 'Hậu Giang', 'TT. Một Ngàn, H. Châu Thành A', MT],
  'YGM-148': [9.3492, 105.0955, 'Cà Mau', 'H. Thới Bình', MT],
  'YGM-149': [10.3695, 106.3225, 'Tiền Giang', 'Trung An, TP. Mỹ Tho', MT],
  'YGM-150': [10.9552, 106.7215, 'Bình Dương', 'Thuận Giao, TP. Thuận An', DNB],
  'YGM-151': [9.8872, 106.0595, 'Trà Vinh', 'H. Cầu Kè', MT],
  'YGM-152': [10.9502, 107.0045, 'Đồng Nai', 'H. Trảng Bom', DNB],
  'YGM-153': [11.1195, 106.7252, 'Bình Dương', 'Vĩnh Tân, TP. Tân Uyên', DNB],
  'YGM-154': [10.5255, 105.0252, 'An Giang', 'P. Chi Lăng, TX. Tịnh Biên', MT],
  'YGM-155': [11.1235, 106.5432, 'Bình Dương', 'An Tây, TP. Bến Cát', DNB],
  'YGM-156': [10.3652, 106.6745, 'Tiền Giang', 'TP. Gò Công', MT],
  'YGM-157': [11.3672, 106.2355, 'Tây Ninh', 'H. Dương Minh Châu', DNB],
  'YGM-158': [9.5125, 105.2602, 'Kiên Giang', 'H. Vĩnh Thuận', MT],
  'YGM-159': [11.2725, 106.6305, 'Bình Dương', 'H. Bàu Bàng', DNB],
  'YGM-160': [10.1155, 105.6232, 'Cần Thơ', 'Q. Ô Môn', MT],
  'YGM-161': [9.2115, 105.2212, 'Cà Mau', 'Tắc Vân, TP. Cà Mau', MT],
  'YGM-162': [9.9552, 105.8452, 'Hậu Giang', 'TT. Mái Dầm, H. Châu Thành', MT],
  'YGM-163': [11.5350, 106.8902, 'Bình Phước', 'TP. Đồng Xoài', DNB],
  'YGM-164': [9.5665, 105.4512, 'Bạc Liêu', 'TT. Ngan Dừa, H. Hồng Dân', MT],
  'YGM-165': [10.4535, 105.3025, 'An Giang', 'Cần Đăng, H. Châu Thành', MT],
  'YGM-166': [10.6382, 106.4892, 'Long An', 'TT. Bến Lức, H. Bến Lức', MT],
  'YGM-167': [9.9182, 105.8292, 'Hậu Giang', 'TT. Ngã Sáu, H. Châu Thành', MT],
  'YGM-168': [10.4642, 105.6462, 'Đồng Tháp', 'Khu Ông Bầu, TP. Cao Lãnh', MT],
  'YGM-169': [11.1585, 106.5972, 'Bình Dương', 'Mỹ Phước 1, TP. Bến Cát', DNB],
  'YGM-171': [11.0842, 106.7052, 'Bình Dương', 'Phú Chánh, TP. Tân Uyên', DNB],
  'YGM-172': [10.8582, 106.4832, 'Long An', 'Mỹ Hạnh Nam, H. Đức Hòa', MT],
  'YGM-173': [10.6595, 106.1712, 'Long An', 'H. Thạnh Hóa', MT],
  'YGM-174': [10.1592, 106.4692, 'Bến Tre', 'H. Giồng Trôm', MT],
  'YGM-175': [10.7282, 106.8275, 'Đồng Nai', 'Đại Phước, H. Nhơn Trạch', DNB],
  'YGM-176': [10.2245, 105.6222, 'Đồng Tháp', 'Ngã Năm Tân Thành, H. Lai Vung', MT],
  'YGM-177': [10.2512, 105.1525, 'An Giang', 'TT. Óc Eo, H. Thoại Sơn', MT],
  'YGM-178': [9.9032, 105.1462, 'Kiên Giang', 'TT. Minh Lương, H. Châu Thành', MT],
  'YGM-179': [11.8395, 106.9892, 'Bình Phước', 'TX. Phước Long', DNB],
  'YGM-181': [10.8695, 106.2712, 'Long An', 'H. Đức Huệ', MT],
  'YGM-182': [11.1195, 106.3195, 'Tây Ninh', 'KCN Phước Đông, H. Gò Dầu', DNB],
  'YGM-183': [10.6052, 105.9732, 'Long An', 'H. Tân Thạnh', MT],
  'YGM-184': [9.0752, 104.9782, 'Cà Mau', 'H. Trần Văn Thời', MT],
  'YGM-185': [10.8675, 106.9125, 'Đồng Nai', 'P. Tam Phước, TP. Biên Hòa', DNB],
  'YGM-186': [9.2940, 105.7216, 'Bạc Liêu', 'TP. Bạc Liêu', MT],
  'YGM-187': [11.5312, 106.0125, 'Tây Ninh', 'H. Tân Biên', DNB],
  'YGM-188': [9.7695, 105.9832, 'Sóc Trăng', 'H. Kế Sách', MT],
  'YGM-189': [10.5359, 106.4137, 'Long An', 'TP. Tân An', MT],
  'YGM-190': [9.6225, 105.8482, 'Sóc Trăng', 'TT. Huỳnh Hữu Nghĩa, H. Mỹ Tú', MT],
  'YGM-191': [9.6122, 106.1312, 'Sóc Trăng', 'H. Long Phú', MT],
  'YGM-192': [11.0785, 106.7525, 'Bình Dương', 'Hội Nghĩa, TP. Tân Uyên', DNB],
  'YGM-193': [11.1965, 107.3562, 'Đồng Nai', 'H. Định Quán', DNB],
  'YGM-194': [9.6872, 104.9612, 'Kiên Giang', 'TT. Thứ Mười Một, H. An Minh', MT],
  'YGM-195': [9.4425, 105.7365, 'Sóc Trăng', 'TT. Phú Lộc, H. Thạnh Trị', MT],
  'YGM-196': [11.7375, 108.3712, 'Lâm Đồng', 'H. Đức Trọng', NTBTN],
  'YGM-197': [9.6535, 105.9395, 'Sóc Trăng', 'Thuận Hòa (Phú Tâm), H. Châu Thành', MT],
  'YGM-198': [9.6695, 106.1852, 'Sóc Trăng', 'An Thạnh, H. Cù Lao Dung', MT],
  'YGM-199': [13.0955, 109.3209, 'Phú Yên', 'TP. Tuy Hòa', NTBTN],
  'YGM-200': [10.0452, 105.7469, 'Cần Thơ', 'Q. Ninh Kiều, TP. Cần Thơ', MT],
  'YGM-201': [10.9852, 106.8675, 'Đồng Nai', 'P. Trảng Dài, TP. Biên Hòa', DNB],
  'YGM-202': [10.5835, 105.7412, 'Đồng Tháp', 'Trường Xuân, H. Tháp Mười', MT],
  'YGM-203': [10.6915, 105.3325, 'An Giang', 'TT. Chợ Vàm, H. Phú Tân', MT],
  'YGM-204': [9.7935, 105.6912, 'Hậu Giang', 'TT. Cây Dương, H. Phụng Hiệp', MT],
  'YGM-205': [10.1725, 106.2832, 'Bến Tre', 'H. Mỏ Cày Bắc', MT],
  'YGM-206': [10.9332, 108.2872, 'Bình Thuận', 'P. Mũi Né, TP. Phan Thiết', NTBTN],
  'YGM-207': [10.5025, 104.9045, 'An Giang', 'TT. Ba Chúc, H. Tri Tôn', MT],
  'YGM-208': [10.7425, 106.9235, 'Đồng Nai', 'Phước Thiền, H. Nhơn Trạch', DNB],
  'YGM-209': [11.8425, 106.5912, 'Bình Phước', 'H. Lộc Ninh', DNB],
  'YGM-210': [11.1782, 108.5562, 'Bình Thuận', 'TT. Phan Rí Cửa, H. Tuy Phong', NTBTN],
  'YGM-211': [10.4225, 106.7125, 'Tiền Giang', 'Gia Thuận, H. Gò Công Đông', MT],
  'YGM-212': [10.9362, 107.2425, 'Đồng Nai', 'TP. Long Khánh', DNB],
  'YGM-213': [9.4895, 106.1532, 'Sóc Trăng', 'TT. Lịch Hội Thượng, H. Trần Đề', MT],
  'YGM-214': [10.3515, 106.2595, 'Tiền Giang', 'Vĩnh Kim, H. Châu Thành', MT],
  'YGM-215': [10.9465, 106.7385, 'Bình Dương', 'KDC Việt Sing, TP. Thuận An', DNB],
  'YGM-216': [9.8395, 105.7025, 'Hậu Giang', 'TT. Kinh Cùng, H. Phụng Hiệp', MT],
  'YGM-217': [9.7215, 106.0772, 'Sóc Trăng', 'TT. Đại Ngãi, H. Long Phú', MT],
  'YGM-218': [10.3352, 105.5885, 'Đồng Tháp', 'Cái Tàu Thượng, H. Lấp Vò', MT],
  'YGM-219': [9.7895, 105.4792, 'Hậu Giang', 'TP. Vị Thanh (CN 2)', MT],
  'YGM-220': [10.9068, 106.7694, 'Bình Dương', 'TP. Dĩ An', DNB],
  'YGM-221': [10.4535, 106.3422, 'Tiền Giang', 'TT. Tân Hiệp, H. Châu Thành', MT],
  'YGM-222': [11.1165, 106.1912, 'Tây Ninh', 'H. Bến Cầu', DNB],
  'YGM-223': [11.4645, 106.6252, 'Bình Phước', 'P. Minh Hưng, TX. Chơn Thành', DNB],
  'YGM-224': [9.5595, 105.9862, 'Sóc Trăng', 'H. Mỹ Xuyên', MT],
  'YGM-225': [8.8625, 104.8012, 'Cà Mau', 'TT. Cái Đôi Vàm, H. Phú Tân', MT],
  'YGM-226': [10.5795, 106.5642, 'Long An', 'Rạch Kiến, H. Cần Đước', MT],
  'YGM-227': [10.4595, 105.3672, 'An Giang', 'Bình Hòa, H. Châu Thành', MT],
  'YGM-228': [11.1215, 106.6185, 'Bình Dương', 'Mỹ Phước 3, TP. Bến Cát', DNB],
  'YGM-229': [11.4825, 106.9212, 'Bình Phước', 'H. Đồng Phú', DNB],
  'YGM-230': [11.0952, 106.6525, 'Bình Dương', 'P. Hòa Lợi, TP. Bến Cát', DNB],
  'YGM-231': [10.4745, 105.6112, 'Đồng Tháp', 'P. Mỹ Ngãi, TP. Cao Lãnh', MT],
  'YGM-233': [9.4962, 105.8995, 'Sóc Trăng', 'Nhu Gia, H. Mỹ Xuyên', MT],
  'YGM-234': [11.1485, 106.6062, 'Bình Dương', 'Mỹ Phước 2, TP. Bến Cát', DNB],
  'YGM-235': [9.9512, 105.2495, 'Kiên Giang', 'Bến Nhứt, H. Giồng Riềng', MT],
  'YGM-236': [9.7865, 105.2425, 'Kiên Giang', 'Sóc Ven, H. Gò Quao', MT],
  'YGM-239': [11.3185, 106.0125, 'Tây Ninh', 'H. Châu Thành', DNB],
  'CB-1': [10.4598, 105.6275, 'Đồng Tháp', 'TP. Cao Lãnh (Chiba)', MT],
  'CB-2': [10.8035, 105.2435, 'An Giang', 'TX. Tân Châu (Chiba)', MT],
  'CB-3': [10.7468, 106.9285, 'Đồng Nai', 'Phước Thiền, H. Nhơn Trạch (Chiba)', DNB],
  'CB-4': [9.2898, 105.7275, 'Bạc Liêu', 'TP. Bạc Liêu (Chiba)', MT, 'Số 37/A, đường Trần Huỳnh, khóm 8, Bạc Liêu'],
};

export function getBranchGeoLocation(branchCode: string): BranchGeoLocation | null {
  const tuple = RAW_BRANCH_COORDS[branchCode];
  if (!tuple) return null;
  const [lat, lng, province, district, region, address] = tuple;
  return {
    branchCode,
    lat,
    lng,
    province,
    district,
    region,
    address,
  };
}

export function getAllMappedBranchCodes(): string[] {
  return Object.keys(RAW_BRANCH_COORDS);
}

/**
 * Tổng hợp doanh thu, số lượng chi nhánh và tỷ lệ mua hàng theo từng Tỉnh/Thành và 3 Vùng kinh tế.
 */
export function buildRegionalStats(branches: BranchReconciliation[]): {
  provinces: ProvinceSummary[];
  regions: RegionSummary[];
} {
  type ProvAcc = {
    province: string;
    region: VietnamRegion;
    latSum: number;
    lngSum: number;
    coordCount: number;
    totalBranches: number;
    branchesWithRevenue: number;
    branchesPaired: number;
    totalMonthlyRevenue: number;
    matchedRevSum: number;
    matchedBuySum: number;
    topBranchName: string | null;
    topBranchRevenue: number | null;
  };

  const provMap = new Map<string, ProvAcc>();

  for (const b of branches) {
    const geo = getBranchGeoLocation(b.branchCode);
    if (!geo) continue;

    let acc = provMap.get(geo.province);
    if (!acc) {
      acc = {
        province: geo.province,
        region: geo.region,
        latSum: 0,
        lngSum: 0,
        coordCount: 0,
        totalBranches: 0,
        branchesWithRevenue: 0,
        branchesPaired: 0,
        totalMonthlyRevenue: 0,
        matchedRevSum: 0,
        matchedBuySum: 0,
        topBranchName: null,
        topBranchRevenue: null,
      };
      provMap.set(geo.province, acc);
    }

    acc.latSum += geo.lat;
    acc.lngSum += geo.lng;
    acc.coordCount += 1;
    acc.totalBranches += 1;

    if (b.avgMonthlyRevenue !== null && b.avgMonthlyRevenue > 0) {
      acc.branchesWithRevenue += 1;
      acc.totalMonthlyRevenue += b.avgMonthlyRevenue;
      if (
        acc.topBranchRevenue === null ||
        b.avgMonthlyRevenue > acc.topBranchRevenue
      ) {
        acc.topBranchRevenue = b.avgMonthlyRevenue;
        acc.topBranchName = b.branchName;
      }
    }

    if (b.matchedMonthsCount > 0 && b.matchedRevenue > 0) {
      acc.branchesPaired += 1;
      acc.matchedRevSum += b.matchedRevenue;
      acc.matchedBuySum += b.matchedNetPurchase;
    }
  }

  const provinces: ProvinceSummary[] = Array.from(provMap.values())
    .map((p) => ({
      province: p.province,
      region: p.region,
      centerLat: p.coordCount > 0 ? p.latSum / p.coordCount : 10.5,
      centerLng: p.coordCount > 0 ? p.lngSum / p.coordCount : 106.0,
      totalBranches: p.totalBranches,
      branchesWithRevenue: p.branchesWithRevenue,
      branchesPaired: p.branchesPaired,
      totalMonthlyRevenue: p.totalMonthlyRevenue,
      avgMonthlyRevenue:
        p.branchesWithRevenue > 0
          ? p.totalMonthlyRevenue / p.branchesWithRevenue
          : null,
      avgPurchaseRatio:
        p.matchedRevSum > 0 ? (p.matchedBuySum / p.matchedRevSum) * 100 : null,
      topBranchName: p.topBranchName,
      topBranchRevenue: p.topBranchRevenue,
    }))
    .sort((a, b) => b.totalMonthlyRevenue - a.totalMonthlyRevenue);

  const regionOrder: VietnamRegion[] = [
    'Miền Tây (ĐBSCL)',
    'Đông Nam Bộ',
    'Nam Trung Bộ & Tây Nguyên',
  ];

  const regions: RegionSummary[] = regionOrder
    .map((regionName) => {
      const regProvs = provinces.filter((p) => p.region === regionName);
      let totalBranches = 0;
      let branchesWithRevenue = 0;
      let totalMonthlyRevenue = 0;
      let matchedRevSum = 0;
      let matchedBuySum = 0;

      for (const b of branches) {
        const geo = getBranchGeoLocation(b.branchCode);
        if (!geo || geo.region !== regionName) continue;
        totalBranches++;
        if (b.avgMonthlyRevenue !== null && b.avgMonthlyRevenue > 0) {
          branchesWithRevenue++;
          totalMonthlyRevenue += b.avgMonthlyRevenue;
        }
        if (b.matchedMonthsCount > 0 && b.matchedRevenue > 0) {
          matchedRevSum += b.matchedRevenue;
          matchedBuySum += b.matchedNetPurchase;
        }
      }

      return {
        region: regionName,
        totalBranches,
        branchesWithRevenue,
        totalMonthlyRevenue,
        avgMonthlyRevenue:
          branchesWithRevenue > 0
            ? totalMonthlyRevenue / branchesWithRevenue
            : null,
        avgPurchaseRatio:
          matchedRevSum > 0 ? (matchedBuySum / matchedRevSum) * 100 : null,
        provinceCount: regProvs.length,
      };
    })
    .filter((r) => r.totalBranches > 0);

  return { provinces, regions };
}
