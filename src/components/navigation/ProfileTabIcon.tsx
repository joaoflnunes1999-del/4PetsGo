import { View } from 'react-native';

import { LevelIcon } from '@/components/levels/LevelIcon';
import { OwnerAvatar } from '@/components/owners/OwnerAvatar';
import { SitterAvatar } from '@/components/sitters/SitterAvatar';
import { AnimatedIcon } from '@/components/ui';
import { levelProgress } from '@/features/levels/levels';
import { useAppStore } from '@/store/useAppStore';
import { colors, themedStyles } from '@/theme';

/**
 * The « Profil » tab shows the member's own photo (UX review, rule 2, approved by the founder on 05/12/2026):
 * the Pet Sitter's with their level's paw, the Owner's (with the Owner Club crown). A ring marks the active tab.
 * Without a profile yet, the usual person icon.
 */
export function ProfileTabIcon({ focused, color }: { focused: boolean; color: string }) {
  const role = useAppStore((s) => s.role);
  const owner = useAppStore((s) => s.owner);
  const sitter = useAppStore((s) => s.mySitter);
  const size = 22;
  if (role === 'sitter' && sitter) {
    return (
      <View style={[styles.ring, focused && styles.ringActive]} testID="tab-profile-photo">
        <SitterAvatar sitter={sitter} size={size} />
        <View style={styles.level}>
          <LevelIcon level={levelProgress(sitter.pawPoints).level.id} size={15} />
        </View>
      </View>
    );
  }
  if (role !== 'sitter' && owner) {
    return (
      <View style={[styles.ring, focused && styles.ringActive]} testID="tab-profile-photo">
        <OwnerAvatar owner={owner} size={size} />
      </View>
    );
  }
  return <AnimatedIcon name={focused ? 'mci:account' : 'mci:account-outline'} size={26} color={color} />;
}

const styles = themedStyles(() => ({
  ring: { padding: 2, borderRadius: 999, borderWidth: 2, borderColor: 'transparent' },
  ringActive: { borderColor: colors.tabActive },
  level: { position: 'absolute', right: -9, bottom: -1 },
}));
