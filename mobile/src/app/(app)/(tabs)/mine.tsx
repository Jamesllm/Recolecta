// Mis reportes (pantalla 13 · US-08): totales, filtros por estado y la lista de reportes del vecino
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Banner, Button, StatusPill } from '@/components/ui';
import { api, ApiError, SIZE_LABEL, type Report, type ReportStatus } from '@/lib/api';
import { formatDate } from '@/lib/location';
import { useSession } from '@/lib/session';
import { colors, radius } from '@/lib/theme';

type Filter = 'all' | ReportStatus;
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'Todos' },
  { key: 'pending', label: 'Pendientes' },
  { key: 'assigned', label: 'En ruta' },
  { key: 'resolved', label: 'Resueltos' },
  { key: 'rejected', label: 'Rechazados' },
];

export default function MyReports() {
  const { isGuest } = useSession();
  const [reports, setReports] = useState<Report[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');

  const load = useCallback(async () => {
    setError(null);
    try {
      setReports((await api.myReports()).data);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudieron cargar tus reportes. Revisa tu conexión y desliza hacia abajo para reintentar.');
    }
  }, []);

  useFocusEffect(useCallback(() => {
    load();
  }, [load]));

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  // Cantidad por estado para los totales y los filtros
  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: 0, pending: 0, assigned: 0, resolved: 0, rejected: 0 };
    (reports ?? []).forEach((r) => {
      c.all += 1;
      c[r.status] += 1;
    });
    return c;
  }, [reports]);

  const visible = useMemo(() => (reports ?? []).filter((r) => filter === 'all' || r.status === filter), [reports, filter]);
  const hasReports = counts.all > 0;
  // «Rechazados» solo aparece si el vecino tiene alguno
  const filters = FILTERS.filter((f) => f.key !== 'rejected' || counts.rejected > 0);

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ padding: 16, gap: 12, flexGrow: 1 }}
      data={visible}
      keyExtractor={(r) => String(r.id)}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} colors={[colors.primary]} />}
      ListHeaderComponent={
        <View style={{ gap: 12 }}>
          {error && <Banner tone="danger" text={error} />}
          {isGuest && <Banner text="Como invitado ves los reportes enviados desde este teléfono. Crea una cuenta en Perfil para no perderlos." />}

          {hasReports && (
            <>
              {/* Totales */}
              <View style={s.totals}>
                <Total value={counts.all} label={counts.all === 1 ? 'Reporte enviado' : 'Reportes enviados'} icon="paper-plane-outline" color={colors.ink} />
                <View style={s.divider} />
                <Total value={counts.resolved} label={counts.resolved === 1 ? 'Resuelto' : 'Resueltos'} icon="checkmark-circle-outline" color={colors.primary} />
                <View style={s.divider} />
                <Total value={counts.pending + counts.assigned} label="En proceso" icon="time-outline" color={colors.warning} />
              </View>

              {/* Filtros por estado, con su cantidad */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {filters.map((f) => {
                  const active = filter === f.key;
                  return (
                    <Pressable
                      key={f.key}
                      onPress={() => setFilter(f.key)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      style={[s.chip, active && s.chipActive]}
                    >
                      <Text style={[s.chipText, active && s.chipTextActive]}>{f.label}</Text>
                      <View style={[s.chipCount, active && s.chipCountActive]}>
                        <Text style={[s.chipCountText, active && s.chipTextActive]}>{counts[f.key]}</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </>
          )}
        </View>
      }
      ListEmptyComponent={
        !reports ? null : hasReports ? (
          // Filtro sin resultados
          <View style={s.empty}>
            <Ionicons name="filter-outline" size={40} color="#CBD5E1" />
            <Text style={s.emptyTitle}>No tienes reportes «{FILTERS.find((f) => f.key === filter)?.label}»</Text>
            <Button title="Ver todos" variant="secondary" onPress={() => setFilter('all')} />
          </View>
        ) : (
          <View style={s.empty}>
            <Ionicons name="clipboard-outline" size={48} color="#CBD5E1" />
            <Text style={s.emptyTitle}>Aún no has enviado reportes</Text>
            <Text style={s.emptyText}>Cuando reportes un punto de acumulación de residuos, podrás seguir su estado aquí.</Text>
            <Button title="Reportar residuos" icon="camera-outline" onPress={() => router.push('/report/evidence')} />
          </View>
        )
      }
      renderItem={({ item }) => (
        <Pressable
          style={s.item}
          onPress={() => router.push({ pathname: '/report/[id]', params: { id: String(item.id) } })}
          accessibilityLabel={`Reporte ${item.code}, ${item.title}`}
        >
          {item.photo_url ? (
            <Image source={{ uri: item.photo_url }} style={s.thumb} />
          ) : (
            <View style={[s.thumb, s.thumbEmpty]}><Ionicons name="image-outline" size={26} color="#94A3B8" /></View>
          )}
          <View style={{ flex: 1, gap: 3 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <Text style={s.code}>#{item.code}</Text>
              <StatusPill status={item.status} />
            </View>
            <Text style={s.title} numberOfLines={1}>{item.title}</Text>
            <Text style={s.text}>{item.category} · {SIZE_LABEL[item.estimated_size]}</Text>
            <Text style={s.muted} numberOfLines={1}>{item.address || `${item.latitude.toFixed(5)}, ${item.longitude.toFixed(5)}`}</Text>
            <Text style={s.muted}>{formatDate(item.created_at)}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#94A3B8" style={{ alignSelf: 'center' }} />
        </Pressable>
      )}
    />
  );
}

function Total({ value, label, icon, color }: { value: number; label: string; icon: keyof typeof Ionicons.glyphMap; color: string }) {
  return (
    <View style={s.total}>
      <Ionicons name={icon} size={18} color={color} />
      <Text style={[s.totalValue, { color }]}>{value}</Text>
      <Text style={s.totalLabel}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  totals: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, paddingVertical: 14 },
  total: { flex: 1, alignItems: 'center', gap: 2 },
  totalValue: { fontSize: 24, fontWeight: '800' },
  totalLabel: { fontSize: 12, color: colors.muted, textAlign: 'center' },
  divider: { width: 1, backgroundColor: colors.border, marginVertical: 4 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 14, paddingRight: 6, height: 38, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  chipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.text },
  chipTextActive: { color: '#FFFFFF' },
  chipCount: { minWidth: 26, height: 26, borderRadius: 13, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F5F9' },
  chipCountActive: { backgroundColor: 'rgba(255,255,255,0.18)' },
  chipCountText: { fontSize: 12.5, fontWeight: '700', color: colors.text },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: colors.ink, textAlign: 'center' },
  emptyText: { fontSize: 14.5, color: colors.muted, textAlign: 'center', lineHeight: 21, marginBottom: 8 },
  item: { flexDirection: 'row', gap: 12, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 12 },
  thumb: { width: 76, height: 76, borderRadius: radius.md, backgroundColor: colors.border },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F5F9' },
  code: { fontSize: 15, fontWeight: '800', color: colors.ink },
  title: { fontSize: 14.5, color: colors.ink, fontWeight: '700' },
  text: { fontSize: 13.5, color: colors.text, fontWeight: '600' },
  muted: { fontSize: 13, color: colors.muted },
});
