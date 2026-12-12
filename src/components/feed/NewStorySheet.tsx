import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CAPTION_CONTACT, CAPTION_MAX } from '@/components/showcase/useShowcase';
import { Button, Input, Sheet, Text } from '@/components/ui';
import { hasContact } from '@/features/moderation/contact';
import { concentricRadius, layout, radius, spacing } from '@/theme';

/**
 * « Nouvelle story » (founder's request of 10/12/2026: a description instead of a comment): the chosen photo, its
 * description (optional, 140 characters, never an e-mail or a phone number, checked again by the server) and
 * « Publier · visible 24 h ». The description shows under the post in the feed and on the story itself.
 */
export function NewStorySheet({
  uri,
  busy,
  error,
  onPublish,
  onClose,
}: {
  uri?: string;
  busy?: boolean;
  error?: string;
  onPublish: (caption: string) => void;
  onClose: () => void;
}) {
  const [caption, setCaption] = useState('');
  const contact = caption.trim() !== '' && hasContact(caption);
  const close = () => {
    setCaption('');
    onClose();
  };
  return (
    <Sheet visible={!!uri} onClose={close} title="Nouvelle story">
      <View style={styles.row}>
        {uri ? <Image source={{ uri }} style={styles.preview} contentFit="cover" testID="new-story-preview" /> : null}
        <View style={styles.flex}>
          <Input
            label="Description"
            placeholder="Racontez ce moment…"
            value={caption}
            onChangeText={setCaption}
            maxLength={CAPTION_MAX}
            multiline
            error={contact ? CAPTION_CONTACT : undefined}
            testID="new-story-caption"
          />
          <Text variant="caption" color="textMuted" align="right" raw>
            {`${caption.length} / ${CAPTION_MAX}`}
          </Text>
        </View>
      </View>
      {error && !contact ? (
        <Text variant="callout" color="danger" testID="new-story-error">
          {error}
        </Text>
      ) : null}
      <Button
        label="Publier · visible 24 h"
        icon="send"
        loading={busy}
        disabled={contact || busy}
        onPress={() => {
          onPublish(caption.trim());
          setCaption('');
        }}
        testID="new-story-publish"
      />
      <Text variant="caption" color="textMuted">
        Description facultative. Les e-mails et numéros de téléphone ne sont pas autorisés.
      </Text>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  preview: { width: 96, height: 128, borderRadius: concentricRadius(radius.xl, layout.screenPadding)},
  flex: { flex: 1, gap: spacing.xxs },
});
