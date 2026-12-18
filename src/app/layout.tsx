import type { Metadata } from "next";
import { Manrope, Noto_Sans_KR, Outfit } from "next/font/google";

import "./globals.css";

const outfit = Outfit({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const manrope = Manrope({
  variable: "--font-sans-latin",
  subsets: ["latin"],
});

const notoSansKr = Noto_Sans_KR({
  variable: "--font-sans-kr",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "키워드보드 · 블로그 검색어 트렌드 Top 100",
  description:
    "오늘·7일·1달 기준으로 분야별 검색어 트렌드 Top 100을 확인합니다.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ko"
      className={`${outfit.variable} ${manrope.variable} ${notoSansKr.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-[family-name:var(--font-sans-kr),family-name:var(--font-sans-latin),sans-serif] text-emerald-950">
        {children}
      </body>
    </html>
  );
}
