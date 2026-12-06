import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Modal, SafeAreaView, ScrollView, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { showAlert } from '../../alerts';
import { supabase } from '../../supabase';

const DRIVER_TAGS = ['Заберу с адреса', 'Через переправу', 'Встреча в Н. Бестяхе', 'Есть багажник', 'Без животных'];
const PASSENGER_TAGS = ['Забрать с адреса', 'Встреча в Н. Бестяхе', 'Есть багаж', 'С ребенком'];
const CITIES = ['Чурапча', 'Якутск', 'Нижний Бестях', 'Соседние улусы'];
const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];
const WEEKDAYS = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

const getDaysList = () => {
  const list = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    list.push({
      full: `${dd}.${mm}.${d.getFullYear()}`,
      short: `${dd}.${mm}`,
      dayName: i === 0 ? 'Сегодня' : i === 1 ? 'Завтра' : WEEKDAYS[d.getDay()],
    });
  }
  return list;
};

const getMaxPrice = (from: string, to: string) => {
  if ((from === 'Чурапча' && to === 'Нижний Бестях') || (from === 'Нижний Бестях' && to === 'Чурапча')) return 1200;
  if (from === 'Соседние улусы' || to === 'Соседние улусы') return 2000;
  return 1500;
};

export default function AddTripScreen() {
  const router = useRouter();
  const daysList = getDaysList();
  const [userProfile, setUserProfile] = useState<any>(null);
  const [userId, setUserId] = useState<string | null>(null);

  const [role, setRole] = useState<'Водитель' | 'Пассажир'>('Водитель');
  const [fromCity, setFromCity] = useState('Чурапча');
  const [toCity, setToCity] = useState('Якутск');
  const [date, setDate] = useState(daysList[0].full);
  const [selectedHour, setSelectedHour] = useState('08');
  const [selectedMinute, setSelectedMinute] = useState('00');
  const [showTimeModal, setShowTimeModal] = useState(false);
  const [price, setPrice] = useState(1500);
  const [seats, setSeats] = useState(3);
  const [parcel, setParcel] = useState(true);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useFocusEffect(
    useCallback(() => {
      const checkUser = async () => {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
          setUserId(session.user.id);
          const { data: prof } = await supabase.from('profiles').select('*').eq('id', session.user.id).single();
          setUserProfile(prof);
    
        } else {
          setUserId(null);
          setUserProfile(null);
        }
      };
      checkUser();
    }, [])
  );

  const time = `${selectedHour}:${selectedMinute}`;
  const maxPrice = getMaxPrice(fromCity, toCity);

  const swapCities = () => {
    const temp = fromCity;
    setFromCity(toCity);
    setToCity(temp);
  };

  const selectCity = (type: 'from' | 'to', city: string) => {
    let nextFrom = type === 'from' ? city : fromCity;
    let nextTo = type === 'to' ? city : toCity;
    if (nextFrom === nextTo) nextTo = nextFrom === 'Чурапча' ? 'Якутск' : 'Чурапча';
    setFromCity(nextFrom);
    setToCity(nextTo);
    const newMax = getMaxPrice(nextFrom, nextTo);
    if (price > newMax) setPrice(newMax);
  };

  const changePrice = (delta: number) => {
    const next = price + delta;
    if (next < 100) return;
    if (next > maxPrice) {
      showAlert('Правила «По пути» 🛑', `Максимум по маршруту ${fromCity} — ${toCity}: ${maxPrice} ₽.`);
      setPrice(maxPrice);
      return;
    }
    setPrice(next);
  };
  const toggleTag = (tag: string) => {
    if (comment.includes(tag)) {
      setComment(comment.replace(tag + '. ', '').replace(tag, '').trim());
    } else {
      const prefix = comment.trim() ? comment.trim() + '. ' : '';
      setComment(prefix + tag + '. ');
    }
  };

  const handlePublish = async () => {
    if (!userId) {
      showAlert('Нужна регистрация', 'Сначала войдите во вкладке «Профиль».');
      return;
    }
    if (!userProfile?.name || !userProfile?.phone) {
      showAlert('Заполните профиль', 'Укажите имя и телефон в личном кабинете (кнопка «Изменить»).', [
        { text: 'В профиль', onPress: () => router.push('/(tabs)/profile') },
      ]);
      return;
    }
    if (userProfile.is_banned) {
      showAlert('Аккаунт заблокирован ⛔️', 'Вы нарушили правила сообщества.');
      return;
    }

    setSubmitting(true);
    const { error } = await supabase.from('trips').insert([{
      user_id: userId,
      route: `${fromCity} — ${toCity}`,
      date,
      time,
      price,
      role,
      seats,
      parcel,
      name: userProfile.name,
      phone: userProfile.phone,
      car: role === 'Водитель' ? (userProfile.car || '') : '',
      comment: comment.trim(),
    }]);
    setSubmitting(false);

    if (error) {
      showAlert('Ошибка', error.message);
      return;
    }
    setComment('');

    router.push('/(tabs)');
  };
  if (!userId) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Создать поездку ✍️</Text>
          <Text style={styles.headerSub}>Защита от спамеров и служб такси</Text>
        </View>
        <View style={styles.authGate}>
          <Text style={styles.gateEmoji}>🔒</Text>
          <Text style={styles.gateTitle}>Требуется регистрация</Text>
          <Text style={styles.gateText}>
            Чтобы публиковать поездки и защитить ленту от таксистов, войдите или создайте профиль по номеру телефона.
          </Text>
          <TouchableOpacity style={styles.driveeBtn} onPress={() => router.push('/(tabs)/profile')}>
            <Text style={styles.driveeBtnText}>Перейти в Профиль →</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Создать поездку ✍️</Text>
        <Text style={styles.headerSub}>От имени: {userProfile?.name || 'Заполните профиль'} ({userProfile?.phone || 'нет номера'})</Text>
      </View>

      <ScrollView style={styles.form} contentContainerStyle={styles.formContent}>
        <View style={styles.segment}>
          {(['Водитель', 'Пассажир'] as const).map((r) => (
            <TouchableOpacity key={r} style={[styles.segBtn, role === r && styles.segBtnActive]} onPress={() => setRole(r)}>
              <Text style={[styles.segText, role === r && styles.segTextActive]}>
                {r === 'Водитель' ? '🚘 Я водитель' : '🙋‍♂️ Я пассажир'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.routeBox}>
          <View style={{ flex: 1 }}>
            <Text style={styles.pointLabel}>🟢 Откуда</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cityRow}>
              {CITIES.map((c) => (
                <TouchableOpacity key={c} style={[styles.cityChip, fromCity === c && styles.cityChipActive]} onPress={() => selectCity('from', c)}>
                  <Text style={[styles.cityText, fromCity === c && styles.cityTextActive]}>{c}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <View style={styles.divider} />
            <Text style={styles.pointLabel}>🔵 Куда</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cityRow}>
              {CITIES.map((c) => (
                <TouchableOpacity key={c} style={[styles.cityChip, toCity === c && styles.cityChipActive]} onPress={() => selectCity('to', c)}>
                  <Text style={[styles.cityText, toCity === c && styles.cityTextActive]}>{c}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
          <TouchableOpacity style={styles.swapBtn} onPress={swapCities}>
            <Text style={styles.swapIcon}>⇅</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionTitle}>Когда едем?</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.daysRow}>
          {daysList.map((d) => (
            <TouchableOpacity key={d.full} style={[styles.dayCard, date === d.full && styles.dayCardActive]} onPress={() => setDate(d.full)}>
              <Text style={[styles.dayTop, date === d.full && styles.dayTextActive]}>{d.dayName}</Text>
              <Text style={[styles.dayBottom, date === d.full && styles.dayTextActive]}>{d.short}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <TouchableOpacity style={styles.timeSelectorBtn} onPress={() => setShowTimeModal(true)}>
          <Text style={styles.timeSelectorLabel}>🕒 Время выезда</Text>
          <View style={styles.timeBadge}>
            <Text style={styles.timeBadgeText}>{time} ▾</Text>
          </View>
        </TouchableOpacity>

        <Modal visible={showTimeModal} transparent animationType="slide">
          <View style={styles.modalOverlay}>
            <View style={styles.modalSheet}>
              <Text style={styles.modalTitle}>Выберите время выезда</Text>
              <View style={styles.wheelsRow}>
                <View style={styles.wheelCol}>
                  <Text style={styles.wheelHeader}>Часы</Text>
                  <ScrollView style={styles.wheelScroll} showsVerticalScrollIndicator={false}>
                    {HOURS.map((h) => (
                      <TouchableOpacity key={h} style={[styles.wheelItem, selectedHour === h && styles.wheelItemActive]} onPress={() => setSelectedHour(h)}>
                        <Text style={[styles.wheelText, selectedHour === h && styles.wheelTextActive]}>{h}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
                <Text style={styles.wheelColon}>:</Text>
                <View style={styles.wheelCol}>
                  <Text style={styles.wheelHeader}>Минуты</Text>
                  <ScrollView style={styles.wheelScroll} showsVerticalScrollIndicator={false}>
                    {MINUTES.map((m) => (
                      <TouchableOpacity key={m} style={[styles.wheelItem, selectedMinute === m && styles.wheelItemActive]} onPress={() => setSelectedMinute(m)}>
                        <Text style={[styles.wheelText, selectedMinute === m && styles.wheelTextActive]}>{m}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              </View>
              <TouchableOpacity style={styles.modalDoneBtn} onPress={() => setShowTimeModal(false)}>
                <Text style={styles.modalDoneText}>Готово ({time})</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        <View style={styles.countersRow}>
          <View style={styles.counterBox}>
            <Text style={styles.counterLabel}>Цена (макс. {maxPrice} ₽)</Text>
            <View style={styles.stepper}>
              <TouchableOpacity style={styles.stepBtn} onPress={() => changePrice(-100)}><Text style={styles.stepSign}>−</Text></TouchableOpacity>
              <Text style={styles.stepVal}>{price} ₽</Text>
              <TouchableOpacity style={styles.stepBtn} onPress={() => changePrice(100)}><Text style={styles.stepSign}>+</Text></TouchableOpacity>
            </View>
          </View>
          <View style={styles.counterBox}>
            <Text style={styles.counterLabel}>{role === 'Водитель' ? 'Мест в авто' : 'Нужно мест'}</Text>
            <View style={styles.stepper}>
              <TouchableOpacity style={styles.stepBtn} onPress={() => setSeats(Math.max(1, seats - 1))}><Text style={styles.stepSign}>−</Text></TouchableOpacity>
              <Text style={styles.stepVal}>{seats}</Text>
              <TouchableOpacity style={styles.stepBtn} onPress={() => setSeats(Math.min(8, seats + 1))}><Text style={styles.stepSign}>+</Text></TouchableOpacity>
            </View>
          </View>
        </View>

        <View style={styles.cardRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>📦 Мал-сал (посылки)</Text>
            <Text style={styles.cardSub}>{role === 'Водитель' ? 'Готов взять посылку' : 'Нужно передать посылку'}</Text>
          </View>
          <Switch value={parcel} onValueChange={setParcel} trackColor={{ true: '#16A34A' }} />
        </View>
        <Text style={styles.sectionTitle}>Быстрые отметки (нажмите, чтобы добавить):</Text>
        <View style={styles.tagsWrap}>
          {(role === 'Водитель' ? DRIVER_TAGS : PASSENGER_TAGS).map((tag) => {
            const isSelected = comment.includes(tag);
            return (
              <TouchableOpacity
                key={tag}
                style={[styles.tagChip, isSelected && styles.tagChipActive]}
                onPress={() => toggleTag(tag)}
              >
                <Text style={[styles.tagText, isSelected && styles.tagTextActive]}>
                  {isSelected ? '✓ ' + tag : '+ ' + tag}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <TextInput
          style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
          value={comment}
          onChangeText={setComment}
          multiline
          placeholder="Комментарий: откуда забираете, переправа..."
          placeholderTextColor="#6B7280"
        />

        <TouchableOpacity style={styles.driveeBtn} onPress={handlePublish} disabled={submitting}>
          <Text style={styles.driveeBtnText}>{submitting ? 'Публикация...' : `Опубликовать • ${price} ₽`}</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  tagsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  tagChip: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D1D5DB', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20 },
  tagChipActive: { backgroundColor: '#EFF6FF', borderColor: '#2563EB' },
  tagText: { fontSize: 12, fontWeight: '600', color: '#4B5563' },
  tagTextActive: { color: '#1E3A8A' },
  container: { flex: 1, backgroundColor: '#F3F4F6' },
  header: { backgroundColor: '#1E3A8A', paddingTop: 42, paddingBottom: 14, paddingHorizontal: 16 },
  headerTitle: { fontSize: 22, fontWeight: 'bold', color: '#FFFFFF' },
  headerSub: { fontSize: 13, color: '#DBEAFE', marginTop: 2 },
  authGate: { flex: 1, justifyContent: 'center', padding: 24, alignItems: 'center' },
  gateEmoji: { fontSize: 48, marginBottom: 12 },
  gateTitle: { fontSize: 20, fontWeight: 'bold', color: '#111827', marginBottom: 8 },
  gateText: { fontSize: 14, color: '#4B5563', textAlign: 'center', lineHeight: 20, marginBottom: 16 },
  form: { flex: 1 },
  formContent: { padding: 14, paddingBottom: 40 },
  segment: { flexDirection: 'row', backgroundColor: '#E5E7EB', borderRadius: 12, padding: 4, marginBottom: 12 },
  segBtn: { flex: 1, paddingVertical: 10, borderRadius: 9, alignItems: 'center' },
  segBtnActive: { backgroundColor: '#1E3A8A' },
  segText: { fontSize: 14, fontWeight: '600', color: '#4B5563' },
  segTextActive: { color: '#FFFFFF' },
  routeBox: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderRadius: 16, padding: 12, alignItems: 'center', elevation: 2 },
  pointLabel: { fontSize: 12, fontWeight: '700', color: '#6B7280', marginBottom: 6 },
  cityRow: { gap: 6, paddingBottom: 4 },
  cityChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: '#F3F4F6' },
  cityChipActive: { backgroundColor: '#2563EB' },
  cityText: { fontSize: 13, fontWeight: '600', color: '#374151' },
  cityTextActive: { color: '#FFFFFF' },
  divider: { height: 1, backgroundColor: '#E5E7EB', marginVertical: 8 },
  swapBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#EFF6FF', justifyContent: 'center', alignItems: 'center', marginLeft: 8 },
  swapIcon: { fontSize: 20, fontWeight: 'bold', color: '#1E3A8A' },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: '#374151', marginTop: 14, marginBottom: 8 },
  daysRow: { gap: 8 },
  dayCard: { paddingHorizontal: 11, paddingVertical: 8, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', borderWidth: 1, borderColor: '#D1D5DB', minWidth: 74 },
  dayCardActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  dayTop: { fontSize: 13, fontWeight: '700', color: '#111827' },
  dayBottom: { fontSize: 11, color: '#6B7280', marginTop: 2 },
  dayTextActive: { color: '#FFFFFF' },
  timeSelectorBtn: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#FFFFFF', padding: 14, borderRadius: 14, marginTop: 12, borderWidth: 1, borderColor: '#D1D5DB' },
  timeSelectorLabel: { fontSize: 15, fontWeight: '700', color: '#111827' },
  timeBadge: { backgroundColor: '#EFF6FF', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 10 },
  timeBadgeText: { fontSize: 16, fontWeight: '800', color: '#1E3A8A' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 34 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#111827', textAlign: 'center', marginBottom: 14 },
  wheelsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  wheelCol: { width: 100, alignItems: 'center' },
  wheelHeader: { fontSize: 12, fontWeight: '600', color: '#6B7280', marginBottom: 6 },
  wheelScroll: { height: 180, width: '100%' },
  wheelItem: { paddingVertical: 10, borderRadius: 10, alignItems: 'center', marginVertical: 2 },
  wheelItemActive: { backgroundColor: '#1E3A8A' },
  wheelText: { fontSize: 20, fontWeight: '600', color: '#374151' },
  wheelTextActive: { color: '#FFFFFF', fontWeight: '800' },
  wheelColon: { fontSize: 26, fontWeight: 'bold', color: '#111827', marginTop: 18 },
  modalDoneBtn: { backgroundColor: '#16A34A', paddingVertical: 14, borderRadius: 12, alignItems: 'center', marginTop: 16 },
  modalDoneText: { color: '#FFFFFF', fontSize: 16, fontWeight: 'bold' },
  countersRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  counterBox: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 14, padding: 10, alignItems: 'center', elevation: 1 },
  counterLabel: { fontSize: 12, fontWeight: '600', color: '#6B7280', marginBottom: 6 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#EFF6FF', justifyContent: 'center', alignItems: 'center' },
  stepSign: { fontSize: 20, fontWeight: 'bold', color: '#1E3A8A' },
  stepVal: { fontSize: 16, fontWeight: '800', color: '#111827' },
  cardRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', padding: 12, borderRadius: 14, marginTop: 12 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#111827' },
  cardSub: { fontSize: 12, color: '#6B7280' },
  input: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: '#111827', marginTop: 10 },
  driveeBtn: { backgroundColor: '#16A34A', paddingVertical: 16, paddingHorizontal: 24, borderRadius: 14, alignItems: 'center', marginTop: 16, elevation: 3 },
  driveeBtnText: { color: '#FFFFFF', fontSize: 17, fontWeight: 'bold' },
  });