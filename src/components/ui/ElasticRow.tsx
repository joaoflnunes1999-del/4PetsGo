import { useRef, type ComponentProps, type ComponentRef, type RefObject } from 'react';
import { ScrollView } from 'react-native';
import Animated from 'react-native-reanimated';

import { useRowStretch } from './useWheelStretch';

type Props = Omit<ComponentProps<typeof ScrollView>, 'horizontal'> & { scrollRef?: RefObject<ComponentRef<typeof ScrollView> | null> };

/**
 * A horizontal row (chips, stories, reviews, days) that stretches at its start and end and springs back (motion
 * rule 9): the iPhone's native bounce, and on the web the same rubber band with the wheel or the trackpad.
 */
export function ElasticRow({ scrollRef, ...rest }: Props) {
  const own = useRef<ComponentRef<typeof ScrollView>>(null);
  const ref = scrollRef ?? own;
  const stretch = useRowStretch(ref);
  return (
    <Animated.View style={stretch}>
      <ScrollView ref={ref} horizontal {...rest} />
    </Animated.View>
  );
}
