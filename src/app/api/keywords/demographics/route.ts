import { NextResponse } from "next/server";

import {
  getInsightRange,
  getYesterdayRange,
  isInsightPeriod,
  type InsightPeriod,
} from "@/lib/dates";
import { isDeviceFilter, type DeviceFilter } from "@/lib/device";
import {
  fetchKeywordDemographics,
  getSampleDemographics,
} from "@/lib/naver/demographics";
import { hasSearchTrendCredentials } from "@/lib/naver/search-trend";
import { takeRateLimit } from "@/lib/rate-limit";

export async function GET(request: Request) {
  const limit = await takeRateLimit(request);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요." },
      {
        status: 429,
        headers: {
          "Retry-After": String(limit.retryAfterSec ?? 60),
        },
      },
    );
  }

  const { searchParams } = new URL(request.url);
  const keyword = (searchParams.get("keyword") ?? "").trim();
  if (!keyword || keyword.length > 40) {
    return NextResponse.json(
      { error: "유효한 키워드가 필요합니다." },
      { status: 400 },
    );
  }

  const periodParam = searchParams.get("period");
  const period: InsightPeriod = isInsightPeriod(periodParam)
    ? periodParam
    : "7d";
  const deviceParam = searchParams.get("device");
  const device: DeviceFilter = isDeviceFilter(deviceParam)
    ? deviceParam
    : "all";

  let { startDate, endDate } = getInsightRange(period);

  if (!hasSearchTrendCredentials()) {
    return NextResponse.json(
      getSampleDemographics(keyword, startDate, endDate, device),
    );
  }

  const clientId = process.env.NAVER_CLIENT_ID!.trim();
  const clientSecret = process.env.NAVER_CLIENT_SECRET!.trim();

  try {
    let result = await fetchKeywordDemographics({
      keyword,
      startDate,
      endDate,
      device,
      clientId,
      clientSecret,
    });

    const empty =
      result.gender.every((item) => item.score === 0) &&
      result.ages.every((item) => item.score === 0);

    if (period === "today" && empty) {
      const fallback = getYesterdayRange();
      result = await fetchKeywordDemographics({
        keyword,
        startDate: fallback.startDate,
        endDate: fallback.endDate,
        device,
        clientId,
        clientSecret,
      });
      result = {
        ...result,
        message:
          "오늘 집계가 없어 최신 집계일(어제) 기준으로 성별·연령 비중을 추정했습니다.",
      };
    }

    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "비중 조회에 실패했습니다.";
    const sample = getSampleDemographics(keyword, startDate, endDate, device);
    return NextResponse.json({
      ...sample,
      message: `실시간 비중 조회에 실패해 샘플을 표시합니다. (${message})`,
    });
  }
}
