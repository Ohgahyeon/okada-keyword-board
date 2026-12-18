import { TOPIC_CATEGORIES } from "@/lib/categories";
import type { CategoryKeywordResult } from "@/lib/naver/types";

export function getSampleCategoryResult(
  categoryId: string,
  rangeLabel: string,
  topN = 100,
): CategoryKeywordResult | null {
  const category = TOPIC_CATEGORIES.find((c) => c.id === categoryId);
  if (!category) return null;

  const keywords = category.keywords.slice(0, topN).map((keyword, index) => ({
    rank: index + 1,
    keyword,
    ratio: Math.round((100 - index * (90 / Math.max(topN - 1, 1))) * 10) / 10,
  }));

  return {
    categoryId: category.id,
    categoryName: category.name,
    range: rangeLabel,
    source: "sample",
    fetchedAt: new Date().toISOString(),
    keywords,
  };
}
