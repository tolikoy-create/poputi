import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { showAlert } from '../../alerts';
import { FeedbackModal } from '../../FeedbackModal';
import { getLang, setGlobalLang } from '../../langStore';
import { supabase } from '../../supabase';

const phoneToFakeEmail = (rawPhone: string) => {
  let digits = rawPhone.replace(/[^0-9]/g, '');
  if (digits.length === 11 && digits.startsWith('8')) {
    digits = '7' + digits.slice(1);
  } else if (digits.length === 10 && digits.startsWith('9')) {
    digits = '7' + digits;
  }
  return { digits, fakeEmail: `${digits}@poputi.app` };
};

export default function ProfileScreen() {
  const [lang, setLangState] = useState<'ru' | 'sah'>(getLang());
const setLang = (l: 'ru' | 'sah') => {
  setLangState(l);
  setGlobalLang(l);
};

  const [session, setSession] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [feedbackVisible, setFeedbackVisible] = useState(false);
  const [editing, setEditing] = useState(false);

  const [isRegister, setIsRegister] = useState(true);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [car, setCar] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [myTrips, setMyTrips] = useState<any[]>([]);

  const loadUserData = async () => {
    setLoading(true);
    const { data: { session: currentSession } } = await supabase.auth.getSession();
    setSession(currentSession);

    if (currentSession?.user) {
      const { data: prof } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', currentSession.user.id)
        .single();
      setProfile(prof);
      if (prof) {
        setName(prof.name || '');
        setPhone(prof.phone || '');
        setCar(prof.car || '');
      } else {
        setEditing(true);
      }

      const { data: tripsData } = await supabase
        .from('trips')
        .select('*')
        .eq('user_id', currentSession.user.id)
        .order('created_at', { ascending: false });
      if (tripsData) setMyTrips(tripsData);
    }
    setLoading(false);
  };

  useFocusEffect(
    useCallback(() => {
      loadUserData();
    }, [])
  );

  const saveProfileData = async () => {
    if (!session?.user) return;
    if (!name.trim() || !phone.trim()) {
      showAlert('Заполните поля', 'Укажите имя и номер телефона.');
      return;
    }
    const { digits } = phoneToFakeEmail(phone);
    const formattedPhone = digits.length >= 11 ? '+' + digits : phone.trim();

    const { error } = await supabase.from('profiles').upsert({
      id: session.user.id,
      name: name.trim(),
      phone: formattedPhone,
      car: car.trim(),
    });

    if (error) {
      showAlert('Ошибка сохранения', error.message);
      return;
    }
    setEditing(false);
    loadUserData();
  };

  const handleAuth = async () => {
    const { digits, fakeEmail } = phoneToFakeEmail(phone);
    if (digits.length < 11) {
      showAlert('Неверный номер', 'Введите 11-значный номер телефона (например: +7 924 000-00-00).');
      return;
    }
    if (password.trim().length < 6) {
      showAlert('Короткий пароль', 'Придумайте пароль минимум из 6 символов.');
      return;
    }
    if (isRegister && !name.trim()) {
      showAlert('Укажите имя', 'Напишите ваше имя.');
      return;
    }

    setAuthLoading(true);
    if (isRegister) {
      const { data, error } = await supabase.auth.signUp({
        email: fakeEmail,
        password: password.trim(),
      });
      if (error) {
        setAuthLoading(false);
        showAlert('Ошибка регистрации', 'Этот номер уже зарегистрирован. Нажмите вкладку «Вход».');
        return;
      }
      if (data.user) {
        await supabase.from('profiles').upsert({
          id: data.user.id,
          name: name.trim(),
          phone: '+' + digits,
          car: car.trim(),
        });
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email: fakeEmail,
        password: password.trim(),
      });
      if (error) {
        setAuthLoading(false);
        showAlert('Ошибка входа', 'Неверный номер телефона или пароль.');
        return;
      }
    }
    setAuthLoading(false);
    loadUserData();
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
    setMyTrips([]);
    setEditing(false);
  };

    // Изменение количества свободных мест (-1 или +1)
    const changeSeats = async (trip: any, delta: number) => {
      const nextSeats = (trip.seats || 1) + delta;
      if (nextSeats > 8) return;
  
      if (nextSeats <= 0) {
        showAlert(
          lang === 'sah' ? 'Миэстэ бүттэ!' : 'Мест больше нет!',
          lang === 'sah'
            ? 'Бары миэстэлэр туолбуттар. Биллэриини лентеттан сотобут дуо?'
            : 'Все места заняты. Удалить объявление из общей ленты, чтобы вам больше не звонили?',
          [
            { text: lang === 'sah' ? 'Суох' : 'Оставить', style: 'cancel' },
            {
              text: lang === 'sah' ? 'Соторго' : 'Удалить из ленты',
              style: 'destructive',
              onPress: async () => {
                await supabase.from('trips').delete().eq('id', trip.id);
                loadUserData();
              },
            },
          ]
        );
        return;
      }
  
      await supabase.from('trips').update({ seats: nextSeats }).eq('id', trip.id);
      setMyTrips((prev) => prev.map((t) => (t.id === trip.id ? { ...t, seats: nextSeats } : t)));
    };
  

  const deleteTrip = (id: string) => {
    showAlert(
      lang === 'sah' ? 'Биллэриини сотуу' : 'Удалить объявление?',
      lang === 'sah' ? 'Поездка уопсай лентаттан сүтүөҕэ.' : 'Поездка исчезнет из общей ленты.',
      [
        { text: lang === 'sah' ? 'Суох' : 'Отмена', style: 'cancel' },
        {
          text: lang === 'sah' ? 'Соторго' : 'Удалить',
          style: 'destructive',
          onPress: async () => {
            await supabase.from('trips').delete().eq('id', id);
            loadUserData();
          },
        },
      ]
    );
  };
  return (
 

    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>
          {lang === 'sah' ? 'Мин кабинетым 👤' : 'Личный кабинет 👤'}
        </Text>
        <Text style={styles.headerSubtitle}>
          {lang === 'sah' ? 'Суолга бары бииргэ!' : 'По пути: Чурапча — Якутск'}
        </Text>
      </View>

      <ScrollView style={styles.content} contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={styles.langRow}>
          <TouchableOpacity
            style={[styles.langBtn, lang === 'sah' && styles.langBtnActive]}
            onPress={() => setLang('sah')}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={styles.sakhaFlag}>
                <View style={styles.sakhaSky}>
                  <View style={styles.sakhaSun} />
                </View>
                <View style={styles.sakhaWhite} />
                <View style={styles.sakhaRed} />
                <View style={styles.sakhaGreen} />
              </View>
              <Text style={[styles.langText, lang === 'sah' && styles.langTextActive]}>Сахалыы</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.langBtn, lang === 'ru' && styles.langBtnActive]}
            onPress={() => setLang('ru')}
          >
            <Text style={[styles.langText, lang === 'ru' && styles.langTextActive]}>🇷🇺 Русский</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color="#1E3A8A" style={{ marginVertical: 20 }} />
        ) : !session ? (
          <View style={styles.card}>
            <View style={styles.authTabs}>
              <TouchableOpacity
                style={[styles.authTab, isRegister && styles.authTabActive]}
                onPress={() => setIsRegister(true)}
              >
                <Text style={[styles.authTabText, isRegister && styles.authTabTextActive]}>Регистрация</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.authTab, !isRegister && styles.authTabActive]}
                onPress={() => setIsRegister(false)}
              >
                <Text style={[styles.authTabText, !isRegister && styles.authTabTextActive]}>Вход</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.cardSub}>
              {isRegister
                ? 'Зарегистрируйтесь по номеру телефона один раз, чтобы публиковать поездки.'
                : 'Введите ваш номер телефона и пароль для входа.'}
            </Text>

            <TextInput
              style={styles.input}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              placeholder="Номер телефона (+7 924 000-00-00)"
            />

            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="Пароль (минимум 6 символов)"
            />

            {isRegister && (
              <>
                <TextInput
                  style={styles.input}
                  value={name}
                  onChangeText={setName}
                  placeholder="Ваше имя (например: Ньургун)"
                />
                <TextInput
                  style={styles.input}
                  value={car}
                  onChangeText={setCar}
                  placeholder="Авто (необязательно, напр.: Toyota Hiace)"
                />
              </>
            )}

            <TouchableOpacity style={styles.primaryBtn} onPress={handleAuth} disabled={authLoading}>
              <Text style={styles.primaryBtnText}>
                {authLoading ? 'Подождите...' : isRegister ? 'Создать аккаунт' : 'Войти'}
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <View style={styles.card}>
              {editing ? (
                <>
                  <Text style={styles.cardTitle}>✏️ Заполните данные профиля</Text>
                  <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Ваше имя" />
                  <TextInput style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="Телефон (+7 924 000-00-00)" />
                  <TextInput style={styles.input} value={car} onChangeText={setCar} placeholder="Авто (напр.: Toyota Hiace)" />
                  <TouchableOpacity style={styles.primaryBtn} onPress={saveProfileData}>
                    <Text style={styles.primaryBtnText}>Сохранить профиль</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <View style={styles.profileTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.profileName}>👤 {profile?.name || 'Без имени'}</Text>
                    <Text style={styles.profileMeta}>📞 {profile?.phone || 'Не указан'}</Text>
                    {profile?.car ? <Text style={styles.profileMeta}>🚘 {profile.car}</Text> : null}
                  </View>
                  <View style={{ gap: 6 }}>
                    <TouchableOpacity style={styles.editBtn} onPress={() => setEditing(true)}>
                      <Text style={styles.editText}>✏️ Изменить</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
                      <Text style={styles.logoutText}>Выйти</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>
                {lang === 'sah' ? '📋 Мин биллэриилэрим' : '📋 Мои активные объявления'}
              </Text>
              {myTrips.length === 0 ? (
                <Text style={styles.cardSub}>
                  {lang === 'sah' ? 'Билигин көхтөөх биллэрии суох.' : 'У вас пока нет активных поездок.'}
                </Text>
              ) : (
                myTrips.map((trip) => (
                  <View key={trip.id} style={styles.myTripItem}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.tripTitle}>{trip.route}</Text>
                      <Text style={styles.tripMeta}>
                        {trip.date} в {trip.time} • {trip.price} ₽
                      </Text>
                      <Text style={styles.seatsInfo}>
                        {trip.role === 'Водитель' ? `🚘 Свободно мест: ${trip.seats}` : `🙋‍♂️ Нужно мест: ${trip.seats}`}
                      </Text>
                    </View>

                    <View style={styles.tripActions}>
                      {trip.role === 'Водитель' && (
                        <View style={styles.seatStepper}>
                          <TouchableOpacity style={styles.seatStepBtn} onPress={() => changeSeats(trip, -1)}>
                            <Text style={styles.seatStepText}>−</Text>
                          </TouchableOpacity>
                          <Text style={styles.seatCountText}>{trip.seats}</Text>
                          <TouchableOpacity style={styles.seatStepBtn} onPress={() => changeSeats(trip, 1)}>
                            <Text style={styles.seatStepText}>+</Text>
                          </TouchableOpacity>
                        </View>
                      )}
                      <TouchableOpacity style={styles.delBtn} onPress={() => deleteTrip(trip.id)}>
                        <Text style={styles.delBtnText}>🗑</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))

              )}
            </View>
          </>
        )}

        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            {lang === 'sah' ? '🛑 Быраабылалар (Правила)' : '🛑 Правила сообщества «По пути»'}
          </Text>
          <Text style={styles.rulesText}>
            {lang === 'sah'
              ? '• Бу сыһыарыы Чурапчы — Дьокуускай (А.Бэстээх) икки ардыгар тус дьыалаларынан айанныыр суоппардар ороскуоту үллэстэргэ аргыс булунар былаһааккалара.\n⛔️ ТАКСИ СЛУЖБАЛАРА БИЛЛЭРИИ ЫЫППАККЫТ!\n🚗 Макс. сыана: Бэстээх — 1200 ₽, Дьокуускай — 1500 ₽.'
              : '• Площадка для водителей, едущих по своим делам Чурапча — Якутск (Н. Бестях), чтобы разделить расходы.\n⛔️ СЛУЖБАМ ТАКСИ ПУБЛИКАЦИЯ ЗАПРЕЩЕНА!\n🚗 Макс. цена: Н. Бестях — 1200 ₽, Якутск — 1500 ₽.'}
          </Text>
        </View>
        <TouchableOpacity
          style={{
            backgroundColor: '#FFFFFF',
            padding: 15,
            borderRadius: 12,
            alignItems: 'center',
            marginBottom: 14,
            borderWidth: 1,
            borderColor: '#D1D5DB',
          }}
          onPress={() => setFeedbackVisible(true)}
        >
          <Text style={{ fontSize: 15, fontWeight: '600', color: '#1F2937' }}>
            💬 {lang === 'sah' ? 'Оҥорооччуга суруйуу' : 'Написать разработчику'}
          </Text>
        </TouchableOpacity>

      </ScrollView>
      <FeedbackModal
        visible={feedbackVisible}
        onClose={() => setFeedbackVisible(false)}
        lang={lang}
        userId={session?.user?.id}
        userName={profile?.name || name}
        userPhone={profile?.phone || phone}
      />
    </SafeAreaView>
    
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3F4F6' },
  header: { backgroundColor: '#1E3A8A', paddingTop: 42, paddingBottom: 14, paddingHorizontal: 16 },
  headerTitle: { fontSize: 22, fontWeight: 'bold', color: '#FFFFFF' },
  headerSubtitle: { fontSize: 13, color: '#DBEAFE', marginTop: 2 },
  content: { flex: 1, padding: 14 },
  langRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  langBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, backgroundColor: '#FFFFFF', alignItems: 'center', borderWidth: 1, borderColor: '#D1D5DB' },
  langBtnActive: { backgroundColor: '#1E3A8A', borderColor: '#1E3A8A' },
  langText: { fontSize: 14, fontWeight: '600', color: '#374151' },
  langTextActive: { color: '#FFFFFF' },
  sakhaFlag: { width: 22, height: 15, borderRadius: 2, overflow: 'hidden', borderWidth: 0.5, borderColor: '#D1D5DB' },
  sakhaSky: { flex: 3, backgroundColor: '#00A1DE', justifyContent: 'center', alignItems: 'center' },
  sakhaSun: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#FFFFFF' },
  sakhaWhite: { height: 1.5, backgroundColor: '#FFFFFF' },
  sakhaRed: { height: 1.5, backgroundColor: '#E31E24' },
  sakhaGreen: { height: 2.5, backgroundColor: '#009A44' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, marginBottom: 14, elevation: 2 },
  cardTitle: { fontSize: 17, fontWeight: 'bold', color: '#111827', marginBottom: 6 },
  cardSub: { fontSize: 13, color: '#6B7280', marginBottom: 10 },
  authTabs: { flexDirection: 'row', backgroundColor: '#F3F4F6', borderRadius: 10, padding: 4, marginBottom: 10 },
  authTab: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  authTabActive: { backgroundColor: '#2563EB' },
  authTabText: { fontSize: 14, fontWeight: '600', color: '#4B5563' },
  authTabTextActive: { color: '#FFFFFF' },
  input: { backgroundColor: '#F9FAFB', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, marginBottom: 10 },
  primaryBtn: { backgroundColor: '#16A34A', paddingVertical: 13, borderRadius: 10, alignItems: 'center', marginTop: 4 },
  primaryBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: 'bold' },
  profileTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  profileName: { fontSize: 18, fontWeight: 'bold', color: '#111827' },
  profileMeta: { fontSize: 14, color: '#4B5563', marginTop: 3 },
  editBtn: { backgroundColor: '#EFF6FF', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8, alignItems: 'center' },
  editText: { color: '#1E3A8A', fontWeight: '600', fontSize: 13 },
  logoutBtn: { backgroundColor: '#FEE2E2', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8, alignItems: 'center' },
  logoutText: { color: '#DC2626', fontWeight: '600', fontSize: 13 },
  myTripItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F3F4F6', padding: 12, borderRadius: 10, marginTop: 8, gap: 8 },
  tripTitle: { fontSize: 14, fontWeight: 'bold', color: '#111827' },
  tripMeta: { fontSize: 12, color: '#4B5563', marginTop: 2 },
  seatsInfo: { fontSize: 12, fontWeight: '700', color: '#1E3A8A', marginTop: 3 },
  tripActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  seatStepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#DBEAFE', borderRadius: 8, paddingHorizontal: 4, paddingVertical: 4, gap: 6 },
  seatStepBtn: { width: 26, height: 26, borderRadius: 6, backgroundColor: '#FFFFFF', justifyContent: 'center', alignItems: 'center' },
  seatStepText: { color: '#1E3A8A', fontWeight: '800', fontSize: 16 },
  seatCountText: { color: '#1E3A8A', fontWeight: '800', fontSize: 14, minWidth: 14, textAlign: 'center' },
  delBtn: { backgroundColor: '#FEE2E2', padding: 9, borderRadius: 8 },
  delBtnText: { fontSize: 15 },
  rulesText: { fontSize: 14, color: '#374151', lineHeight: 20, marginTop: 4 },
  });