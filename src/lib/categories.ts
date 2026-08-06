/**
 * RPM(Revenue Per Mille) = 크리에이터가 조회수 1,000회당 실제로 받는 광고 수익.
 * 벤치마크는 롱폼·광고주 CPM 공개 자료(VidIQ, TubeAnalytics, MilX 등)를 종합한 추정값입니다.
 * YouTube는 광고비의 약 55%를 크리에이터에게 지급합니다.
 */

export type CategoryId =
  | 'finance'
  | 'business'
  | 'tech'
  | 'education'
  | 'health'
  | 'food'
  | 'gaming'
  | 'entertainment';

export type DurationId = 'shorts' | 'under8' | 'over8';
export type RegionId = 'kr' | 'mixed' | 'tier1';

export interface Category {
  id: CategoryId;
  label: string;
  description: string;
  /** USD / 1,000 views (롱폼·Tier1 시청자 기준 중간값) */
  rpmMid: number;
  rpmMin: number;
  rpmMax: number;
}

export const CATEGORIES: Category[] = [
  {
    id: 'finance',
    label: '금융·투자',
    description: '재테크, 보험, 주식 등 광고 단가 최상위',
    rpmMid: 14,
    rpmMin: 8,
    rpmMax: 25,
  },
  {
    id: 'business',
    label: '비즈니스',
    description: '마케팅, 창업, SaaS 리뷰',
    rpmMid: 9,
    rpmMin: 5,
    rpmMax: 15,
  },
  {
    id: 'tech',
    label: '테크·리뷰',
    description: '가전, 소프트웨어, IT 리뷰',
    rpmMid: 7,
    rpmMin: 4,
    rpmMax: 12,
  },
  {
    id: 'education',
    label: '교육·튜토리얼',
    description: '강의, 스킬, 하우투',
    rpmMid: 5,
    rpmMin: 3,
    rpmMax: 8,
  },
  {
    id: 'health',
    label: '헬스·뷰티',
    description: '운동, 건강, 뷰티',
    rpmMid: 4,
    rpmMin: 2,
    rpmMax: 7,
  },
  {
    id: 'food',
    label: '음식·요리',
    description: '레시피, 먹방(광고 제외)',
    rpmMid: 4,
    rpmMin: 2.5,
    rpmMax: 7,
  },
  {
    id: 'gaming',
    label: '게임',
    description: '조회는 많지만 광고 단가는 낮은 편',
    rpmMid: 2.5,
    rpmMin: 0.8,
    rpmMax: 4,
  },
  {
    id: 'entertainment',
    label: '엔터·브이로그',
    description: '예능, 일상, 코미디',
    rpmMid: 2,
    rpmMin: 0.5,
    rpmMax: 3.5,
  },
];

export const DURATIONS: { id: DurationId; label: string; hint: string; multiplier: number }[] = [
  {
    id: 'shorts',
    label: '쇼츠',
    hint: 'Shorts는 롱폼 대비 RPM이 크게 낮아요',
    multiplier: 0.08,
  },
  {
    id: 'under8',
    label: '8분 미만',
    hint: '프리롤 위주',
    multiplier: 1,
  },
  {
    id: 'over8',
    label: '8분 이상',
    hint: '미드롤 광고 슬롯이 열려 RPM이 올라가요',
    multiplier: 1.35,
  },
];

export const REGIONS: { id: RegionId; label: string; hint: string; multiplier: number }[] = [
  {
    id: 'kr',
    label: '한국 중심',
    hint: '국내 시청자 비중이 높을 때',
    multiplier: 0.45,
  },
  {
    id: 'mixed',
    label: '혼합',
    hint: '한국 + 해외가 섞인 경우',
    multiplier: 0.7,
  },
  {
    id: 'tier1',
    label: '미국·영어권',
    hint: 'US/UK/AU 등 Tier1 광고 시장',
    multiplier: 1,
  },
];

/** 참고용 환율 (고정). 실제 정산 환율과 다를 수 있어요. */
export const USD_TO_KRW = 1380;
