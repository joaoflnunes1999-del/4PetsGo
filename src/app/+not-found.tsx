import { ServiceNotice } from '@/components/system/ServiceNotice';

/** An unknown link (old URL, typo): the same calm notice as any unavailable action, never a 404 page. */
export default function NotFound() {
  return <ServiceNotice />;
}
