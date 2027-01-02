import { Permission, useUser } from '@app/hooks/useUser';
import defineMessages from '@app/utils/defineMessages';
import { formatBytes } from '@app/utils/formatBytes';
import { useIntl } from 'react-intl';
import useSWR from 'swr';

interface SiteStatus {
  onlineUsers: number;
  storage: {
    path: string;
    freeSpace: number;
    totalSpace: number | null;
  } | null;
}

const messages = defineMessages('components.Layout.SiteStatusBar', {
  storageFull: 'Storage is {percent}% full',
  storageLeft: '{free} left of {total}',
  storageQuiet: 'Storage: {free} free of {total}',
  storageFreeOnly: 'Storage: {free} free',
});

/** At or above this share of the disk used, the storage notice turns into a banner. */
const WARN_PERCENT = 80;
const CRITICAL_PERCENT = 90;

const SiteStatusBar = () => {
  const intl = useIntl();
  const { hasPermission } = useUser();
  const { data } = useSWR<SiteStatus>('/api/v1/service/status', {
    refreshInterval: 60000,
  });

  const storage = data?.storage;
  if (!storage) return null;

  const free = formatBytes(storage.freeSpace);
  const isAdmin = hasPermission(Permission.ADMIN);

  if (!storage.totalSpace) {
    if (!isAdmin) return null;

    return (
      <div className="mb-4 flex items-center justify-between gap-3 text-xs text-gray-400">
        <span>{intl.formatMessage(messages.storageFreeOnly, { free })}</span>
      </div>
    );
  }

  const usedPercent = Math.min(
    100,
    Math.max(
      0,
      ((storage.totalSpace - storage.freeSpace) / storage.totalSpace) * 100
    )
  );
  const total = formatBytes(storage.totalSpace);

  if (usedPercent < WARN_PERCENT) {
    if (!isAdmin) return null;

    return (
      <div className="mb-4 flex items-center gap-3 text-xs text-gray-400">
        <span>
          {intl.formatMessage(messages.storageQuiet, { free, total })}
        </span>
        <div
          className="h-1 w-24 overflow-hidden rounded-sm bg-gray-700"
          aria-hidden="true"
        >
          <div
            className="h-full bg-gray-400"
            style={{ width: `${usedPercent}%` }}
          />
        </div>
      </div>
    );
  }

  const critical = usedPercent >= CRITICAL_PERCENT;

  return (
    <div
      role="status"
      data-testid="storage-banner"
      className={`mb-5 rounded border px-4 py-3.5 sm:px-5 ${
        critical
          ? 'border-red-500/50 bg-red-950/30'
          : 'border-amber-500/40 bg-amber-950/20'
      }`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <span className="text-lg font-bold text-white sm:text-xl">
              {intl.formatMessage(messages.storageFull, {
                percent: Math.floor(usedPercent),
              })}
            </span>
            <span
              className={`text-sm font-medium ${
                critical ? 'text-red-200' : 'text-amber-200'
              }`}
            >
              {intl.formatMessage(messages.storageLeft, { free, total })}
            </span>
          </div>
          <div
            className="mt-2 h-2 overflow-hidden rounded-sm bg-gray-700/80"
            aria-hidden="true"
          >
            <div
              className={`h-full ${critical ? 'bg-red-500' : 'bg-amber-400'}`}
              style={{ width: `${usedPercent}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default SiteStatusBar;
