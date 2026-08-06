import type { CategoryId, RegionId } from './categories';

/** YouTube videoCategoryId → 우리 RPM 카테고리 */
export const YOUTUBE_CATEGORY_TO_RPM: Record<string, CategoryId> = {
  '1': 'entertainment', // Film & Animation
  '2': 'tech', // Autos & Vehicles
  '10': 'entertainment', // Music
  '15': 'entertainment', // Pets & Animals
  '17': 'entertainment', // Sports
  '19': 'entertainment', // Travel & Events
  '20': 'gaming', // Gaming
  '22': 'entertainment', // People & Blogs
  '23': 'entertainment', // Comedy
  '24': 'entertainment', // Entertainment
  '25': 'business', // News & Politics
  '26': 'health', // Howto & Style (뷰티·라이프 비중)
  '27': 'education', // Education
  '28': 'tech', // Science & Technology
  '29': 'education', // Nonprofits & Activism
};

export const COUNTRY_TO_REGION: Record<string, RegionId> = {
  KR: 'kr',
  US: 'tier1',
  GB: 'tier1',
  AU: 'tier1',
  CA: 'tier1',
  NZ: 'tier1',
  IE: 'tier1',
  DE: 'mixed',
  JP: 'mixed',
  FR: 'mixed',
  SG: 'mixed',
};

export function mapYoutubeCategory(categoryId?: string): CategoryId {
  if (!categoryId) return 'entertainment';
  return YOUTUBE_CATEGORY_TO_RPM[categoryId] ?? 'entertainment';
}

export function mapCountryToRegion(country?: string): RegionId {
  if (!country) return 'mixed';
  return COUNTRY_TO_REGION[country.toUpperCase()] ?? 'mixed';
}

/** ISO 8601 duration → seconds */
export function parseIsoDuration(duration?: string): number {
  if (!duration) return 0;
  const match = duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  const hours = Number(match[1] ?? 0);
  const minutes = Number(match[2] ?? 0);
  const seconds = Number(match[3] ?? 0);
  return hours * 3600 + minutes * 60 + seconds;
}

export function classifyDuration(seconds: number): 'shorts' | 'under8' | 'over8' {
  if (seconds > 0 && seconds <= 60) return 'shorts';
  if (seconds < 8 * 60) return 'under8';
  return 'over8';
}
