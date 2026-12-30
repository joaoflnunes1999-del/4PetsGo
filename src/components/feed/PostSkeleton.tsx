import { View } from 'react-native';

import { Skeleton } from '@/components/ui';
import { spacing, themedStyles } from '@/theme';

/** The shape of a feed post while it loads: the author's line, the photo, the like bar. */
export function PostSkeleton() {
  return (
    <View style={styles.post}>
      <View style={styles.head}>
        <Skeleton width={40} height={40} round />
        <View style={styles.lines}>
          <Skeleton width="45%" height={14} />
          <Skeleton width="25%" height={11} />
        </View>
      </View>
      <Skeleton width="100%" height={300} />
      <Skeleton width="35%" height={14} />
    </View>
  );
}

const styles = themedStyles(() => ({
  post: { gap: spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  lines: { flex: 1, gap: spacing.xs },
}));
