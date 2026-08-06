# 유튜버 추정수익 계산기

> 내가 좋아하는 유튜버 얼마벌까?

토스 미니앱(Apps in Toss) + 독립 웹 배포용 Vite React 앱입니다.

- **영어 앱 이름:** `youtube-revenue-calculator`
- **한국어 앱 이름:** 유튜버 추정수익 계산기
- **부제:** 내가 좋아하는 유튜버 얼마벌까?

콘솔 상세 설명은 `src/brand/copy.ts`를 참고하세요.

**메인:** 유튜버 검색 → 최근 영상 기반 월 광고 수익 추정  
**보조:** 조회수 직접 입력 가상 계산

## 실행

```bash
cp .env.example .env
# .env에 VITE_YOUTUBE_API_KEY 입력

pnpm install
pnpm dev
```

브라우저에서 `http://localhost:5173` 으로 확인합니다.

### API 키

1. [Google Cloud Console](https://console.cloud.google.com/)에서 프로젝트 생성
2. **YouTube Data API v3** 활성화
3. API 키 발급 후 `.env`의 `VITE_YOUTUBE_API_KEY`에 넣기

## 미니앱 빌드 / 배포

1. [앱인토스 콘솔](https://developers-apps-in-toss.toss.im/)에 앱 등록
2. `apps-in-toss.config.ts`의 `appName`을 콘솔과 동일하게 수정
3. `pnpm build` → `.ait` 번들 생성
4. `pnpm deploy` 또는 콘솔에 업로드

샌드박스 테스트: `intoss://youtube-revenue-calculator`

## 웹만 빌드

```bash
pnpm build:web
```

## 계산 모델

### 유튜버 조회
- YouTube Data API로 채널 통계 + 최근 업로드 샘플 수집
- 카테고리·Shorts/롱폼 비중·국가로 RPM 가중
- `월 수익 ≈ (영상당 평균 조회 × 월 업로드 수) / 1000 × 적용 RPM`

### 가상 계산
`조회수 / 1000 × 카테고리 RPM × 길이 보정 × 국가 보정`
