import { useState } from 'react';
import { View } from 'react-native';

import type { Entry } from '@/domain/entry';
import { intakeBreakdown, intakeWindow, type Share } from '@/domain/intakeBreakdown';
import { useToday } from '@/lifecycle/useToday';
import { useEntriesBetween } from '@/storage/useEntriesBetween';
import type { Reading } from '@/storage/useReading';

import { CardHeading, HEADING_ICON } from './CardHeading';
import { FIGURE_SET } from './figureSet';
import { Segments } from './Segments';
import { ShowAll } from './ShowAll';
import {
  grams,
  percent,
  spokenGrams,
  spokenKcal,
  spokenPercent,
  talliedKcal,
  whole,
} from './figures';
import { Text } from './Text';
import { Unreadable } from './Unreadable';

/** A share's name and percent, then its kcal, its protein where stated, and whether it is estimated. */
function ShareRow({ share }: { share: Share }) {
  const { name, calories, protein, estimated } = share;
  const shown = [
    talliedKcal(calories),
    protein === undefined ? undefined : `${grams(protein)} protein`,
    estimated ? 'estimate' : undefined,
  ];
  const spoken = [
    name,
    share.percent === undefined ? undefined : spokenPercent(share.percent),
    spokenKcal(calories),
    protein === undefined ? undefined : `${spokenGrams(protein)} protein`,
    estimated ? 'estimate' : undefined,
  ];
  return (
    <View accessible accessibilityLabel={spoken.filter(Boolean).join(', ')} className="gap-1 py-1">
      <View className="flex-row flex-wrap items-baseline justify-between gap-x-grid-2">
        <Text className="min-w-name shrink font-language text-body text-ink">{name}</Text>
        {share.percent === undefined ? null : (
          <Text className={`text-body ${FIGURE_SET[estimated ? 'estimated' : 'weighed']}`}>
            {percent(share.percent)}
          </Text>
        )}
      </View>
      {/* As long as its share of the largest, in ink: food has no colour in Trim. None at 0 kcal. */}
      {share.ofLargest === undefined ? null : (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: whole(share.ofLargest * 100) }}
          className="h-grid-1 overflow-hidden rounded-full bg-line"
        >
          <View
            className="h-full rounded-full bg-ink"
            style={{ width: `${share.ofLargest * 100}%` }}
          />
        </View>
      )}
      <Text className="font-language text-label text-ink-mid">
        {shown.filter(Boolean).join(' · ')}
      </Text>
    </View>
  );
}

/** The shares shown before *Show all*. */
const SHOWN = 8;

const WINDOWS = [
  { label: 'Today', value: 'today' },
  { label: 'Last 7 days', value: 'week' },
] as const;

type Window = (typeof WINDOWS)[number]['value'];

/** Progress's *What you're eating*: the Intake Breakdown (DESIGN.md, *What you're eating*). */
export function IntakeBreakdown() {
  const [window, setWindow] = useState<Window>('week');
  const { from, to, days } = intakeWindow(useToday(), window);
  const { entries, readAgain } = useEntriesBetween(from, to);
  return (
    <BreakdownCard
      entries={entries}
      window={window}
      days={days}
      onWindow={setWindow}
      onRetry={() => void readAgain()}
    />
  );
}

/** The card itself, over the window's Entries as read: the design page draws it from a specimen. */
export function BreakdownCard({
  entries,
  window,
  days,
  onWindow,
  onRetry,
}: {
  entries: Reading<Entry & { name: string }>;
  window: Window;
  /** The days the window is over. */
  days: number;
  onWindow: (window: Window) => void;
  onRetry: () => void;
}) {
  const [all, setAll] = useState(false);
  // Unread or unreadable claims nothing: no figure, and no share.
  const breakdown = Array.isArray(entries) ? intakeBreakdown(entries) : undefined;
  return (
    <View className="gap-grid-1 rounded-card bg-surface p-grid-2">
      <View className="flex-row flex-wrap items-center justify-between gap-x-grid-2">
        <CardHeading title="What you’re eating" icon={HEADING_ICON.breakdown} />
        {breakdown === undefined ? null : (
          <Text className={`text-body ${FIGURE_SET.weighed}`}>
            {talliedKcal(breakdown.calories)}
          </Text>
        )}
      </View>
      <Segments
        label="Over"
        options={WINDOWS}
        value={window}
        onChange={(chosen) => {
          onWindow(chosen);
          setAll(false);
        }}
      />
      {breakdown === undefined || window === 'today' ? null : (
        <Text className="font-language text-label text-ink-mid">
          {`${breakdown.daysLogged} of ${days} days logged`}
        </Text>
      )}
      {entries === 'unreadable' ? (
        <Unreadable words="Couldn’t load what you’ve eaten" onRetry={onRetry} />
      ) : null}
      {breakdown?.shares.length === 0 ? (
        <Text className="font-language text-body text-ink-mid">Nothing logged yet</Text>
      ) : null}
      {breakdown?.shares.slice(0, all ? undefined : SHOWN).map((share) => (
        <ShareRow key={share.name} share={share} />
      ))}
      {/* jscpd:ignore-start: every card's ShowAll is called so; folding it into ShowAll moves the
          chevron's condition where no Jest test can see it, so the fold waits (on the epic) */}
      {breakdown !== undefined && breakdown.shares.length > SHOWN ? (
        <ShowAll
          label={all ? 'Show fewer' : `Show all ${breakdown.shares.length}`}
          opens={all ? 'up' : 'down'}
          onPress={() => setAll(!all)}
        />
      ) : null}
      {/* jscpd:ignore-end */}
    </View>
  );
}
