import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { showAlert } from '../../alerts';
import { getLang, subscribeLang } from '../../langStore';
import { supabase } from '../../supabase';

const ROUTES = [
  'Все',
  'Чурапча — Якутск',
  'Якутск — Чурапча',
  'Чурапча — Нижний Бестях',
  'Нижний Бестях — Чурапча',
  'Соседние улусы',
];

const getDateString = (daysOffset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
};

const getTripTimestamp = (dateStr: string, timeStr: string) => {
  const parts = dateStr.split('.');
  if (parts.length !== 3) return 0;
  const [hh, mm] = (timeStr || '00:00').split(':').map(Number);
  return new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]), hh || 0, mm || 0).getTime();
};

const isTripExpired = (dateStr: string) => {
  const parts = dateStr.split('.');
  if (parts.length !== 3) return false;
  const tripDate = new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return tripDate < today;
};

const formatFriendlyDate = (dateStr: string, lang: 'ru' | 'sah') => {
  if (dateStr === getDateString(0)) return lang === 'sah' ? 'Бүгүн' : 'Сегодня';
  if (dateStr === getDateString(1)) return lang === 'sah' ? 'Сарсын' : 'Завтра';
  return dateStr;
};

export default function TripsScreen() {
  const router = useRouter();
  const [lang, setLang] = useState<'ru' | 'sah'>(getLang());
  const [trips, setTrips] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedRoute, setSelectedRoute] = useState('Все');
  const [roleFilter, setRoleFilter] = useState('Все');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'tomorrow'>('all');
  const [reportedIds, setReportedIds] = useState<string[]>([]);
  const [reportingIds, setReportingIds] = useState<string[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  useEffect(() => {
    return subscribeLang(setLang);
  }, []);

  const fetchTrips = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    setCurrentUserId(session?.user?.id || null);

    // Strict RLS does not let a client delete other users' trips, so expired
    // rows are removed by the SECURITY DEFINER function using Asia/Yakutsk
    // time. It never throws into the feed: the local filter below is the
    // fallback if the RPC is unavailable.
    if (session?.user) {
      const { error: cleanupError } = await supabase.rpc('cleanup_old_trips');
      if (cleanupError) {
        console.warn('cleanup_old_trips failed:', cleanupError.message);
      }
    }

    const { data, error } = await supabase.from('trips').select('*');

    if (!error && data) {
      const activeTrips = data.filter((item: any) => !isTripExpired(item.date));
      activeTrips.sort((a, b) => getTripTimestamp(a.date, a.time) - getTripTimestamp(b.date, b.time));
      setTrips(activeTrips);
    }
    setLoading(false);
    setRefreshing(false);
  };

  useFocusEffect(
    useCallback(() => {
      fetchTrips();
    }, [])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchTrips();
  };

  const handleReport = (item: any) => {
    if (!currentUserId) {
      showAlert(
        lang === 'sah' ? 'Кабинекка киир' : 'Нужен вход в аккаунт',
        lang === 'sah' ? 'Үҥсүү ыытарга бастаан кабинекка киир.' : 'Чтобы пожаловаться на такси или спам, войдите в свой профиль.',
        [
          { text: lang === 'sah' ? 'Суох' : 'Отмена', style: 'cancel' },
          { text: lang === 'sah' ? 'Кабинет' : 'В профиль', onPress: () => router.push('/(tabs)/profile') },
        ]
      );
      return;
    }

    if (item.user_id === currentUserId) {
      showAlert(
        lang === 'sah' ? 'Бэйэҥ биллэриигэр' : 'Это ваше объявление',
        lang === 'sah' ? 'Бэйэҥ биллэриигэр үҥсүөххэ сатаммат.' : 'Нельзя жаловаться на своё объявление.'
      );
      return;
    }

    if (reportedIds.includes(item.id)) {
      showAlert(
        lang === 'sah' ? 'Ыйыллыбыт' : 'Уже отправлено',
        lang === 'sah' ? 'Бу биллэриигэ урут үҥсүбүтүҥ.' : 'Вы уже жаловались на это объявление.'
      );
      return;
    }

    if (reportingIds.includes(item.id)) {
      return;
    }

    showAlert(
      lang === 'sah' ? 'Биллэриигэ үҥсүү 🚩' : 'Пожаловаться на объявление 🚩',
      lang === 'sah'
        ? 'Такси эбэтэр сыананы үрдэтии буоллаҕына үҥсүү ыыт. 3 үҥсүү кэннэ биллэрии бэйэтэ сотуллуо.'
        : 'Если это служба такси, завышение цены (выше 1200/1500 ₽) или спам — отправьте жалобу. После 3 жалоб объявление удалится автоматически.',
      [
        { text: lang === 'sah' ? 'Суох' : 'Отмена', style: 'cancel' },
        {
          text: lang === 'sah' ? 'Үҥсэргэ' : 'Пожаловаться',
          style: 'destructive',
          onPress: async () => {
            setReportingIds((prev) => [...prev, item.id]);

            try {
              // The SECURITY DEFINER function increments the counter and
              // removes the trip once it reaches 3, bypassing strict RLS.
              const { error: reportError } = await supabase.rpc('report_trip', { trip_id: item.id });
              if (reportError) throw reportError;

              setReportedIds((prev) => [...prev, item.id]);

              // Re-read the row so the UI reflects the real server state.
              const { data: fresh, error: readError } = await supabase
                .from('trips')
                .select('id, reports')
                .eq('id', item.id)
                .maybeSingle();

              if (readError) {
                showAlert(
                  lang === 'sah' ? 'Ылылынна ✅' : 'Принято ✅',
                  lang === 'sah' ? 'Үҥсүү ыытылынна.' : 'Жалоба отправлена.'
                );
                return;
              }

              if (!fresh) {
                setTrips((prev) => prev.filter((t) => t.id !== item.id));
                showAlert(
                  lang === 'sah' ? 'Сотуллунна ✅' : 'Удалено ✅',
                  lang === 'sah'
                    ? '3 үҥсүү мунньуллан, биллэрии лентаттан сотулунна.'
                    : 'Набрано 3 жалобы — объявление убрано из ленты.'
                );
                return;
              }

              const reportCount = fresh.reports ?? 0;
              setTrips((prev) =>
                prev.map((t) => (t.id === item.id ? { ...t, reports: reportCount } : t))
              );
              showAlert(
                lang === 'sah' ? 'Ылылынна ✅' : 'Принято ✅',
                lang === 'sah' ? `Үҥсүү: ${reportCount}/3.` : `Жалоб: ${reportCount} из 3.`
              );
            } catch (e: any) {
              console.warn('report_trip failed:', e?.message);
              showAlert(
                lang === 'sah' ? 'Алҕас' : 'Ошибка',
                lang === 'sah'
                  ? 'Үҥсүүнү ыытар табыллыбата. Хатылаан көр.'
                  : 'Не удалось отправить жалобу. Попробуйте ещё раз.'
              );
            } finally {
              setReportingIds((prev) => prev.filter((id) => id !== item.id));
            }
          },
        },
      ]
    );
  };
  const filteredTrips = trips.filter((trip) => {
    const matchRoute = selectedRoute === 'Все' || trip.route === selectedRoute;
    const matchRole = roleFilter === 'Все' || trip.role === roleFilter;
    const matchDate =
      dateFilter === 'all' ||
      (dateFilter === 'today' && trip.date === getDateString(0)) ||
      (dateFilter === 'tomorrow' && trip.date === getDateString(1));
    return matchRoute && matchRole && matchDate;
  });

  const openWhatsApp = (phone: string, route: string) => {
    let digits = phone.replace(/[^0-9]/g, '');
    if (digits.length === 11 && digits.startsWith('8')) {
      digits = '7' + digits.slice(1);
    } else if (digits.length === 10 && digits.startsWith('9')) {
      digits = '7' + digits;
    }
    const text = encodeURIComponent('Здравствуйте! Пишу из приложения «По пути» насчет поездки: ' + route);
    const slash = '/';
    Linking.openURL('https:' + slash + slash + 'wa.me' + slash + digits + '?text=' + text);

  };

  const callPhone = (phone: string) => {
    Linking.openURL('tel:' + phone);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>{lang === 'sah' ? 'Суолга бииргэ 🚗' : 'По пути 🚗'}</Text>
        <Text style={styles.headerSubtitle}>
          {lang === 'sah' ? 'Чурапчы — Дьокуускай — А.Бэстээх' : 'Чурапча — Якутск — Н. Бестях'}
        </Text>
      </View>

      {/* Фильтр роли */}
      <View style={styles.roleTabs}>
        {['Все', 'Водитель', 'Пассажир'].map((role) => (
          <TouchableOpacity
            key={role}
            style={[styles.roleTab, roleFilter === role && styles.roleTabActive]}
            onPress={() => setRoleFilter(role)}
          >
            <Text style={[styles.roleTabText, roleFilter === role && styles.roleTabTextActive]}>
              {role === 'Все'
                ? lang === 'sah' ? 'Барыта' : 'Все'
                : role === 'Водитель'
                ? lang === 'sah' ? 'Суоппардар' : 'Водители'
                : lang === 'sah' ? 'Пассажирдар' : 'Пассажиры'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Фильтр даты как в Drivee */}
      <View style={styles.dateTabs}>
        {[
          { key: 'all', ru: 'Все дни', sah: 'Бары күннэр' },
          { key: 'today', ru: 'Сегодня', sah: 'Бүгүн' },
          { key: 'tomorrow', ru: 'Завтра', sah: 'Сарсын' },
        ].map((d) => (
          <TouchableOpacity
            key={d.key}
            style={[styles.dateTab, dateFilter === d.key && styles.dateTabActive]}
            onPress={() => setDateFilter(d.key as any)}
          >
            <Text style={[styles.dateTabText, dateFilter === d.key && styles.dateTabTextActive]}>
              {lang === 'sah' ? d.sah : d.ru}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Фильтр маршрутов */}
      <View style={styles.routesWrapper}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.routesList}>
          {ROUTES.map((route) => (
            <TouchableOpacity
              key={route}
              style={[styles.routeChip, selectedRoute === route && styles.routeChipActive]}
              onPress={() => setSelectedRoute(route)}
            >
              <Text style={[styles.routeChipText, selectedRoute === route && styles.routeChipTextActive]}>
                {route === 'Все' ? (lang === 'sah' ? 'Бары хайысха' : 'Все маршруты') : route}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <View style={styles.counterBar}>
        <Text style={styles.counterText}>
          {lang === 'sah'
            ? `Көһүннэ: ${filteredTrips.length} биллэрии`
            : `Актуальных объявлений: ${filteredTrips.length}`}
        </Text>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#1E3A8A" style={{ marginTop: 40 }} />
      ) : (
        <ScrollView
          style={styles.list}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {filteredTrips.length === 0 ? (
            <Text style={styles.emptyText}>
              {lang === 'sah' ? 'Билигин биллэрии суох. Бастакынан ук! 🚗' : 'На выбранный день объявлений нет 🚗'}
            </Text>
          ) : (
            filteredTrips.map((item) => (
              <View key={item.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.routeText}>{item.route}</Text>
                  <Text style={styles.priceText}>{item.price} ₽</Text>
                </View>

                <View style={styles.badgesRow}>
                {item.car ? (
                    <View style={[styles.badge, styles.carBadge]}>
                      <Text style={styles.carText}>🚙 {item.car}</Text>
                    </View>
                  ) : null}

                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>
                      📅 {formatFriendlyDate(item.date, lang)} • {item.time}
                    </Text>
                  </View>
                  <View style={[styles.badge, item.role === 'Водитель' ? styles.driverBadge : styles.passengerBadge]}>
                    <Text style={styles.badgeText}>
                      {item.role === 'Водитель'
                        ? lang === 'sah'
                          ? `🚘 Суоппар (${item.seats} миэстэ)`
                          : `🚘 Водитель (${item.seats} мест)`
                        : lang === 'sah'
                        ? `🙋‍♂️ Пассажир (${item.seats} миэстэ)`
                        : `🙋‍♂️ Пассажир (${item.seats} мест)`}
                    </Text>
                  </View>
                  {item.parcel && (
                    <View style={[styles.badge, styles.parcelBadge]}>
                      <Text style={styles.parcelText}>📦 Мал-сал</Text>
                    </View>
                  )}
                </View>

                {item.comment ? <Text style={styles.commentText}>{item.comment}</Text> : null}

                <View style={styles.cardFooter}>
                  <View style={styles.authorRow}>
                    <Text style={styles.authorText}>👤 {item.name}</Text>
                    <TouchableOpacity style={styles.reportBtn} onPress={() => handleReport(item)}>
                      <Text style={styles.reportText}>
                        🚩 {item.reports > 0 ? `${item.reports}/3` : lang === 'sah' ? 'Үҥсэргэ' : 'Пожаловаться'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.actionsRow}>
                    <TouchableOpacity style={styles.callBtn} onPress={() => callPhone(item.phone)}>
                      <Text style={styles.btnText}>{lang === 'sah' ? '📞 Эрийэргэ' : '📞 Позвонить'}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.waBtn} onPress={() => openWhatsApp(item.phone, item.route)}>
                      <Text style={styles.btnText}>💬 WhatsApp</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ))
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3F4F6' },
  header: { backgroundColor: '#1E3A8A', paddingTop: 42, paddingBottom: 14, paddingHorizontal: 16 },
  headerTitle: { fontSize: 22, fontWeight: 'bold', color: '#FFFFFF' },
  headerSubtitle: { fontSize: 13, color: '#DBEAFE', marginTop: 2 },
  roleTabs: { flexDirection: 'row', backgroundColor: '#FFFFFF', paddingHorizontal: 8, paddingTop: 8, paddingBottom: 4, gap: 8 },
  roleTab: { flex: 1, paddingVertical: 8, borderRadius: 8, backgroundColor: '#F3F4F6', alignItems: 'center' },
  roleTabActive: { backgroundColor: '#1E3A8A' },
  roleTabText: { fontSize: 13, fontWeight: '600', color: '#4B5563' },
  roleTabTextActive: { color: '#FFFFFF' },
  dateTabs: { flexDirection: 'row', backgroundColor: '#FFFFFF', paddingHorizontal: 8, paddingVertical: 6, gap: 8 },
  dateTab: { flex: 1, paddingVertical: 6, borderRadius: 8, backgroundColor: '#EFF6FF', alignItems: 'center' },
  dateTabActive: { backgroundColor: '#2563EB' },
  dateTabText: { fontSize: 12, fontWeight: '600', color: '#1E3A8A' },
  dateTabTextActive: { color: '#FFFFFF' },
  routesWrapper: { backgroundColor: '#FFFFFF', paddingBottom: 10, borderBottomWidth: 1, borderColor: '#E5E7EB' },
  routesList: { paddingHorizontal: 12, gap: 8 },
  routeChip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: '#E5E7EB' },
  routeChipActive: { backgroundColor: '#1E3A8A' },
  routeChipText: { fontSize: 13, color: '#374151', fontWeight: '500' },
  routeChipTextActive: { color: '#FFFFFF', fontWeight: '600' },
  counterBar: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 2 },
  counterText: { fontSize: 12, fontWeight: '600', color: '#6B7280' },
  list: { flex: 1 },
  listContent: { padding: 12, gap: 12 },
  emptyText: { textAlign: 'center', marginTop: 40, fontSize: 16, color: '#6B7280' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  routeText: { fontSize: 16, fontWeight: 'bold', color: '#111827', flex: 1 },
  priceText: { fontSize: 18, fontWeight: '800', color: '#16A34A' },
  badgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  badge: { backgroundColor: '#F3F4F6', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  driverBadge: { backgroundColor: '#DBEAFE' },
  passengerBadge: { backgroundColor: '#FEF3C7' },
  parcelBadge: { backgroundColor: '#DCFCE7' },
  carBadge: { backgroundColor: '#E0E7FF' },
  carText: { fontSize: 12, color: '#1E3A8A', fontWeight: '700' },
  badgeText: { fontSize: 12, color: '#1F2937', fontWeight: '500' },
  parcelText: { fontSize: 12, color: '#15803D', fontWeight: '600' },
  commentText: { fontSize: 14, color: '#4B5563', marginBottom: 10, lineHeight: 20 },
  cardFooter: { borderTopWidth: 1, borderTopColor: '#F3F4F6', paddingTop: 10, gap: 8 },
  authorRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  authorText: { fontSize: 14, fontWeight: '700', color: '#1F2937' },
  reportBtn: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: '#FEF2F2' },
  reportText: { fontSize: 12, color: '#DC2626', fontWeight: '600' },
  actionsRow: { flexDirection: 'row', gap: 8 },
  callBtn: { flex: 1, backgroundColor: '#2563EB', paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  waBtn: { flex: 1, backgroundColor: '#16A34A', paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  btnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  });