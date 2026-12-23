import { GlassLayer } from '@/components/liquid-glass/glass-layer';

/**
 * Web beta (23/12/2026): a text field's ground is a layer of Liquid Glass UI's field glass (still under the pointer,
 * as GlassInput's), on the app's own field: label, « * », error shake, suffixes, password eye and sanitising stay.
 */
export function FieldGlass() {
  return <GlassLayer swell={false} pull={false} tint={0.74} blur={3.5} />;
}

export const fieldHost = { dataSet: { glassHost: '' } };
export const fieldGround = false;
