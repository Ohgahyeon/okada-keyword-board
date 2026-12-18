import type { DeviceFilter } from "@/lib/device";
import { toApiDevice } from "@/lib/device";

type TrendResponse = {
  results?: Array<{
    title: string;
    data?: Array<{ period: string; ratio: number }>;
  }>;
  errorMessage?: string;
  errorCode?: string;
  message?: string;
};

export type ShareItem = {
  id: string;
  label: string;
  share: number;
  score: number;
};

export type KeywordDemographics = {
  keyword: string;
  startDate: string;
  endDate: string;
  device: DeviceFilter;
  source: "live" | "sample";
  gender: ShareItem[];
  ages: ShareItem[];
  message?: string;
};

const ANCHOR = "네이버";

export const AGE_GROUPS: Array<{ id: string; label: string }> = [
  { id: "1", label: "0-12세" },
  { id: "2", label: "13-18세" },
  { id: "3", label: "19-24세" },
  { id: "4", label: "25-29세" },
  { id: "5", label: "30-34세" },
  { id: "6", label: "35-39세" },
  { id: "7", label: "40-44세" },
  { id: "8", label: "45-49세" },
  { id: "9", label: "50-54세" },
  { id: "10", label: "55-59세" },
  { id: "11", label: "60세+" },
];

function averageRatio(
  data: Array<{ period: string; ratio: number }> | undefined,
): number {
  if (!data?.length) return 0;
  return data.reduce((acc, row) => acc + (row.ratio ?? 0), 0) / data.length;
}

function latestRatio(
  data: Array<{ period: string; ratio: number }> | undefined,
): number {
  if (!data?.length) return 0;
  return data[data.length - 1]?.ratio ?? 0;
}

function pickScore(
  data: Array<{ period: string; ratio: number }> | undefined,
  mode: "latest" | "average",
): number {
  return mode === "latest" ? latestRatio(data) : averageRatio(data);
}

function toShares(
  rows: Array<{ id: string; label: string; score: number }>,
): ShareItem[] {
  const total = rows.reduce((acc, row) => acc + Math.max(row.score, 0), 0);
  if (total <= 0) {
    const even = 100 / rows.length;
    return rows.map((row) => ({
      id: row.id,
      label: row.label,
      score: 0,
      share: Math.round(even * 10) / 10,
    }));
  }

  return rows.map((row) => ({
    id: row.id,
    label: row.label,
    score: Math.round(row.score * 10) / 10,
    share: Math.round((Math.max(row.score, 0) / total) * 1000) / 10,
  }));
}

async function postSearchTrend(options: {
  clientId: string;
  clientSecret: string;
  startDate: string;
  endDate: string;
  device?: "pc" | "mo";
  gender?: "m" | "f";
  ages?: string[];
  keyword: string;
}): Promise<number> {
  const target = options.keyword.trim();
  const anchor = target === ANCHOR ? "구글" : ANCHOR;

  const body = JSON.stringify({
    startDate: options.startDate,
    endDate: options.endDate,
    timeUnit: "date",
    keywordGroups: [
      { groupName: anchor, keywords: [anchor] },
      { groupName: target, keywords: [target] },
    ],
    ...(options.device ? { device: options.device } : {}),
    ...(options.gender ? { gender: options.gender } : {}),
    ...(options.ages?.length ? { ages: options.ages } : {}),
  });

  const endpoints = [
    {
      url: "https://naverapihub.apigw.ntruss.com/search-trend/v1/search",
      headers: {
        "Content-Type": "application/json",
        "X-NCP-APIGW-API-KEY-ID": options.clientId,
        "X-NCP-APIGW-API-KEY": options.clientSecret,
      },
    },
    {
      url: "https://openapi.naver.com/v1/datalab/search",
      headers: {
        "Content-Type": "application/json",
        "X-Naver-Client-Id": options.clientId,
        "X-Naver-Client-Secret": options.clientSecret,
      },
    },
  ] as const;

  let lastError = "검색어 트렌드 API 호출에 실패했습니다.";

  for (const endpoint of endpoints) {
    const response = await fetch(endpoint.url, {
      method: "POST",
      headers: endpoint.headers,
      body,
      cache: "no-store",
    });
    const payload = (await response.json().catch(() => ({}))) as TrendResponse;
    if (!response.ok || !Array.isArray(payload.results)) {
      lastError =
        payload.errorMessage ||
        payload.message ||
        `검색어 트렌드 API 오류 (${response.status})`;
      continue;
    }

    const byTitle = new Map(payload.results.map((row) => [row.title, row]));
    const anchorScore = Math.max(
      pickScore(byTitle.get(anchor)?.data, "average"),
      0.0001,
    );
    const targetScore = pickScore(byTitle.get(target)?.data, "average");
    return (targetScore / anchorScore) * 100;
  }

  throw new Error(lastError);
}

