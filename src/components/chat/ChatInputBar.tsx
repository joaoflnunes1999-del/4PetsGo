import { Platform, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, Tappable } from '@/components/ui';
import { cleanText, stripInvisible } from '@/features/security/sanitize';
import { tr, useLanguage } from '@/i18n';
import { colors, radius, spacing, typography, themedStyles } from '@/theme';
import { useDraft } from '@/store/drafts';

type Props = { onSend: (text: string) => void; onAttach: () => void; onCamera: () => void; /** Kept on the device until sent (UX review, rule 12). */ draftKey?: string };

/** WhatsApp-like composer: attach + camera on the left of a rounded field, round send button on the right. */
export function ChatInputBar({ onSend, onAttach, onCamera, draftKey }: Props) {
  const insets = useSafeAreaInsets();
  const [text, setText] = useDraft(draftKey ?? 'chat:none', '');
  const lang = useLanguage();
  const canSend = text.trim().length > 0;
  const send = () => {
    // Sent cleaned (the database cleans again on insert).
    const clean = cleanText(text, { multiline: true, maxLength: 2000 });
    if (clean) onSend(clean);
    setText('');
  };
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, spacing.sm) }]}>
      <View style={styles.field}>
        <Tappable accessibilityRole="button" accessibilityLabel="Joindre un fichier" onPress={onAttach} hitSlop={8} testID="chat-attach">
          <Icon name="paperclip" size={20} color="textMuted" />
        </Tappable>
        <TextInput
          value={text}
          onChangeText={(t) => setText(stripInvisible(t))}
          maxLength={2000}
          placeholder={tr('Message', lang)}
          placeholderTextColor={colors.textSubtle}
          multiline
          // Web app with a keyboard: Enter sends, Shift + Enter goes to the next line (like WhatsApp Web).
          onKeyPress={
            Platform.OS === 'web'
              ? (e) => {
                  const ev = e.nativeEvent as unknown as { key: string; shiftKey?: boolean; isComposing?: boolean };
                  if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) {
                    (e as unknown as { preventDefault: () => void }).preventDefault();
                    if (canSend) send();
                  }
                }
              : undefined
          }
          style={styles.input}
          accessibilityLabel="Message"
          testID="chat-input"
        />
        <Tappable accessibilityRole="button" accessibilityLabel="Prendre une photo" onPress={onCamera} hitSlop={8}>
          <Icon name="camera" size={20} color="textMuted" />
        </Tappable>
      </View>
      <Tappable
        accessibilityRole="button"
        accessibilityLabel="Envoyer"
        disabled={!canSend}
        onPress={send}
        style={[styles.send, !canSend ? styles.sendIdle : null]}
        testID="chat-send">
        <Icon name="send" size={18} color="textInverse" />
      </Tappable>
    </View>
  );
}

const styles = themedStyles(() => ({
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.sm,
    backgroundColor: colors.chatBackground,
  },
  field: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    paddingHorizontal: spacing.md,
    minHeight: 46,
  },
  input: { flex: 1, ...typography.body, color: colors.text, paddingVertical: spacing.sm, maxHeight: 120 },
  send: { width: 46, height: 46, borderRadius: radius.pill, backgroundColor: colors.sendButton, alignItems: 'center', justifyContent: 'center' },
  sendIdle: { opacity: 0.55 },
}));
