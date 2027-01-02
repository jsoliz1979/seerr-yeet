import RequestSummary, {
  getTimelineStep,
  isRemoved,
} from '@app/components/Discover/MediaDashboard/RequestSummary';
import useSettings from '@app/hooks/useSettings';
import type { User } from '@app/hooks/useUser';
import { Permission, useUser } from '@app/hooks/useUser';
import { XMarkIcon } from '@heroicons/react/24/solid';
import { MediaRequestStatus } from '@server/constants/media';
import type { UserPushSubscription } from '@server/entity/UserPushSubscription';
import type { RequestResultsResponse } from '@server/interfaces/api/requestInterfaces';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import useSWR from 'swr';

interface RequestCounts {
  pending: number;
  processing: number;
  failed: number;
  available: number;
  completed: number;
}

const NOTIFY_DISMISSED_KEY = 'xmage-notify-prompt-dismissed';

/** A finished request stays on the home page this long, then drops off. */
const RECENT_DAYS = 7;

type HomeRequest = RequestResultsResponse['results'][number];

/**
 * In-progress requests always show. Finished ones (ready or declined) show
 * only while they are news.
 */
const isWorthShowing = (request: HomeRequest) => {
  if (isRemoved(request)) return false;

  const finished =
    getTimelineStep(request) === 3 ||
    request.status === MediaRequestStatus.DECLINED;
  if (!finished) return true;

  const finishedAt =
    (request.status !== MediaRequestStatus.DECLINED &&
      request.media?.mediaAddedAt) ||
    request.updatedAt;
  return (
    Date.now() - new Date(finishedAt).getTime() <
    RECENT_DAYS * 24 * 60 * 60 * 1000
  );
};

const linkClass =
  'font-medium text-gray-200 underline decoration-gray-600 underline-offset-4 hover:text-white';

/**
 * The strip above the posters on the home page. It stays small on purpose:
 * the storage notice (in the layout) is the one prominent item, and browsing
 * starts right below this.
 */
const MediaDashboard = ({ user }: { user?: User }) => {
  const { hasPermission } = useUser();
  const { currentSettings } = useSettings();
  const isAdmin = hasPermission(Permission.ADMIN);
  const [notifyDismissed, setNotifyDismissed] = useState(true);

  useEffect(() => {
    setNotifyDismissed(
      window.localStorage.getItem(NOTIFY_DISMISSED_KEY) === 'true'
    );
  }, []);

  const { data: requests } = useSWR<RequestResultsResponse>(
    user
      ? `/api/v1/request?filter=all&take=20&sort=modified&skip=0&requestedBy=${user.id}`
      : null
  );
  const { data: pushSubscriptions } = useSWR<UserPushSubscription[]>(
    user && !notifyDismissed
      ? `/api/v1/user/${user.id}/pushSubscriptions`
      : null
  );
  const { data: requestCounts } = useSWR<RequestCounts>(
    isAdmin ? '/api/v1/request/count' : null,
    { refreshInterval: 60000 }
  );

  const showNotifyPrompt =
    !notifyDismissed &&
    pushSubscriptions?.length === 0 &&
    currentSettings.enablePushRegistration;
  const needsAttention =
    isAdmin &&
    requestCounts &&
    (requestCounts.pending > 0 || requestCounts.failed > 0);
  const shownRequests = (requests?.results ?? [])
    .filter(isWorthShowing)
    .slice(0, 4);
  const hasRequests = shownRequests.length > 0;

  if (!showNotifyPrompt && !needsAttention && !hasRequests) {
    return null;
  }

  return (
    <section className="mb-6" data-testid="home-dashboard">
      {needsAttention && (
        <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-gray-700/70 pb-3 text-sm text-gray-300">
          <span>
            {[
              requestCounts.pending > 0 &&
                `${requestCounts.pending} awaiting approval`,
              requestCounts.failed > 0 && `${requestCounts.failed} failed`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
          <Link href="/requests" className={linkClass}>
            Review requests
          </Link>
        </div>
      )}

      {showNotifyPrompt && (
        <div className="mb-3 flex items-center gap-3 border-b border-gray-700/70 pb-3 text-sm text-gray-300">
          <span className="min-w-0 flex-1">
            Get a notification when your requests are ready.{' '}
            <Link
              href="/profile/settings/notifications/webpush"
              className={linkClass}
            >
              Set it up
            </Link>
          </span>
          <button
            type="button"
            aria-label="Dismiss"
            className="shrink-0 text-gray-500 hover:text-white"
            onClick={() => {
              window.localStorage.setItem(NOTIFY_DISMISSED_KEY, 'true');
              setNotifyDismissed(true);
            }}
          >
            <XMarkIcon className="h-4 w-4" />
          </button>
        </div>
      )}

      {hasRequests && (
        <>
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="text-base font-semibold text-gray-100">
              Your requests
            </h2>
            <Link href="/requests" className={`text-sm ${linkClass}`}>
              View all
            </Link>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {shownRequests.map((request) => (
              <RequestSummary
                key={request.id}
                request={request}
                ready={getTimelineStep(request) === 3}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
};

export default MediaDashboard;
