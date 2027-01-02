import defineMessages from '@app/utils/defineMessages';
import { ArrowPathIcon } from '@heroicons/react/24/outline';
import { OLD_MOVIE_ROOT_FOLDER } from '@server/utils/movieRootFolder';
import { useState } from 'react';
import { useIntl } from 'react-intl';

const messages = defineMessages('components.RequestModal', {
  findInPlex: 'Find it in Plex',
  newMoviesDestination: 'New Movies',
  oldMoviesDestination: 'Old Movies',
  plexLibraryHint:
    'After it downloads, select this library in the Plex sidebar.',
  showPlexLibrary: 'Show me',
});

const NEW_MOVIE_ROOT_FOLDER = 'O:\\movies\\HD';

const PlexLibraryGuide = ({ folder }: { folder?: string }) => {
  const intl = useIntl();
  const [replay, setReplay] = useState(0);
  const path = (folder || NEW_MOVIE_ROOT_FOLDER)
    .replace(/\//g, '\\')
    .replace(/\\+$/, '')
    .toLowerCase();
  const old = path === OLD_MOVIE_ROOT_FOLDER.toLowerCase();
  if (!old && path !== NEW_MOVIE_ROOT_FOLDER.toLowerCase()) {
    return null;
  }

  // Position the arrow tip in the original screenshot's coordinate system.
  const y = old ? 232 : 132;
  return (
    <div className="mt-5 flex items-center overflow-hidden rounded-lg border border-amber-400/80 bg-gray-900 text-left">
      <svg
        key={[y, replay].join('-')}
        aria-hidden="true"
        viewBox="0 0 246 404"
        data-playback={replay ? 'manual' : 'auto'}
        className="plex-library-demo pointer-events-none w-[48%] max-w-[190px] shrink-0 overflow-hidden bg-[#171717]"
      >
        <image
          href="/images/plex-library-sidebar.png"
          width="246"
          height="404"
        />
        <rect
          className="plex-library-selection"
          x="5"
          y={y - 22}
          width="236"
          height="44"
          rx="5"
          fill="#ffb800"
          fillOpacity=".22"
          stroke="#ffc540"
          strokeWidth="3"
        />
        <g transform={`translate(144 ${y - 6})`}>
          <circle
            className="plex-library-click"
            r="21"
            stroke="#fff"
            fill="none"
            strokeWidth="2.5"
            opacity="0"
          />
          <path
            className={
              old
                ? 'plex-library-arrow'
                : 'plex-library-arrow plex-library-arrow-up'
            }
            d="M0 0V24L6.5 17.5 11.2 28 16 25.8 11.3 15.5H21Z"
            fill="#fff"
            stroke="#101010"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </g>
      </svg>
      <div className="min-w-0 px-3 py-3 sm:px-7">
        <div role="status" aria-atomic="true">
          <div className="text-xs font-semibold uppercase tracking-wider text-amber-300">
            {intl.formatMessage(messages.findInPlex)}
          </div>
          <div className="mt-1 text-xl font-bold leading-tight text-white sm:text-3xl">
            {intl.formatMessage(
              old
                ? messages.oldMoviesDestination
                : messages.newMoviesDestination
            )}
          </div>
          <div className="mt-2 max-w-xs text-xs leading-snug text-gray-200 sm:text-sm">
            {intl.formatMessage(messages.plexLibraryHint)}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setReplay((n) => n + 1)}
          className="mt-3 inline-flex min-h-10 items-center gap-2 rounded border border-gray-600 bg-gray-800 px-3 text-sm font-medium text-gray-100 hover:bg-gray-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300"
        >
          <ArrowPathIcon className="h-4 w-4" aria-hidden="true" />
          {intl.formatMessage(messages.showPlexLibrary)}
        </button>
      </div>
    </div>
  );
};

export default PlexLibraryGuide;
