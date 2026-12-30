import type { Metadata } from 'next';
import { Be_Vietnam_Pro, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-be-vietnam',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Yagami Franchise Investment Deck | Đối chiếu KiotViet & Dự toán Sinh lời',
  description:
    'Hồ sơ phân tích tài chính, đối chiếu dữ liệu nhập hàng KiotViet thực tế với doanh thu bán lẻ chuỗi Yagami & Chiba và bộ mô phỏng hoàn vốn mở chi nhánh mới.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className={`${beVietnamPro.variable} ${jetbrainsMono.variable}`}
    >
      <body className="font-sans min-h-screen">{children}</body>
    </html>
  );
}
