import {
  CATEGORIES,
  DURATIONS,
  REGIONS,
  USD_TO_KRW,
  type CategoryId,
  type DurationId,
  type RegionId,
} from './categories';

export interface CalculatorInput {
  views: number;
  categoryId: CategoryId;
  durationId: DurationId;
  regionId: RegionId;
  subscribers?: number;
}

export interface CalculatorResult {
  midUsd: number;
  minUsd: number;
  maxUsd: number;
  midKrw: number;
  minKrw: number;
  maxKrw: number;
  effectiveRpmMid: number;
  effectiveRpmMin: number;
  effectiveRpmMax: number;
  categoryLabel: string;
  durationLabel: string;
  regionLabel: string;
  confidence: 'high' | 'medium' | 'low';
  notes: string[];
}

function clampViews(views: number): number {
  if (!Number.isFinite(views) || views < 0) return 0;
  return Math.min(views, 10_000_000_000);
}

export function calculateRevenue(input: CalculatorInput): CalculatorResult | null {
  const views = clampViews(input.views);
  if (views <= 0) return null;

  const category = CATEGORIES.find((c) => c.id === input.categoryId);
  const duration = DURATIONS.find((d) => d.id === input.durationId);
  const region = REGIONS.find((r) => r.id === input.regionId);
  if (!category || !duration || !region) return null;

  const factor = duration.multiplier * region.multiplier;
  const effectiveRpmMid = category.rpmMid * factor;
  const effectiveRpmMin = category.rpmMin * factor;
  const effectiveRpmMax = category.rpmMax * factor;

  const units = views / 1000;
  const midUsd = units * effectiveRpmMid;
  const minUsd = units * effectiveRpmMin;
  const maxUsd = units * effectiveRpmMax;

  const notes: string[] = [
    `${category.label} RPM 기준 $${category.rpmMin}~$${category.rpmMax}`,
    `${duration.label} 보정 ×${duration.multiplier}`,
    `${region.label} 보정 ×${region.multiplier}`,
    '광고 수익만 포함 (슈퍼챗·멤버십·협찬 제외)',
  ];

  let confidence: CalculatorResult['confidence'] = 'medium';
  const subscribers = input.subscribers ?? 0;
  if (subscribers > 0) {
    const viewsPerSub = views / subscribers;
    if (viewsPerSub < 0.05) {
      confidence = 'low';
      notes.push('구독자 대비 조회수가 낮아 추정 신뢰도가 낮아요');
    } else if (viewsPerSub > 50) {
      confidence = 'medium';
      notes.push('바이럴성 조회일 수 있어 단발 수익에 가깝게 보세요');
    } else {
      confidence = 'high';
    }
  }

  if (duration.id === 'shorts') {
    notes.push('Shorts RPM은 채널·지역에 따라 편차가 커요');
  }

  return {
    midUsd,
    minUsd,
    maxUsd,
    midKrw: midUsd * USD_TO_KRW,
    minKrw: minUsd * USD_TO_KRW,
    maxKrw: maxUsd * USD_TO_KRW,
    effectiveRpmMid,
    effectiveRpmMin,
    effectiveRpmMax,
    categoryLabel: category.label,
    durationLabel: duration.label,
    regionLabel: region.label,
    confidence,
    notes,
  };
}

export function formatKrw(value: number): string {
  if (value < 1000) return `${Math.round(value).toLocaleString('ko-KR')}원`;
  if (value < 100_000_000) {
    return `${Math.round(value).toLocaleString('ko-KR')}원`;
  }
  const eok = value / 100_000_000;
  return `${eok.toFixed(eok >= 10 ? 0 : 1)}억원`;
}

export function formatUsd(value: number): string {
  if (value < 1) return `$${value.toFixed(2)}`;
  if (value < 1000) return `$${value.toFixed(0)}`;
  return `$${Math.round(value).toLocaleString('en-US')}`;
}

export function parseNumberInput(raw: string): number {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return 0;
  return Number(digits);
}

export function formatNumberInput(value: number): string {
  if (!value) return '';
  return value.toLocaleString('ko-KR');
}
