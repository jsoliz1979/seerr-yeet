import PlainRequestStatus from '@app/components/Experience/PlainRequestStatus';
import { CheckCircleIcon, FilmIcon } from '@heroicons/react/24/solid';
import { MediaRequestStatus, MediaStatus } from '@server/constants/media';
import type { RequestResultsResponse } from '@server/interfaces/api/requestInterfaces';
import Link from 'next/link';
import useSWR from 'swr';

export type RequestResult = RequestResultsResponse['results'][number];

interface MediaDetails {
  title?: string;
  name?: string;
  releaseDate?: string;
  firstAirDate?: string;
}

/** True when the files behind a request have since been deleted. */
export const isRemoved = (request: RequestResult) =>
  (request.is4k ? request.media?.status4k : request.media?.status) ===
  MediaStatus.DELETED;

export const getTimelineStep = (request: RequestResult) => {
  const mediaStatus = request.is4k
    ? request.media?.status4k
    : request.media?.status;
  const downloads = request.is4k
    ? request.media?.downloadStatus4k
    : request.media?.downloadStatus;

  if (request.status === MediaRequestStatus.FAILED) return -1;
  if (request.status === MediaRequestStatus.PENDING) return 0;
  if (
    request.status === MediaRequestStatus.COMPLETED ||
    mediaStatus === MediaStatus.AVAILABLE
  ) {
    return 3;
  }
  if (
    (downloads?.length ?? 0) > 0 ||
    mediaStatus === MediaStatus.PROCESSING ||
    mediaStatus === MediaStatus.PARTIALLY_AVAILABLE
  ) {
    return 2;
  }
  return 1;
};

const RequestSummary = ({
  request,
  ready = false,
}: {
  request: RequestResult;
  ready?: boolean;
}) => {
  const mediaType = request.media?.mediaType === 'tv' ? 'Series' : 'Movie';
  const detailsEndpoint =
    request.media?.mediaType === 'tv'
      ? `/api/v1/tv/${request.media.tmdbId}`
      : `/api/v1/movie/${request.media?.tmdbId}`;
  const { data: details } = useSWR<MediaDetails>(
    request.media?.tmdbId ? detailsEndpoint : null
  );
  const title =
    details?.title ?? details?.name ?? `${mediaType} #${request.id}`;
  const releaseYear = Number(
    (details?.releaseDate ?? details?.firstAirDate)?.slice(0, 4)
  );
  const plexLibrary =
    request.media?.mediaType === 'tv'
      ? 'TV Shows'
      : Number.isFinite(releaseYear) && releaseYear < new Date().getFullYear()
        ? 'Old Movies'
        : 'New Movies';
  const currentStep = getTimelineStep(request);
  const downloads =
    (request.is4k
      ? request.media?.downloadStatus4k
      : request.media?.downloadStatus) ?? [];
  const mediaStatus = request.is4k
    ? request.media?.status4k
    : request.media?.status;
  const steps = ['Requested', 'Approved', 'Downloading', 'Available'];

  return (
    <Link
      href={
        request.media?.mediaType === 'tv'
          ? `/tv/${request.media.tmdbId}`
          : `/movie/${request.media?.tmdbId}`
      }
      className={`block rounded border p-3 transition hover:bg-gray-800 ${
        ready
          ? 'border-gray-700 bg-gray-800/40 hover:border-green-400/60'
          : 'border-gray-700 bg-gray-800/40 hover:border-gray-500'
      }`}
    >
      <div className="flex items-center gap-3">
        <div className="shrink-0">
          {ready ? (
            <CheckCircleIcon className="h-5 w-5 text-green-300" />
          ) : (
            <FilmIcon className="h-5 w-5 text-gray-400" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-gray-100">
            {title}
          </div>
          {ready ? (
            <div className="mt-0.5 flex items-center gap-1 text-xs text-green-300">
              Ready in Plex • {plexLibrary}
            </div>
          ) : (
            <PlainRequestStatus
              compact
              requestStatus={request.status}
              mediaStatus={mediaStatus}
              downloads={downloads}
              releaseDate={details?.releaseDate ?? details?.firstAirDate}
            />
          )}
        </div>
      </div>
      {!ready && (
        <div className="mt-3 grid grid-cols-4 gap-1">
          {steps.map((step, index) => (
            <div key={step} className="min-w-0">
              <div
                className={`mb-1 h-1 rounded-sm ${
                  currentStep === -1
                    ? 'bg-red-500/60'
                    : index <= currentStep
                      ? 'bg-cyan-400'
                      : 'bg-gray-700'
                }`}
              />
              <div
                className={`truncate text-[9px] ${
                  index <= currentStep ? 'text-gray-300' : 'text-gray-600'
                }`}
              >
                {currentStep === -1 && index === 0 ? 'Failed' : step}
              </div>
            </div>
          ))}
        </div>
      )}
      {!ready && downloads.length > 0 && (
        <div className="mt-2 h-1.5 overflow-hidden rounded-sm bg-gray-700">
          <div
            className="h-full bg-cyan-400"
            style={{
              width: `${Math.round(
                ((downloads.reduce((sum, item) => sum + item.size, 0) -
                  downloads.reduce((sum, item) => sum + item.sizeLeft, 0)) /
                  Math.max(
                    1,
                    downloads.reduce((sum, item) => sum + item.size, 0)
                  )) *
                  100
              )}%`,
            }}
          />
        </div>
      )}
    </Link>
  );
};

export default RequestSummary;
