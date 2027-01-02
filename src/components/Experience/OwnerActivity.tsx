import PageTitle from '@app/components/Common/PageTitle';
import RequestSummary from '@app/components/Discover/MediaDashboard/RequestSummary';
import PlexLibraryRows from '@app/components/Discover/PlexLibraryRows';
import { Permission, useUser } from '@app/hooks/useUser';
import type { RequestResultsResponse } from '@server/interfaces/api/requestInterfaces';
import Link from 'next/link';
import useSWR from 'swr';

interface PlexSession {
  id: string;
  user: string;
  player: string;
  state: string;
  title: string;
  subtitle?: string;
  progress: number;
  playback: 'Direct Play' | 'Direct Stream' | 'Transcoding';
}

interface PlexSessionsResponse {
  sessions: PlexSession[];
  connected: boolean;
}

interface RequestCounts {
  pending: number;
  processing: number;
  failed: number;
  available: number;
  completed: number;
}

/**
 * Owner and administrator view of what the server is doing right now.
 * These panels used to sit on the home page.
 */
const OwnerActivity = () => {
  const { user, hasPermission } = useUser();
  const isOwner = user?.id === 1;
  const isAdmin = hasPermission(Permission.ADMIN);

  const { data: requestCounts } = useSWR<RequestCounts>(
    isAdmin ? '/api/v1/request/count' : null,
    { refreshInterval: 30000 }
  );
  const { data: failedRequests } = useSWR<RequestResultsResponse>(
    isAdmin ? '/api/v1/request?filter=failed&take=6&sort=modified&skip=0' : null
  );
  const { data: plexSessions, error: plexSessionsError } =
    useSWR<PlexSessionsResponse>(
      isOwner ? '/api/v1/service/plex/sessions' : null,
      { refreshInterval: 15000, errorRetryCount: 2 }
    );

  if (!isAdmin) {
    return (
      <>
        <PageTitle title="Activity" />
        <p className="mt-8 text-sm text-gray-400">
          This page is for the site owner.
        </p>
      </>
    );
  }

  const counts = [
    { label: 'Awaiting approval', value: requestCounts?.pending },
    { label: 'Processing', value: requestCounts?.processing },
    { label: 'Failed', value: requestCounts?.failed },
    { label: 'Available', value: requestCounts?.completed },
  ];

  return (
    <>
      <PageTitle title="Activity" />
      <div className="mx-auto max-w-5xl">
        <h1 className="text-2xl font-bold text-white">Activity</h1>
        <p className="mt-1 text-sm text-gray-400">
          What the server is doing right now. Only you can see this page.
        </p>

        <section className="mt-6">
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="text-base font-semibold text-gray-100">Requests</h2>
            <Link
              href="/requests"
              className="text-sm font-medium text-gray-200 underline decoration-gray-600 underline-offset-4 hover:text-white"
            >
              View all
            </Link>
          </div>
          <dl className="grid grid-cols-2 border-l border-t border-gray-700 sm:grid-cols-4">
            {counts.map((item) => (
              <div
                key={item.label}
                className="border-b border-r border-gray-700 px-4 py-3"
              >
                <dt className="text-xs text-gray-400">{item.label}</dt>
                <dd
                  className={`mt-0.5 text-2xl font-bold ${
                    item.label === 'Failed' && (item.value ?? 0) > 0
                      ? 'text-red-300'
                      : 'text-white'
                  }`}
                >
                  {item.value ?? '—'}
                </dd>
              </div>
            ))}
          </dl>

          <h3 className="mb-2 mt-5 text-sm font-semibold text-gray-200">
            Needs attention
          </h3>
          {failedRequests && failedRequests.results.length > 0 ? (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {failedRequests.results.map((request) => (
                <RequestSummary key={request.id} request={request} />
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-400">
              {failedRequests ? 'No failed requests.' : 'Checking…'}
            </p>
          )}
        </section>

        {isOwner && (
          <section className="mt-8">
            <h2 className="mb-2 text-base font-semibold text-gray-100">
              Now playing in Plex
            </h2>
            <div className="space-y-2">
              {(plexSessions?.sessions ?? []).map((session) => (
                <div
                  key={session.id}
                  className="rounded border border-gray-700 bg-gray-800/40 p-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-white">
                        {session.user} - {session.title}
                      </div>
                      <div className="truncate text-xs text-gray-400">
                        {session.subtitle || session.player}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 text-xs font-semibold ${
                        session.playback === 'Transcoding'
                          ? 'text-amber-300'
                          : 'text-gray-300'
                      }`}
                    >
                      {session.playback}
                    </span>
                  </div>
                  <div className="mt-2 h-1 overflow-hidden rounded-sm bg-gray-700">
                    <div
                      className="h-full bg-cyan-400"
                      style={{ width: `${session.progress}%` }}
                    />
                  </div>
                </div>
              ))}
              {plexSessions && plexSessions.sessions.length === 0 && (
                <p className="text-sm text-gray-400">
                  {plexSessions.connected
                    ? 'Nothing is being played right now.'
                    : 'Plex activity is temporarily unavailable.'}
                </p>
              )}
              {!plexSessions && !plexSessionsError && (
                <p className="text-sm text-gray-400">Checking Plex activity…</p>
              )}
              {plexSessionsError && (
                <p className="text-sm text-red-200">
                  Plex activity could not be loaded. It will retry
                  automatically.
                </p>
              )}
            </div>
          </section>
        )}

        {isOwner && (
          <section className="mt-8">
            <PlexLibraryRows />
          </section>
        )}
      </div>
    </>
  );
};

export default OwnerActivity;
