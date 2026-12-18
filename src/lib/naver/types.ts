export type KeywordRank = {
  rank: number;
  keyword: string;
  ratio?: number | null;
};

export type CategoryKeywordResult = {
  categoryId: string;
  categoryName: string;
  keywords: KeywordRank[];
  range: string;
  source: "live" | "sample";
  fetchedAt: string;
};

export type KeywordsResponse = {
  period: "today" | "7d" | "30d";
  periodLabel: string;
  device: "all" | "pc" | "mo";
  deviceLabel: string;
  startDate: string;
  endDate: string;
  results: CategoryKeywordResult[];
  source: "live" | "sample";
  message?: string;
};