async function mapPool<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;

  async function run() {
    while (next < items.length) {
      const current = next;
      next += 1;
      results[current] = await worker(items[current]);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => run()),
  );
  return results;
}

const cache = new Map<string, { expiresAt: number; value: KeywordDemographics }>();
const CACHE_TTL_MS = 15 * 60 * 1000;

export function getSampleDemographics(
  keyword: string,
  startDate: string,
  endDate: string,
  device: DeviceFilter,
): KeywordDemographics {
  const genderSeed = keyword.length % 2 === 0 ? 58 : 44;
  return {
    keyword,
    startDate,
    endDate,
    device,
    source: "sample",
    message:
      "샘플 비중입니다. 실제 값은 검색어 트렌드 API 성별·연령 필터로 추정합니다.",
    gender: [
      { id: "f", label: "여성", score: genderSeed, share: genderSeed },
      {
        id: "m",
        label: "남성",
        score: 100 - genderSeed,
        share: 100 - genderSeed,
      },
    ],
    ages: toShares(
      AGE_GROUPS.map((age, index) => ({
        id: age.id,
        label: age.label,
        score: Math.max(4, 18 - Math.abs(index - 4) * 2.2),
      })),
    ),
  };
}

export async function fetchKeywordDemographics(options: {
  keyword: string;
  startDate: string;
  endDate: string;
  device: DeviceFilter;
  clientId: string;
  clientSecret: string;
}): Promise<KeywordDemographics> {
  const keyword = options.keyword.trim();
  if (!keyword) {
    throw new Error("키워드가 필요합니다.");
  }

  const cacheKey = `${keyword}:${options.device}:${options.startDate}:${options.endDate}`;
  const cached = cache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const apiDevice = toApiDevice(options.device);
  const base = {
    clientId: options.clientId,
    clientSecret: options.clientSecret,
    startDate: options.startDate,
    endDate: options.endDate,
    device: apiDevice,
    keyword,
  };

  const [femaleScore, maleScore] = await Promise.all([
    postSearchTrend({ ...base, gender: "f" }),
    postSearchTrend({ ...base, gender: "m" }),
  ]);

  const ageScores = await mapPool(AGE_GROUPS, 3, async (age) => {
    const score = await postSearchTrend({ ...base, ages: [age.id] });
    return { id: age.id, label: age.label, score };
  });

  const value: KeywordDemographics = {
    keyword,
    startDate: options.startDate,
    endDate: options.endDate,
    device: options.device,
    source: "live",
    message:
      "검색어 트렌드 API의 성별·연령 필터 상대지수로 추정한 비중입니다. 실제 검색 횟수 비율과 다를 수 있습니다.",
    gender: toShares([
      { id: "f", label: "여성", score: femaleScore },
      { id: "m", label: "남성", score: maleScore },
    ]),
    ages: toShares(ageScores),
  };

  cache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, value });
  return value;
}
