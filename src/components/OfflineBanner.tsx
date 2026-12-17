import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineBanner() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-5 left-5 z-50 flex items-center gap-2.5 rounded-xl border border-[var(--cadence-secondary)]/40 bg-[var(--cadence-secondary-container)] px-3.5 py-2 text-xs font-medium text-[var(--cadence-on-secondary-container)]"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline mode — changes will sync when reconnected</span>
    </div>
  );
}
