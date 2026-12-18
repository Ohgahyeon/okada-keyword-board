/** Asia/Seoul 기준 yyyy-mm-dd */
export function formatKstDate(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export type InsightPeriod = "today" | "7d" | "30d";

export const INSIGHT_PERIODS: Array<{
  id: InsightPeriod;
  label: string;
  description: string;
}> = [
  {
    id: "today",
    label: "오늘",
    description: "당일 검색 트렌드",
  },
  {
    id: "7d",
    label: "최근 7일",
    description: "최근 7일 검색 트렌드",
  },
  {
    id: "30d",
    label: "최근 1달",
    description: "최근 30일 검색 트렌드",
  },
];

export function isInsightPeriod(value: string | null): value is InsightPeriod {
  return value === "today" || value === "7d" || value === "30d";
}

/** KST 기준 조회 기간 */
export function getInsightRange(period: InsightPeriod, now = new Date()) {
  const today = formatKstDate(now);

  if (period === "today") {
    return {
      period,
      startDate: today,
      endDate: today,
      label: "오늘",
    };
  }

  if (period === "7d") {
    const start = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
    return {
      period,
      startDate: formatKstDate(start),
      endDate: today,
      label: "최근 7일",
    };
  }

  const start = new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000);
  return {
    period,
    startDate: formatKstDate(start),
    endDate: today,
    label: "최근 1달",
  };
}

/** 당일 집계가 비어 있을 때 쓰는 전일(최신 집계일) */
export function getYesterdayRange(now = new Date()) {
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const day = formatKstDate(yesterday);
  return {
    startDate: day,
    endDate: day,
  };
}
