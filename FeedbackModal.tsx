import { useState } from 'react';
import {
    Linking,
    Modal,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { showAlert } from './alerts';
import { supabase } from './supabase';

const DEVELOPER_EMAIL = 'poputiapp@gmail.com';

type Props = {
  visible: boolean;
  onClose: () => void;
  lang: 'ru' | 'sah';
  userId?: string;
  userName?: string;
  userPhone?: string;
};

export function FeedbackModal({ visible, onClose, lang, userId, userName, userPhone }: Props) {
  const [category, setCategory] = useState<'bug' | 'idea' | 'ban'>('idea');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const handleSend = async () => {
    if (!message.trim()) return;
    setSending(true);
    try {
      const { error } = await supabase.from('feedback').insert({
        user_id: userId || null,
        name: userName || 'Не указано',
        phone: userPhone || 'Не указан',
        category,
        message: message.trim(),
      });

      if (error) throw error;
      setMessage('');
      onClose();
      showAlert(
        lang === 'sah' ? 'Махтал!' : 'Спасибо!',
        lang === 'sah' ? 'Суругуҥ оҥорооччуга тиийдэ.' : 'Сообщение отправлено разработчику.'
      );
    } catch (e: any) {
        showAlert(
          lang === 'sah' ? 'Алҕас' : 'Ошибка',
          e?.message || JSON.stringify(e)
        );
      } finally {
  
      setSending(false);
    }
  };

  const handleEmail = () => {
    const subject = encodeURIComponent(`По пути: Обратная связь (${userPhone || ''})`);
    const body = encodeURIComponent(`\n\n---\nИмя: ${userName || '-'}\nТелефон: ${userPhone || '-'}`);
    Linking.openURL(`mailto:${DEVELOPER_EMAIL}?subject=${subject}&body=${body}`);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>
              {lang === 'sah' ? 'Сибээс / Көмө' : 'Обратная связь'}
            </Text>
            <TouchableOpacity onPress={onClose}>
              <Text style={styles.close}>✕</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.catRow}>
            {[
              { id: 'bug', label: lang === 'sah' ? 'Алҕас' : 'Ошибка / Баг' },
              { id: 'idea', label: lang === 'sah' ? 'Этии' : 'Предложение' },
              { id: 'ban', label: lang === 'sah' ? 'Блокировка' : 'Блокировка' },
            ].map((item) => (
              <TouchableOpacity
                key={item.id}
                onPress={() => setCategory(item.id as any)}
                style={[styles.chip, category === item.id && styles.chipActive]}
              >
                <Text style={[styles.chipText, category === item.id && styles.chipTextActive]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TextInput
            style={styles.input}
            placeholder={lang === 'sah' ? 'Кыһалҕаны эбэтэр этиигин суруй...' : 'Опишите проблему, идею или вопрос...'}
            multiline
            value={message}
            onChangeText={setMessage}
            textAlignVertical="top"
          />

          <TouchableOpacity
            style={[styles.sendBtn, (!message.trim() || sending) && { opacity: 0.5 }]}
            disabled={!message.trim() || sending}
            onPress={handleSend}
          >
            <Text style={styles.sendText}>
              {sending ? '...' : (lang === 'sah' ? 'Ыытарга' : 'Отправить сообщение')}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.emailBtn} onPress={handleEmail}>
            <Text style={styles.emailText}>
              ✉️ {lang === 'sah' ? 'Эбэтэр Email нөҥүө суруй' : 'Или написать на Email (со скриншотом)'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  card: { backgroundColor: '#FFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 34 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  title: { fontSize: 20, fontWeight: '700', color: '#111827' },
  close: { fontSize: 22, color: '#6B7280', padding: 4 },
  catRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  chip: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 20, backgroundColor: '#F3F4F6' },
  chipActive: { backgroundColor: '#16A34A' },
  chipText: { fontSize: 13, fontWeight: '600', color: '#374151' },
  chipTextActive: { color: '#FFF' },
  input: { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12, padding: 12, fontSize: 15, minHeight: 110, marginBottom: 16, backgroundColor: '#F9FAFB' },
  sendBtn: { backgroundColor: '#16A34A', paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  sendText: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  emailBtn: { marginTop: 14, alignItems: 'center', padding: 6 },
  emailText: { color: '#4B5563', fontSize: 14, textDecorationLine: 'underline' },
});
