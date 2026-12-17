import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Badge, Button, Card, Message, Screen, Skeleton, T, styles } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { clock, dateLabel, dayKey, hours, time } from '../../lib/format';
import { space, useColors } from '../../lib/theme';
import type { Entry, Page, Rule, Shift } from '../../lib/types';
import { useLoad } from '../../lib/useLoad';

export default function ClockScreen() {
  const { call } = useAuth();
  const c = useColors();
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState('');
  const [actionError, setActionError] = useState('');
  const [summary, setSummary] = useState('');

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const today = dayKey(new Date(now));
  const { data, error, refreshing, refresh, reload } = useLoad(async () => {
    const day = dayKey(new Date());
    const [entries, shifts, rules] = await Promise.all([
      call<Page<Entry>>('/time-entries/my?limit=30'),
      call<Shift[]>(`/shifts/my?from=${day}&to=${day}`),
      call<Rule[]>('/break-rules'),
    ]);
    return { entries: entries.items, shift: shifts[0], rules };
  });

  async function act(name: string, path: string, method = 'POST') {
    setBusy(name);
    setActionError('');
    try {
      const result = await call<Entry>(path, method);
      if (name === 'out') {
        setSummary(`Worked ${hours(result.workedMinutes)}` +
          (result.deductedMinutes ? ` · ${result.deductedMinutes} min break auto-deducted (required break not taken)` : ''));
      } else setSummary('');
    } catch (e) {
      setActionError((e as Error).message);
    }
    await reload();
    setBusy('');
  }

  const open = data?.entries.find((e) => !e.clock_out);
  const todays = data?.entries.filter((e) => e.day === today) ?? [];
  const running = open?.breaks.find((b) => !b.end_at);
  const breakMs = (open?.breaks ?? []).reduce(
    (sum, b) => sum + ((b.end_at ? Date.parse(b.end_at) : now) - Date.parse(b.start_at)), 0);
  const workedMs = open ? Math.max(0, now - Date.parse(open.clock_in) - breakMs) : 0;
  const required = (data?.rules ?? [])
    .filter((r) => workedMs / 60000 > r.min_work_minutes)
    .reduce((max, r) => Math.max(max, r.required_break_minutes), 0);
  const actualMinutes = todays.reduce((s, e) => s + (e.clock_out ? e.workedMinutes : Math.floor(workedMs / 60000)), 0);
  const first = todays[todays.length - 1];

  return (
    <Screen title="Time clock" subtitle={dateLabel(new Date(now))} refreshing={refreshing} onRefresh={refresh}>
      {error && !data ? <Message text={error} onRetry={refresh} /> : !data ? <Skeleton /> : (
        <>
          <View style={{ alignItems: 'center', gap: space.m, paddingVertical: space.s }}>
            <Text style={{ fontSize: 48, fontWeight: '800', color: running ? c.warn : c.text, fontVariant: ['tabular-nums'] }}>
              {clock(running ? now - Date.parse(running.start_at) : workedMs)}
            </Text>
            <Badge
              label={running ? 'On break' : open ? 'Working' : 'Clocked out'}
              tone={running ? 'warn' : open ? 'good' : 'brand'}
            />
            <Pressable
              accessibilityRole="button"
              disabled={!!busy}
              onPress={() => act(open ? 'out' : 'in', `/time-entries/${open ? 'clock-out' : 'clock-in'}`)}
              style={({ pressed }) => ({
                width: 180, height: 180, borderRadius: 90, alignItems: 'center', justifyContent: 'center',
                backgroundColor: open ? c.bad : c.brand, opacity: pressed || busy ? 0.7 : 1,
                borderWidth: 10, borderColor: (open ? c.bad : c.brand) + '44',
              })}>
              <Text style={{ color: '#fff', fontSize: 24, fontWeight: '800' }}>{busy === 'in' || busy === 'out' ? '…' : open ? 'Clock out' : 'Clock in'}</Text>
            </Pressable>
          </View>

          {open && (
            <Button
              outline
              busy={busy === 'break'}
              label={running ? 'End break' : 'Start break'}
              onPress={() => running
                ? act('break', `/breaks/${running.id}/end`, 'PATCH')
                : act('break', `/time-entries/${open.id}/breaks`)}
            />
          )}
          {actionError ? <T style={{ color: c.bad }}>{actionError}</T> : null}
          {summary ? <Card><T style={{ color: c.good, fontWeight: '600' }}>{summary}</T></Card> : null}

          <View style={{ flexDirection: 'row', gap: space.m }}>
            <Card style={{ flex: 1 }}>
              <T muted>Planned</T>
              <T style={{ fontSize: 18, fontWeight: '700' }}>
                {data.shift ? `${time(data.shift.planned_start)} – ${time(data.shift.planned_end)}` : 'No shift'}
              </T>
              <T muted>{data.shift?.location ?? 'Nothing planned today'}</T>
            </Card>
            <Card style={{ flex: 1 }}>
              <T muted>Actual</T>
              <T style={{ fontSize: 18, fontWeight: '700' }}>
                {first ? `${time(first.clock_in)} – ${open ? 'now' : time(todays[0]!.clock_out!)}` : 'Not started'}
              </T>
              <T muted>{first ? `${hours(actualMinutes)} worked` : 'Clock in to begin'}</T>
            </Card>
          </View>

          <Card>
            <View style={styles.row}>
              <T style={{ fontWeight: '700' }}>Breaks</T>
              <T muted>{Math.floor(breakMs / 60000)} min taken</T>
            </View>
            {data.rules.map((r) => (
              <T key={r.id} muted>{r.required_break_minutes} min break required after {r.min_work_minutes / 60} h of work</T>
            ))}
            {open && required > breakMs / 60000 ? (
              <T style={{ color: c.warn, fontWeight: '600' }}>
                ⚠ Take {Math.ceil(required - breakMs / 60000)} more min of break, or it will be deducted at clock-out.
              </T>
            ) : null}
          </Card>
        </>
      )}
    </Screen>
  );
}
