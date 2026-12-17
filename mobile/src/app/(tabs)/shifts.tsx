import { View } from 'react-native';
import { Badge, Card, Message, Screen, Skeleton, T, styles } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { addDays, dateLabel, dayKey, time } from '../../lib/format';
import type { Shift } from '../../lib/types';
import { useLoad } from '../../lib/useLoad';

export default function ShiftsScreen() {
  const { call } = useAuth();
  const { data, error, refreshing, refresh } = useLoad(() =>
    call<Shift[]>(`/shifts/my?from=${dayKey(new Date())}&to=${dayKey(addDays(new Date(), 14))}`));

  return (
    <Screen title="Upcoming shifts" subtitle="Next 14 days" refreshing={refreshing} onRefresh={refresh}>
      {error && !data ? <Message text={error} onRetry={refresh} />
        : !data ? <Skeleton rows={4} />
        : data.length === 0 ? <Message text="No shifts planned yet. Pull down to refresh." />
        : data.map((s) => {
            const start = new Date(s.planned_start);
            return (
              <Card key={s.id}>
                <View style={styles.row}>
                  <T style={{ fontWeight: '700' }}>{dateLabel(start)}</T>
                  {dayKey(start) === dayKey(new Date()) && <Badge label="Today" tone="brand" />}
                </View>
                <T style={{ fontSize: 22, fontWeight: '800' }}>{time(s.planned_start)} – {time(s.planned_end)}</T>
                <T muted>📍 {s.location}</T>
              </Card>
            );
          })}
    </Screen>
  );
}
