import { Redirect, router, useLocalSearchParams } from 'expo-router';

import { Button, EmptyState, Screen } from '@/components/ui';
import { missionChatWith } from '@/features/messages/inbox';
import { findSitter, useAppStore } from '@/store/useAppStore';

/**
 * Old link to a direct conversation with a Pet Sitter. Members only write to each other inside a confirmed mission
 * (founder's decision, 02/12/2026): the mission chat opens if there is one, otherwise this explains why not.
 */
export default function DirectChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const mySitter = useAppStore((s) => s.mySitter);
  const requests = useAppStore((s) => s.requests);
  const chats = useAppStore((s) => s.chats);
  const missionChat = missionChatWith(id, requests, chats);
  if (missionChat) return <Redirect href={{ pathname: '/mission/[id]', params: { id: missionChat } }} />;
  const sitter = findSitter(id, mySitter);
  return (
    <Screen back>
      <EmptyState
        icon="message-circle"
        title="Messagerie fermée"
        body={
          sitter
            ? `Vous pourrez écrire à ${sitter.firstName} dès qu’une mission avec lui ou elle est confirmée.`
            : 'La messagerie s’ouvre dès qu’une mission est confirmée.'
        }>
        <Button label="Retour" variant="secondary" onPress={() => router.back()} testID="direct-closed-back" />
      </EmptyState>
    </Screen>
  );
}
