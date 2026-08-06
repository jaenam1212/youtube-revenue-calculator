import { useEffect, useRef, useState } from 'react';
import {
  Button,
  List,
  ListHeader,
  ListRow,
  Paragraph,
  TextField,
  Top,
} from '@toss/tds-mobile';
import { estimateChannelRevenue, type ChannelEstimate } from '../lib/channelEstimate';
import { formatKrw, formatUsd } from '../lib/calculate';
import {
  fetchRecentVideos,
  getChannelById,
  hasYoutubeApiKey,
  searchChannels,
  YoutubeApiError,
  type ChannelDetail,
  type ChannelSearchItem,
} from '../lib/youtubeApi';
import { APP_COPY } from '../brand/copy';

type LoadState = 'idle' | 'searching' | 'loading' | 'done' | 'error';

function formatSubs(count: number): string {
  if (count <= 0) return '구독자 비공개';
  if (count >= 100_000_000) return `구독자 ${(count / 100_000_000).toFixed(1)}억`;
  if (count >= 10_000) return `구독자 ${(count / 10_000).toFixed(count >= 100_000 ? 0 : 1)}만`;
  return `구독자 ${count.toLocaleString('ko-KR')}`;
}

export function ChannelLookup() {
  const [query, setQuery] = useState('');
  const [state, setState] = useState<LoadState>('idle');
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<ChannelSearchItem[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [channel, setChannel] = useState<ChannelDetail | null>(null);
  const [estimate, setEstimate] = useState<ChannelEstimate | null>(null);
  const [showBasis, setShowBasis] = useState(false);
  const apiReady = hasYoutubeApiKey();
  const searchSeq = useRef(0);
  const debounceRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, []);

  const clearResults = () => {
    setChannel(null);
    setEstimate(null);
    setShowBasis(false);
  };

  const runSearch = async (raw: string) => {
    const q = raw.trim();
    if (!q) {
      setSuggestions([]);
      setShowSuggestions(false);
      setState('idle');
      return;
    }
    if (!apiReady) {
      setError('YouTube API 키가 필요해요. .env에 VITE_YOUTUBE_API_KEY를 설정해 주세요.');
      setState('error');
      return;
    }

    const seq = ++searchSeq.current;
    setState('searching');
    setError(null);

    try {
      const results = await searchChannels(q, 8);
      if (seq !== searchSeq.current) return;
      setSuggestions(results);
      setShowSuggestions(true);
      setState(results.length ? 'idle' : 'error');
      if (!results.length) {
        setError('검색 결과가 없어요. 다른 키워드로 시도해 보세요.');
      }
    } catch (err) {
      if (seq !== searchSeq.current) return;
      const message =
        err instanceof YoutubeApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : '검색 중 오류가 났어요.';
      setSuggestions([]);
      setShowSuggestions(false);
      setError(message);
      setState('error');
    }
  };

  const onQueryChange = (value: string) => {
    setQuery(value);
    clearResults();
    setError(null);
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => {
      void runSearch(value);
    }, 350);
  };

  const onClearQuery = () => {
    setQuery('');
    setSuggestions([]);
    setShowSuggestions(false);
    clearResults();
    setError(null);
    setState('idle');
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
  };

  const loadChannel = async (item: ChannelSearchItem) => {
    if (!apiReady) return;
    setShowSuggestions(false);
    setQuery(item.customUrl ? item.customUrl : item.title);
    setState('loading');
    setError(null);
    setShowBasis(false);

    try {
      const detail = await getChannelById(item.id);
      const videos = await fetchRecentVideos(detail.uploadsPlaylistId, 30);
      const nextEstimate = estimateChannelRevenue(detail, videos);
      setChannel(detail);
      setEstimate(nextEstimate);
      setState('done');
    } catch (err) {
      const message =
        err instanceof YoutubeApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : '조회 중 오류가 났어요.';
      setChannel(null);
      setEstimate(null);
      setError(message);
      setState('error');
    }
  };

  const confidenceLabel =
    estimate?.confidence === 'high'
      ? '신뢰도 높음'
      : estimate?.confidence === 'low'
        ? '참고용으로만'
        : '일반적인 추정';

  return (
    <div className="panel">
      <Top
        title={<Top.TitleParagraph size={22}>{APP_COPY.displayName}</Top.TitleParagraph>}
        subtitleBottom={
          <Top.SubtitleParagraph size={15} color="#4E5968">
            {APP_COPY.subtitle}
          </Top.SubtitleParagraph>
        }
      />

      {!apiReady && (
        <div className="notice">
          <Paragraph.Text typography="t6" color="#4E5968">
            `.env` 파일에 `VITE_YOUTUBE_API_KEY`를 넣고 개발 서버를 다시 실행해 주세요.
            Google Cloud에서 YouTube Data API v3를 활성화한 키면 됩니다.
          </Paragraph.Text>
        </div>
      )}

      <div className="field-block">
        <TextField.Clearable
          variant="box"
          label="유튜버 검색"
          labelOption="sustain"
          value={query}
          placeholder="예: 침착맨, @chimchakman_official"
          onChange={(e) => onQueryChange(e.target.value)}
          onClear={onClearQuery}
          onFocus={() => {
            if (suggestions.length > 0) setShowSuggestions(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              if (debounceRef.current) window.clearTimeout(debounceRef.current);
              void runSearch(query);
            }
          }}
          help={
            state === 'searching'
              ? '채널 검색 중…'
              : '입력하면 후보가 나오고, 원하는 채널을 골라 주세요'
          }
        />
      </div>

      {showSuggestions && suggestions.length > 0 && (
        <div className="suggest-panel">
          <ListHeader
            title={
              <ListHeader.TitleParagraph color="#191F28" fontWeight="bold" typography="t5">
                채널 선택
              </ListHeader.TitleParagraph>
            }
            description={
              <ListHeader.DescriptionParagraph>
                구독자 많은 순 · {suggestions.length}개
              </ListHeader.DescriptionParagraph>
            }
          />
          <List>
            {suggestions.map((item) => (
              <ListRow
                key={item.id}
                onClick={() => void loadChannel(item)}
                left={
                  item.thumbnailUrl ? (
                    <img className="suggest-thumb" src={item.thumbnailUrl} alt="" />
                  ) : (
                    <div className="suggest-thumb placeholder" />
                  )
                }
                contents={
                  <ListRow.Texts
                    type="2RowTypeA"
                    top={item.title}
                    topProps={{ color: '#191F28', typography: 't5', fontWeight: 'bold' }}
                    bottom={`${item.customUrl ? `${item.customUrl} · ` : ''}${formatSubs(item.subscriberCount)}`}
                    bottomProps={{ color: '#8B95A1', typography: 't7' }}
                  />
                }
                verticalPadding="small"
              />
            ))}
          </List>
        </div>
      )}

      {state === 'loading' && (
        <div className="notice">
          <Paragraph.Text typography="t6" color="#4E5968">
            채널 통계와 최근 영상을 불러오는 중…
          </Paragraph.Text>
        </div>
      )}

      {error && (
        <div className="error-box">
          <Paragraph.Text typography="t6" color="#f04452">
            {error}
          </Paragraph.Text>
        </div>
      )}

      {!showSuggestions && suggestions.length > 0 && state !== 'loading' && state !== 'done' && (
        <div className="search-action">
          <Button size="medium" variant="weak" display="block" onClick={() => setShowSuggestions(true)}>
            검색 결과 다시 보기
          </Button>
        </div>
      )}

      {channel && estimate && state === 'done' && (
        <>
          <div className="channel-card">
            {channel.thumbnailUrl ? (
              <img
                className="channel-thumb"
                src={channel.thumbnailUrl}
                alt=""
                width={56}
                height={56}
              />
            ) : (
              <div className="channel-thumb placeholder" />
            )}
            <div className="channel-meta">
              <p className="channel-title">{channel.title}</p>
              <p className="channel-sub">
                {channel.customUrl ? `${channel.customUrl} · ` : ''}
                {formatSubs(channel.subscriberCount)}
                {channel.country ? ` · ${channel.country}` : ''}
              </p>
            </div>
          </div>

          <div className="search-action">
            <Button
              size="medium"
              variant="weak"
              display="block"
              onClick={() => {
                clearResults();
                setShowSuggestions(true);
                setState('idle');
              }}
            >
              다른 채널 선택
            </Button>
          </div>

          <section className="result-card" aria-live="polite">
            <p className="result-label">예상 월 광고 수익</p>
            <p className="result-main">{formatKrw(estimate.monthlyMidKrw)}</p>
            <p className="result-range">
              {formatKrw(estimate.monthlyMinKrw)} ~ {formatKrw(estimate.monthlyMaxKrw)}
            </p>
            <p className="result-usd">
              약 {formatUsd(estimate.monthlyMinUsd)} ~ {formatUsd(estimate.monthlyMaxUsd)}
              <span className="result-dot">·</span>
              {confidenceLabel}
            </p>
          </section>

          <ListHeader
            title={
              <ListHeader.TitleParagraph color="#191F28" fontWeight="bold" typography="t5">
                채널 요약
              </ListHeader.TitleParagraph>
            }
          />
          <div className="basis-list">
            <List>
              <ListRow
                contents={
                  <ListRow.Texts
                    type="2RowTypeA"
                    top="누적 조회 기준 추정"
                    topProps={{ color: '#8B95A1', typography: 't7' }}
                    bottom={`${formatKrw(estimate.lifetimeMidKrw)} (${formatKrw(estimate.lifetimeMinKrw)} ~ ${formatKrw(estimate.lifetimeMaxKrw)})`}
                    bottomProps={{ color: '#191F28', typography: 't5', fontWeight: 'semibold' }}
                  />
                }
              />
              <ListRow
                contents={
                  <ListRow.Texts
                    type="2RowTypeA"
                    top="롱폼만 (참고)"
                    topProps={{ color: '#8B95A1', typography: 't7' }}
                    bottom={formatKrw(estimate.longformOnlyMidKrw)}
                    bottomProps={{ color: '#191F28', typography: 't5', fontWeight: 'semibold' }}
                  />
                }
              />
              <ListRow
                contents={
                  <ListRow.Texts
                    type="2RowTypeA"
                    top="영상 1개당 평균 (롱폼)"
                    topProps={{ color: '#8B95A1', typography: 't7' }}
                    bottom={formatKrw(estimate.perVideoMidKrw)}
                    bottomProps={{ color: '#191F28', typography: 't5', fontWeight: 'semibold' }}
                  />
                }
              />
              <ListRow
                contents={
                  <ListRow.Texts
                    type="2RowTypeA"
                    top="추정 카테고리 / 지역"
                    topProps={{ color: '#8B95A1', typography: 't7' }}
                    bottom={`${estimate.categoryLabel} · ${estimate.regionLabel}`}
                    bottomProps={{ color: '#191F28', typography: 't5', fontWeight: 'semibold' }}
                  />
                }
              />
              <ListRow
                contents={
                  <ListRow.Texts
                    type="2RowTypeA"
                    top="최근 샘플"
                    topProps={{ color: '#8B95A1', typography: 't7' }}
                    bottom={`롱폼 ${estimate.longformCount} · 쇼츠 ${estimate.shortsCount} · 업로드/월 L${estimate.longformUploadsPerMonth.toFixed(0)}/S${estimate.shortsUploadsPerMonth.toFixed(0)}`}
                    bottomProps={{ color: '#191F28', typography: 't5', fontWeight: 'semibold' }}
                  />
                }
              />
              <ListRow
                contents={
                  <ListRow.Texts
                    type="2RowTypeA"
                    top="월간 추정 조회"
                    topProps={{ color: '#8B95A1', typography: 't7' }}
                    bottom={`${Math.round(estimate.estimatedMonthlyViews).toLocaleString('ko-KR')}회`}
                    bottomProps={{ color: '#191F28', typography: 't5', fontWeight: 'semibold' }}
                  />
                }
              />
              <ListRow
                contents={
                  <ListRow.Texts
                    type="2RowTypeA"
                    top="채널 누적"
                    topProps={{ color: '#8B95A1', typography: 't7' }}
                    bottom={`조회 ${channel.viewCount.toLocaleString('ko-KR')} · 영상 ${channel.videoCount.toLocaleString('ko-KR')}`}
                    bottomProps={{ color: '#191F28', typography: 't5', fontWeight: 'semibold' }}
                  />
                }
              />
            </List>
          </div>

          <button type="button" className="basis-toggle" onClick={() => setShowBasis((v) => !v)}>
            {showBasis ? '계산 근거 닫기' : '계산 근거 보기'}
          </button>
          {showBasis && (
            <div className="basis-list">
              <List>
                <ListRow
                  contents={
                    <ListRow.Texts
                      type="2RowTypeA"
                      top="적용 RPM"
                      topProps={{ color: '#8B95A1', typography: 't7' }}
                      bottom={`$${estimate.effectiveRpmMin.toFixed(2)} ~ $${estimate.effectiveRpmMax.toFixed(2)} / 1,000회`}
                      bottomProps={{ color: '#191F28', typography: 't5', fontWeight: 'semibold' }}
                    />
                  }
                />
                {estimate.notes.map((note) => (
                  <ListRow
                    key={note}
                    contents={
                      <ListRow.Texts
                        type="1RowTypeB"
                        top={note}
                        topProps={{ color: '#4E5968', typography: 't6' }}
                      />
                    }
                  />
                ))}
              </List>
            </div>
          )}
        </>
      )}

      <footer className="footer">
        <Paragraph.Text typography="t7" color="#8B95A1">
          YouTube Data API의 공개 통계와 RPM 벤치마크로 추정해요. Studio 실수익·협찬과는 다를 수
          있어요.
        </Paragraph.Text>
      </footer>
    </div>
  );
}
