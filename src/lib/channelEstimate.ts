import { CATEGORIES, DURATIONS, REGIONS, USD_TO_KRW, type CategoryId, type RegionId } from './categories';
import type { ChannelDetail, ChannelVideo } from './youtubeApi';
import {
  classifyDuration,
  mapCountryToRegion,
  mapYoutubeCategory,
} from './youtubeMeta';

export interface ChannelEstimate {
  categoryId: CategoryId;
  categoryLabel: string;
  regionId: RegionId;
  regionLabel: string;
  sampleVideoCount: number;
  longformCount: number;
  shortsCount: number;
  avgViewsPerVideo: number;
  avgLongformViews: number;
  avgShortsViews: number;
  uploadsPerMonth: number;
  longformUploadsPerMonth: number;
  shortsUploadsPerMonth: number;
  estimatedMonthlyViews: number;
  longformShare: number;
  shortsShare: number;
  effectiveRpmMid: number;
  effectiveRpmMin: number;
  effectiveRpmMax: number;
  monthlyMidUsd: number;
  monthlyMinUsd: number;
  monthlyMaxUsd: number;
  monthlyMidKrw: number;
  monthlyMinKrw: number;
  monthlyMaxKrw: number;
  /** 롱폼만 봤을 때 월 수익 (참고) */
  longformOnlyMidKrw: number;
  lifetimeMidUsd: number;
  lifetimeMinUsd: number;
  lifetimeMaxUsd: number;
  lifetimeMidKrw: number;
  lifetimeMinKrw: number;
  lifetimeMaxKrw: number;
  perVideoMidKrw: number;
  confidence: 'high' | 'medium' | 'low';
  notes: string[];
}

/** 업로드 직후 30일 안에 쌓이는 조회 비중 가정 */
const FIRST_MONTH_CAPTURE = {
  shorts: 0.75,
  longform: 0.4,
} as const;

/** 너무 새 영상은 조회가 덜 쌓여 평균을 깎음 → 제외 */
const MATURE_AFTER_MS = 3 * 24 * 60 * 60 * 1000;

