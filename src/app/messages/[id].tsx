import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, type ComponentRef } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChatBubble, SystemChip } from '@/components/chat/ChatBubble';
import { ChatInputBar } from '@/components/chat/ChatInputBar';
import { SitterAvatar } from '@/components/sitters/SitterAvatar';
import { EmptyState, Icon, Screen, Tappable, Text } from '@/components/ui';
import { dayLabel } from '@/features/chat/format';
import type { ChatFile } from '@/features/chat/types';
import { findSitter, useAppStore } from '@/store/useAppStore';
import { colors, layout, spacing } from '@/theme';

const ALLOWED_FILES = ['application/pdf', 'image/*', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain'];
const MAX_FILE_BYTES = 20 * 1024 * 1024;

/** Direct conversation with a Pet Sitter, outside a mission (same WhatsApp layout as the mission chat). */
export default function DirectChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const mySitter = useAppStore((s) => s.mySitter);
  const role = useAppStore((s) => s.role);
  const chat = useAppStore((s) => s.directChats[id]);
  const sitter = findSitter(id, mySitter);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const count = chat?.messages.length ?? 0;

  useEffect(() => {
    const t = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);
    return () => clearTimeout(t);
  }, [count]);

  if (!sitter) {
    return (
      <Screen back>
        <EmptyState icon="user-x" title="Conversation indisponible" body="Ce membre n’est plus disponible." />
      </Screen>
    );
  }

  const me = role === 'sitter' ? 'sitter' : 'owner';
  const send = (message: { body?: string; file?: ChatFile }) => useAppStore.getState().sendDirectMessage(sitter.id, 'sitter', message);
  const attach = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: ALLOWED_FILES, copyToCacheDirectory: true, multiple: false });
    if (res.canceled || !res.assets?.length) return;
    const a = res.assets[0];
    if (a.size && a.size > MAX_FILE_BYTES) return;
    send({ file: { name: a.name, mime: a.mimeType ?? 'application/octet-stream', uri: a.uri, size: a.size } });
  };
  const camera = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return;
    const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (res.canceled || !res.assets?.length) return;
    const a = res.assets[0];
    send({ file: { name: a.fileName ?? 'photo.jpg', mime: a.mimeType ?? 'image/jpeg', uri: a.uri, size: a.fileSize, width: a.width, height: a.height } });
  };
  const messages = chat?.messages ?? [];

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.xs }]}>
        <Tappable accessibilityRole="button" accessibilityLabel="Retour" hitSlop={layout.hitSlop} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
          <Icon name="chevron-left" size={26} />
        </Tappable>
        <Tappable
          accessibilityRole="button"
          accessibilityLabel={`Profil de ${sitter.firstName}`}
          onPress={() => router.push({ pathname: '/sitter/[id]', params: { id: sitter.id } })}
          style={styles.peer}
          testID="dm-peer">
          <SitterAvatar sitter={sitter} size={38} />
          <View style={styles.flex}>
            <Text variant="title" numberOfLines={1}>
              {sitter.firstName}
            </Text>
            <Text variant="caption" color="primary" numberOfLines={1}>
              @{sitter.handle}
            </Text>
          </View>
        </Tappable>
      </View>

      <ScrollView ref={scrollRef} style={styles.body} contentContainerStyle={styles.bodyContent} testID="dm-scroll">
        <SystemChip icon="lock" text="Messages visibles uniquement par vous deux. Ne partagez jamais de coordonnées bancaires." />
        {messages.map((m, i) => {
          const day = dayLabel(m.createdAt);
          const sep = i === 0 || dayLabel(messages[i - 1].createdAt) !== day;
          return (
            <View key={m.id}>
              {sep ? <SystemChip text={day} /> : null}
              <ChatBubble message={m} mine={m.from === me} />
            </View>
          );
        })}
      </ScrollView>

      <ChatInputBar onSend={(body) => send({ body })} onAttach={attach} onCamera={camera} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.chatBackground },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    backgroundColor: colors.background,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  peer: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  body: { flex: 1 },
  bodyContent: { paddingVertical: spacing.md, maxWidth: layout.maxContentWidth + 80, width: '100%', alignSelf: 'center' },
});
