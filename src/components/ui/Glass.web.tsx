import { GlassLayer } from '@/components/liquid-glass/glass-layer';
import { glass } from '@/theme';

/**
 * Web beta (23/12/2026): the glass behind the app's own floating controls (language and theme pills, « Passer », the
 * intro's logo, chips, steppers) is Liquid Glass UI's GlassLayer, drawn by its WebGL2 engine. Same props as Glass.tsx;
 * the control around it keeps its own press (it swells to 1.08).
 */
export function Glass({ radius, fill = glass.fill }: { radius: number; fill?: string; interactive?: boolean }) {
  return (
    <div data-glass-host="" style={{ position: 'absolute', inset: 0, borderRadius: radius, backgroundColor: fill, pointerEvents: 'none' }}>
      <GlassLayer swell={false} pull={false} />
    </div>
  );
}