function majorityCategory(videos: ChannelVideo[]): CategoryId {
  const counts = new Map<CategoryId, number>();
  for (const video of videos) {
    const id = mapYoutubeCategory(video.categoryId);
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  let best: CategoryId = 'entertainment';
  let bestCount = 0;
  for (const [id, count] of counts) {
    if (count > bestCount) {
      best = id;
      bestCount = count;
    }
  }
  return best;
}

function durationMultiplier(kind: ReturnType<typeof classifyDuration>): number {
  return DURATIONS.find((d) => d.id === kind)?.multiplier ?? 1;
}

function averageViews(videos: ChannelVideo[]): number {
  if (videos.length === 0) return 0;
  return videos.reduce((sum, v) => sum + v.viewCount, 0) / videos.length;
}

function uploadsPerMonthFrom(videos: ChannelVideo[]): number {
  if (videos.length === 0) return 0;
  if (videos.length === 1) return 1;
  const times = videos
    .map((v) => new Date(v.publishedAt).getTime())
    .filter((t) => Number.isFinite(t))
    .sort((a, b) => a - b);
  if (times.length < 2) return videos.length;
  const spanDays = Math.max((times[times.length - 1] - times[0]) / (1000 * 60 * 60 * 24), 1);
  return Math.min(Math.max((videos.length / spanDays) * 30, 0.25), 90);
}

function pickMatured(videos: ChannelVideo[]): ChannelVideo[] {
  const matured = videos.filter((v) => {
    const t = new Date(v.publishedAt).getTime();
    return Number.isFinite(t) && Date.now() - t >= MATURE_AFTER_MS;
  });
  return matured.length > 0 ? matured : videos;
}

function longformMultiplier(videos: ChannelVideo[]): number {
  if (videos.length === 0) return DURATIONS.find((d) => d.id === 'over8')!.multiplier;
  let weighted = 0;
  let total = 0;
  for (const video of videos) {
    const kind = classifyDuration(video.durationSeconds);
    if (kind === 'shorts') continue;
    weighted += durationMultiplier(kind) * video.viewCount;
    total += video.viewCount;
  }
  return total > 0 ? weighted / total : DURATIONS.find((d) => d.id === 'over8')!.multiplier;
}

/**
 * 월간 광고 수익 추정
 *
 * 핵심: (영상 누적 조회 × 월 업로드 수)를 그대로 쓰지 않습니다.
 * 누적 조회는 몇 달에 걸쳐 쌓이므로, 타입별(롱폼/쇼츠)로
 * `성숙 영상 평균 조회 × 월 업로드 × 첫 달 조회 비중`으로 나눕니다.
 */
export function estimateChannelRevenue(
  channel: ChannelDetail,
  videos: ChannelVideo[],
): ChannelEstimate {
  const notes: string[] = [];
  const categoryId = videos.length > 0 ? majorityCategory(videos) : 'entertainment';
  const category = CATEGORIES.find((c) => c.id === categoryId)!;
  const regionId = mapCountryToRegion(channel.country);
  const region = REGIONS.find((r) => r.id === regionId)!;

  const usable = videos.filter((v) => v.viewCount > 0);
  const sampleVideoCount = usable.length;

  const shorts = usable.filter((v) => classifyDuration(v.durationSeconds) === 'shorts');
  const longform = usable.filter((v) => classifyDuration(v.durationSeconds) !== 'shorts');

  const shortsCount = shorts.length;
  const longformCount = longform.length;
  const shortsViews = shorts.reduce((s, v) => s + v.viewCount, 0);
  const longformViews = longform.reduce((s, v) => s + v.viewCount, 0);
  const totalViewsSample = shortsViews + longformViews;

  const longformShare = totalViewsSample > 0 ? longformViews / totalViewsSample : 1;
  const shortsShare = totalViewsSample > 0 ? shortsViews / totalViewsSample : 0;

  const avgLongformViews = averageViews(pickMatured(longform));
  const avgShortsViews = averageViews(pickMatured(shorts));
  const avgViewsPerVideo = averageViews(usable);

  const longformUploadsPerMonth = uploadsPerMonthFrom(longform);
  const shortsUploadsPerMonth = uploadsPerMonthFrom(shorts);
  const uploadsPerMonth = longformUploadsPerMonth + shortsUploadsPerMonth;

  const longMult = longformMultiplier(longform);
  const shortMult = durationMultiplier('shorts');

  // 타입별 월간 "신규 업로드가 첫 달에 만드는 조회"
  let monthlyLongViews =
    avgLongformViews * longformUploadsPerMonth * FIRST_MONTH_CAPTURE.longform;
  let monthlyShortViews =
    avgShortsViews * shortsUploadsPerMonth * FIRST_MONTH_CAPTURE.shorts;

  // 샘플이 비면 채널 전체 페이스로 폴백
  if (sampleVideoCount === 0 && channel.videoCount > 0 && channel.publishedAt) {
    const ageDays = Math.max(
      (Date.now() - new Date(channel.publishedAt).getTime()) / (1000 * 60 * 60 * 24),
      30,
    );
    const monthlyPace = (channel.viewCount / ageDays) * 30;
    monthlyLongViews = monthlyPace * 0.7;
    monthlyShortViews = monthlyPace * 0.3;
    notes.push('최근 영상 샘플이 없어 채널 누적 조회 페이스로 추정했어요');
  }

  const estimatedMonthlyViews = monthlyLongViews + monthlyShortViews;

  const longRpmMid = category.rpmMid * longMult * region.multiplier;
  const longRpmMin = category.rpmMin * longMult * region.multiplier;
  const longRpmMax = category.rpmMax * longMult * region.multiplier;
  const shortRpmMid = category.rpmMid * shortMult * region.multiplier;
  const shortRpmMin = category.rpmMin * shortMult * region.multiplier;
  const shortRpmMax = category.rpmMax * shortMult * region.multiplier;

  const monthlyMidUsd =
    (monthlyLongViews / 1000) * longRpmMid + (monthlyShortViews / 1000) * shortRpmMid;
  const monthlyMinUsd =
    (monthlyLongViews / 1000) * longRpmMin + (monthlyShortViews / 1000) * shortRpmMin;
  const monthlyMaxUsd =
    (monthlyLongViews / 1000) * longRpmMax + (monthlyShortViews / 1000) * shortRpmMax;

  const longformOnlyMidUsd = (monthlyLongViews / 1000) * longRpmMid;

  const effectiveRpmMid =
    estimatedMonthlyViews > 0 ? (monthlyMidUsd / estimatedMonthlyViews) * 1000 : longRpmMid;
  const effectiveRpmMin =
    estimatedMonthlyViews > 0 ? (monthlyMinUsd / estimatedMonthlyViews) * 1000 : longRpmMin;
  const effectiveRpmMax =
    estimatedMonthlyViews > 0 ? (monthlyMaxUsd / estimatedMonthlyViews) * 1000 : longRpmMax;

  // 누적 조회 평생 추정: 미수익화·과거 CPM 차이 할인
  const lifetimeMonetizedRatio = 0.55;
  const blendRpmMid =
    longformShare * longRpmMid + shortsShare * shortRpmMid || longRpmMid;
  const blendRpmMin =
    longformShare * longRpmMin + shortsShare * shortRpmMin || longRpmMin;
  const blendRpmMax =
    longformShare * longRpmMax + shortsShare * shortRpmMax || longRpmMax;

  const lifetimeMidUsd = (channel.viewCount / 1000) * blendRpmMid * lifetimeMonetizedRatio;
  const lifetimeMinUsd = (channel.viewCount / 1000) * blendRpmMin * lifetimeMonetizedRatio;
  const lifetimeMaxUsd = (channel.viewCount / 1000) * blendRpmMax * lifetimeMonetizedRatio;

  const perVideoMidKrw =
    ((avgLongformViews || avgViewsPerVideo) / 1000) * longRpmMid * USD_TO_KRW;

  let confidence: ChannelEstimate['confidence'] = 'medium';
  if (sampleVideoCount >= 15 && channel.subscriberCount >= 1000) confidence = 'high';
  if (sampleVideoCount < 5 || channel.subscriberCount < 1000) {
    confidence = 'low';
    notes.push('샘플 영상 또는 구독자가 적어 추정 편차가 커요');
  }
  if (shortsShare > 0.6) {
    notes.push(
      `최근 샘플 조회 중 쇼츠 비중 ${Math.round(shortsShare * 100)}% · 쇼츠는 RPM이 낮아 전체 평균을 깎아요`,
    );
  }
  if (!channel.country) {
    notes.push('채널 국가 정보가 없어 시청 지역을 혼합으로 가정했어요');
  }

  notes.push(
    `${category.label} + ${region.label} 기준`,
    `롱폼 월≈${Math.round(monthlyLongViews).toLocaleString('ko-KR')}회 · 쇼츠 월≈${Math.round(monthlyShortViews).toLocaleString('ko-KR')}회`,
    `업로드/월 롱폼 ${longformUploadsPerMonth.toFixed(1)} · 쇼츠 ${shortsUploadsPerMonth.toFixed(1)}`,
    '누적 조회≠월간 조회라서 첫 달 조회 비중으로 환산했어요',
    '광고 수익만 포함 (협찬·멤버십·슈퍼챗 제외)',
  );

  return {
    categoryId,
    categoryLabel: category.label,
    regionId,
    regionLabel: region.label,
    sampleVideoCount,
    longformCount,
    shortsCount,
    avgViewsPerVideo,
    avgLongformViews,
    avgShortsViews,
    uploadsPerMonth,
    longformUploadsPerMonth,
    shortsUploadsPerMonth,
    estimatedMonthlyViews,
    longformShare,
    shortsShare,
    effectiveRpmMid,
    effectiveRpmMin,
    effectiveRpmMax,
    monthlyMidUsd,
    monthlyMinUsd,
    monthlyMaxUsd,
    monthlyMidKrw: monthlyMidUsd * USD_TO_KRW,
    monthlyMinKrw: monthlyMinUsd * USD_TO_KRW,
    monthlyMaxKrw: monthlyMaxUsd * USD_TO_KRW,
    longformOnlyMidKrw: longformOnlyMidUsd * USD_TO_KRW,
    lifetimeMidUsd,
    lifetimeMinUsd,
    lifetimeMaxUsd,
    lifetimeMidKrw: lifetimeMidUsd * USD_TO_KRW,
    lifetimeMinKrw: lifetimeMinUsd * USD_TO_KRW,
    lifetimeMaxKrw: lifetimeMaxUsd * USD_TO_KRW,
    perVideoMidKrw,
    confidence,
    notes,
  };
}
