import { useState } from 'react';
import { SegmentedControl, Top } from '@toss/tds-mobile';
import { ChannelLookup } from './screens/ChannelLookup';
import { WhatIfCalculator } from './screens/WhatIfCalculator';
import './App.css';

type TabId = 'channel' | 'whatif';

function App() {
  const [tab, setTab] = useState<TabId>('channel');

  return (
    <div className="app">
      <div className="tab-bar">
        <SegmentedControl
          value={tab}
          onChange={(v) => setTab(v as TabId)}
          size="large"
        >
          <SegmentedControl.Item value="channel">유튜버 조회</SegmentedControl.Item>
          <SegmentedControl.Item value="whatif">가상 계산</SegmentedControl.Item>
        </SegmentedControl>
      </div>

      {tab === 'channel' ? (
        <ChannelLookup />
      ) : (
        <>
          <Top
            title={<Top.TitleParagraph size={22}>가상 수익 계산</Top.TitleParagraph>}
            subtitleBottom={
              <Top.SubtitleParagraph size={15} color="#4E5968">
                조회수·카테고리를 직접 넣어 목표 수익을 가늠해요
              </Top.SubtitleParagraph>
            }
          />
          <WhatIfCalculator />
        </>
      )}
    </div>
  );
}

export default App;
