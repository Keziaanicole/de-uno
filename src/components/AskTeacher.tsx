// "Ask the teacher": a chat window about whatever is on screen (an exercise, a grammar topic, a scene).
import { LinearGradient } from 'expo-linear-gradient';
import { useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { errorText, tutor } from '../lib/ai';
import { useStore } from '../lib/store';
import { isConfigured } from '../lib/supabase';
import { C, F, GOLD_GRADIENT } from '../lib/theme';
import { Button, Eyebrow, H, Loading, Rich, SpanishInput, T, s as ui } from './ui';

export type TeacherContext = { label: string; text: string }[];
type Msg = { who: 'me' | 'teacher'; text: string };

const HELLO =
  '¡Hola! Ask me anything about this: what a word means, how the grammar works, ' +
  'or why an answer is right or wrong. English or Spanish, both are fine.';

/** Gold pill that opens the teacher chat. */
export function AskTeacherButton({ onPress, label = 'Ask the teacher' }: { onPress: () => void; label?: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={6}
      style={({ pressed }) => [styles.askBtn, pressed && { backgroundColor: C.surface2 }]}>
      <Text style={styles.askIcon}>✦</Text>
      <Text style={styles.askText}>{label}</Text>
    </Pressable>
  );
}

/**
 * The chat sheet. It keeps its conversation while mounted, so render it with a `key`
 * that changes when the thing being discussed changes (e.g. a new exercise).
 */
export default function AskTeacher({ visible, onClose, subject, context, answered = true, suggestions = [] }: {
  visible: boolean;
  onClose: () => void;
  subject: string; // shown at the top so the learner sees what they're asking about
  context: TeacherContext;
  answered?: boolean; // false while an exercise is still unanswered: the teacher won't hand over the answer
  suggestions?: string[];
}) {
  const { S } = useStore();
  const insets = useSafeAreaInsets();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const send = async (raw?: string) => {
    const body = (raw ?? text).trim();
    if (!body || busy) return;
    const history: Msg[] = [...msgs, { who: 'me', text: body.slice(0, 800) }];
    setMsgs(history); setText(''); setErr(''); setBusy(true);
    try {
      const r = await tutor<{ reply: string }>('chat', {
        level: S.level, context, answered, messages: history.slice(-16),
      });
      setMsgs([...history, { who: 'teacher', text: r.reply }]);
    } catch (e) {
      setErr(errorText(e));
    }
    setBusy(false);
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: C.bg }}>
        <View style={[styles.top, { paddingTop: Platform.OS === 'ios' ? 16 : insets.top + 12 }]}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Eyebrow>Tu profesora</Eyebrow>
            <H size={22} style={{ marginTop: 2 }}>Ask the teacher</H>
            <Text style={styles.subject} numberOfLines={2}>About: {subject}</Text>
          </View>
          <Button kind="ghost" label="Done" onPress={onClose} />
        </View>

        <ScrollView ref={scroll} contentContainerStyle={styles.chat} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive"
          onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}>
          <View style={[styles.msg, styles.teacher]}><T>{HELLO}</T></View>
          {msgs.length === 0 && suggestions.length > 0 && (
            <View style={styles.chips}>
              {suggestions.map((sg) => (
                <Pressable key={sg} onPress={() => send(sg)} accessibilityRole="button" disabled={!isConfigured}
                  style={({ pressed }) => [styles.chip, pressed && { borderColor: C.gold }]}>
                  <Text style={styles.chipText}>{sg}</Text>
                </Pressable>
              ))}
            </View>
          )}
          {msgs.map((m, i) =>
            m.who === 'teacher' ? (
              <View key={i} style={[styles.msg, styles.teacher]}><Rich text={m.text} /></View>
            ) : (
              <LinearGradient key={i} colors={GOLD_GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.msg, styles.me]}>
                <Text style={styles.meText}>{m.text}</Text>
              </LinearGradient>
            ),
          )}
          {busy && <View style={[styles.msg, styles.teacher]}><Loading label="Thinking…" /></View>}
          {!!err && <Text style={ui.nudge}>{err}</Text>}
        </ScrollView>

        <View style={[styles.bar, { paddingBottom: insets.bottom + 10 }]}>
          {isConfigured ? (
            <>
              <SpanishInput value={text} onChangeText={setText} onSubmit={() => send()} minHeight={48}
                placeholder="Ask anything, in English or Spanish…" accessibilityLabel="Your question for the teacher" />
              <Button label="Send" onPress={() => send()} disabled={busy || !text.trim()} style={{ alignSelf: 'flex-end' }} />
            </>
          ) : (
            <T style={[ui.muted, { fontSize: 14 }]}>The teacher chat turns on once the app is connected to the AI server.</T>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  askBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start',
    borderWidth: 1, borderColor: C.gold, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7,
  },
  askIcon: { color: C.goldHi, fontSize: 13 },
  askText: { fontFamily: F.bodyBold, fontSize: 13, color: C.goldHi },
  top: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 16, paddingBottom: 12,
    borderBottomWidth: 1, borderBottomColor: C.line,
  },
  subject: { fontFamily: F.body, fontSize: 13, color: C.muted, marginTop: 4 },
  chat: { padding: 16, gap: 10 },
  msg: { maxWidth: '88%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18 },
  teacher: { alignSelf: 'flex-start', backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, borderBottomLeftRadius: 6 },
  me: { alignSelf: 'flex-end', borderBottomRightRadius: 6 },
  meText: { fontFamily: F.bodyMedium, fontSize: 16, lineHeight: 22, color: C.onGold },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: C.line, backgroundColor: C.surface2, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  chipText: { fontFamily: F.bodySemi, fontSize: 14, color: C.ink },
  bar: { paddingHorizontal: 16, paddingTop: 10, gap: 8, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.bg },
});
