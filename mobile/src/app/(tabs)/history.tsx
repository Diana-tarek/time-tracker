import { useState } from 'react';
import { View } from 'react-native';
import { Badge, Button, Card, Message, Screen, Skeleton, T, styles } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { addDays, dateLabel, dayKey, fromDayKey, hours, time } from '../../lib/format';
import { space } from '../../lib/theme';
import type { Entry, Page } from '../../lib/types';
import { useLoad } from '../../lib/useLoad';

const tone = { approved: 'good', pending: 'warn', corrected: 'brand' } as const;

/** Weeks start on Monday, matching the admin reports. */
const weekOf = (day: string) => {
  const d = fromDayKey(day);
  return dayKey(addDays(d, -((d.getDay() + 6) % 7)));
};

export default function HistoryScreen() {
  const { call } = useAuth();
  const [mode, setMode] = useState<'day' | 'week'>('day');
  const [pages, setPages] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);

  const fetchPages = async (count: number) => {
    const results = await Promise.all(
      Array.from({ length: count }, (_, i) => call<Page<Entry>>(`/time-entries/my?limit=20&page=${i + 1}`)));
    return { items: results.flatMap((r) => r.items), total: results[0]!.total };
  };
  const [extra, setExtra] = useState<{ items: Entry[]; total: number }>();
  const { data, error, refreshing, refresh } = useLoad(async () => {
    setExtra(undefined);
    return fetchPages(pages);
  });
  const shown = extra ?? data;

  async function loadMore() {
    setLoadingMore(true);
    try {
      setExtra(await fetchPages(pages + 1));
      setPages(pages + 1);
    } finally {
      setLoadingMore(false);
    }
  }

  const groups = new Map<string, Entry[]>();
  for (const e of shown?.items ?? []) {
    const key = mode === 'day' ? e.day : weekOf(e.day);
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }

  return (
    <Screen title="History" refreshing={refreshing} onRefresh={refresh}>
      <View style={{ flexDirection: 'row', gap: space.s }}>
        {(['day', 'week'] as const).map((m) => (
          <View key={m} style={{ flex: 1 }}>
            <Button label={m === 'day' ? 'By day' : 'By week'} outline={mode !== m} onPress={() => setMode(m)} />
          </View>
        ))}
      </View>
      {error && !shown ? <Message text={error} onRetry={refresh} />
        : !shown ? <Skeleton rows={4} />
        : shown.items.length === 0 ? <Message text="No time entries yet. Clock in to create your first one." />
        : [...groups].map(([key, entries]) => (
            <Card key={key}>
              <View style={styles.row}>
                <T style={{ fontWeight: '800' }}>{mode === 'week' ? 'Week of ' : ''}{dateLabel(fromDayKey(key))}</T>
                <T style={{ fontWeight: '700' }}>{hours(entries.reduce((s, e) => s + e.workedMinutes, 0))}</T>
              </View>
              <T muted>Overtime: {hours(entries.reduce((s, e) => s + e.overtimeMinutes, 0))}</T>
              {entries.map((e) => (
                <View key={e.id} style={{ gap: 4, paddingTop: space.s }}>
                  <View style={styles.row}>
                    <T>
                      {mode === 'week' ? `${dateLabel(fromDayKey(e.day))} · ` : ''}
                      {time(e.clock_in)} – {e.clock_out ? time(e.clock_out) : 'now'}
                    </T>
                    <Badge label={e.status} tone={tone[e.status]} />
                  </View>
                  <T muted style={{ fontSize: 13 }}>
                    {hours(e.workedMinutes)} · break {e.breakMinutes}m
                    {e.deductedMinutes ? ` (+${e.deductedMinutes}m auto)` : ''}{e.late ? ' · late' : ''}
                  </T>
                  {e.correction_note ? <T muted style={{ fontSize: 13 }}>Note: {e.correction_note}</T> : null}
                </View>
              ))}
            </Card>
          ))}
      {shown && shown.items.length < shown.total && <Button outline label="Load more" busy={loadingMore} onPress={loadMore} />}
    </Screen>
  );
}
