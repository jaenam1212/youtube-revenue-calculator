import { useMemo, useState } from 'react';
import {
  BottomSheet,
  Button,
  Chip,
  ChipItem,
  List,
  ListHeader,
  ListRow,
  Paragraph,
  SegmentedControl,
  TextField,
  useBottomSheet,
} from '@toss/tds-mobile';
import {
  calculateRevenue,
  formatKrw,
  formatNumberInput,
  formatUsd,
  parseNumberInput,
} from '../lib/calculate';
import {
  CATEGORIES,
  DURATIONS,
  REGIONS,
  USD_TO_KRW,
  type CategoryId,
  type DurationId,
  type RegionId,
} from '../lib/categories';

export function WhatIfCalculator() {
  const [viewsRaw, setViewsRaw] = useState('100000');
  const [subsRaw, setSubsRaw] = useState('');
  const [categoryId, setCategoryId] = useState<CategoryId>('tech');
  const [durationId, setDurationId] = useState<DurationId>('over8');
  const [regionId, setRegionId] = useState<RegionId>('kr');
  const [showBasis, setShowBasis] = useState(false);
  const categorySheet = useBottomSheet();

  const views = parseNumberInput(viewsRaw);
  const subscribers = parseNumberInput(subsRaw);
  const selectedCategory = CATEGORIES.find((c) => c.id === categoryId)!;

  const result = useMemo(
    () =>
      calculateRevenue({
        views,
        categoryId,
        durationId,
        regionId,
        subscribers: subscribers || undefined,
      }),
    [views, categoryId, durationId, regionId, subscribers],
  );

  const openCategorySheet = () => {
    categorySheet.open({
      header: <BottomSheet.Header>카테고리 선택</BottomSheet.Header>,
      children: (
        <BottomSheet.Select
          value={categoryId}
          options={CATEGORIES.map((c) => ({
            name: `${c.label} · $${c.rpmMin}~$${c.rpmMax}`,
            value: c.id,
          }))}
          onChange={(e) => {
            setCategoryId(e.target.value as CategoryId);
            categorySheet.close();
          }}
        />
      ),
    });
  };

  return (
    <div className="panel">
      <section className="result-card soft" aria-live="polite">
        {result ? (
          <>
            <p className="result-label">이 조회수라면 광고 수익</p>
            <p className="result-main">{formatKrw(result.midKrw)}</p>
            <p className="result-range">
              {formatKrw(result.minKrw)} ~ {formatKrw(result.maxKrw)}
            </p>
            <p className="result-usd">
              약 {formatUsd(result.minUsd)} ~ {formatUsd(result.maxUsd)}
            </p>
          </>
        ) : (
          <>
            <p className="result-label">예상 광고 수익</p>
            <p className="result-main muted">조회수를 입력해 주세요</p>
          </>
        )}
      </section>

      <div className="field-block">
        <TextField.Clearable
          variant="box"
          label="조회수"
          labelOption="sustain"
          inputMode="numeric"
          value={formatNumberInput(views)}
          placeholder="예: 100,000"
          onChange={(e) => setViewsRaw(e.target.value)}
          onClear={() => setViewsRaw('')}
          suffix="회"
        />
      </div>

      <div className="field-block">
        <TextField.Clearable
          variant="box"
          label="구독자 수 (선택)"
          labelOption="sustain"
          inputMode="numeric"
          value={formatNumberInput(subscribers)}
          placeholder="신뢰도 보정에만 사용"
          onChange={(e) => setSubsRaw(e.target.value)}
          onClear={() => setSubsRaw('')}
          suffix="명"
        />
      </div>

      <ListHeader
        title={
          <ListHeader.TitleParagraph color="#191F28" fontWeight="bold" typography="t5">
            카테고리
          </ListHeader.TitleParagraph>
        }
        description={
          <ListHeader.DescriptionParagraph>
            {selectedCategory.description}
          </ListHeader.DescriptionParagraph>
        }
      />
      <div className="chip-wrap">
        <Chip>
          {CATEGORIES.map((c) => (
            <ChipItem
              key={c.id}
              selected={c.id === categoryId}
              onClick={() => setCategoryId(c.id)}
            >
              {c.label}
            </ChipItem>
          ))}
        </Chip>
      </div>
      <div className="category-trigger">
        <Button size="medium" variant="weak" onClick={openCategorySheet}>
          RPM 구간 자세히 보기
        </Button>
      </div>

      <ListHeader
        title={
          <ListHeader.TitleParagraph color="#191F28" fontWeight="bold" typography="t5">
            영상 길이
          </ListHeader.TitleParagraph>
        }
      />
      <div className="control-pad">
        <SegmentedControl
          value={durationId}
          onChange={(v) => setDurationId(v as DurationId)}
          size="large"
        >
          {DURATIONS.map((d) => (
            <SegmentedControl.Item key={d.id} value={d.id}>
              {d.label}
            </SegmentedControl.Item>
          ))}
        </SegmentedControl>
      </div>

      <ListHeader
        title={
          <ListHeader.TitleParagraph color="#191F28" fontWeight="bold" typography="t5">
            주요 시청 국가
          </ListHeader.TitleParagraph>
        }
      />
      <div className="control-pad">
        <SegmentedControl
          value={regionId}
          onChange={(v) => setRegionId(v as RegionId)}
          size="large"
        >
          {REGIONS.map((r) => (
            <SegmentedControl.Item key={r.id} value={r.id}>
              {r.label}
            </SegmentedControl.Item>
          ))}
        </SegmentedControl>
      </div>

      {result && (
        <>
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
                      bottom={`$${result.effectiveRpmMin.toFixed(2)} ~ $${result.effectiveRpmMax.toFixed(2)} / 1,000회`}
                      bottomProps={{ color: '#191F28', typography: 't5', fontWeight: 'semibold' }}
                    />
                  }
                />
                <ListRow
                  contents={
                    <ListRow.Texts
                      type="2RowTypeA"
                      top="환율"
                      topProps={{ color: '#8B95A1', typography: 't7' }}
                      bottom={`1 USD ≈ ${USD_TO_KRW.toLocaleString('ko-KR')}원`}
                      bottomProps={{ color: '#191F28', typography: 't5', fontWeight: 'semibold' }}
                    />
                  }
                />
                {result.notes.map((note) => (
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
          아직 채널이 없을 때, 목표 조회수로 수익을 가늠해 보는 보조 기능이에요.
        </Paragraph.Text>
      </footer>
    </div>
  );
}
