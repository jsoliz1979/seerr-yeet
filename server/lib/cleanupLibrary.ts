import RadarrAPI from '@server/api/servarr/radarr';
import SonarrAPI from '@server/api/servarr/sonarr';
import type { CleanupMediaType } from '@server/entity/CleanupFlag';
import { getSettings } from '@server/lib/settings';
import logger from '@server/logger';

export interface CleanupLibraryItem {
  mediaType: CleanupMediaType;
  /** TMDB id for movies, TVDB id for series. */
  externalId: number;
  title: string;
  year: number | null;
  sizeOnDisk: number;
  poster: string | null;
  posterType: 'tmdb' | 'tvdb' | null;
}

export interface CleanupLibrary {
  items: CleanupLibraryItem[];
  /** False when one of the download servers could not be read. */
  complete: boolean;
}

const CACHE_MS = 5 * 60 * 1000;

let cached: { expires: number; library: CleanupLibrary } | null = null;

const pickPoster = (
  images: { coverType: string; remoteUrl?: string }[] | undefined,
  fallback?: string
): Pick<CleanupLibraryItem, 'poster' | 'posterType'> => {
  const url =
    images?.find((image) => image.coverType === 'poster')?.remoteUrl ??
    fallback;

  if (url?.startsWith('https://image.tmdb.org/')) {
    return {
      poster: url.replace(/\/t\/p\/[^/]+\//, '/t/p/w154/'),
      posterType: 'tmdb',
    };
  }

  if (url?.startsWith('https://artworks.thetvdb.com/')) {
    return { poster: url, posterType: 'tvdb' };
  }

  return { poster: null, posterType: null };
};

const loadLibrary = async (): Promise<CleanupLibrary> => {
  const settings = getSettings();
  const items = new Map<string, CleanupLibraryItem>();
  let complete = true;

  const add = (item: CleanupLibraryItem) => {
    const key = `${item.mediaType}:${item.externalId}`;
    const existing = items.get(key);

    if (existing) {
      // The same title on a second server (for example a 4K copy).
      existing.sizeOnDisk += item.sizeOnDisk;
      return;
    }

    items.set(key, item);
  };

  await Promise.all([
    ...settings.radarr.map(async (server) => {
      try {
        const radarr = new RadarrAPI({
          apiKey: server.apiKey,
          url: RadarrAPI.buildUrl(server, '/api/v3'),
        });

        for (const movie of await radarr.getMovies()) {
          const sizeOnDisk = movie.sizeOnDisk ?? movie.movieFile?.size ?? 0;

          if (!movie.tmdbId || sizeOnDisk <= 0) continue;

          add({
            mediaType: 'movie',
            externalId: movie.tmdbId,
            title: movie.title,
            year: movie.year || null,
            sizeOnDisk,
            ...pickPoster(movie.images),
          });
        }
      } catch (error) {
        complete = false;
        logger.warn('Unable to read the movie library for clean-up.', {
          label: 'Cleanup',
          server: server.name,
          errorMessage: error.message,
        });
      }
    }),
    ...settings.sonarr.map(async (server) => {
      try {
        const sonarr = new SonarrAPI({
          apiKey: server.apiKey,
          url: SonarrAPI.buildUrl(server, '/api/v3'),
        });

        for (const series of await sonarr.getSeries()) {
          const sizeOnDisk = series.statistics?.sizeOnDisk ?? 0;

          if (!series.tvdbId || sizeOnDisk <= 0) continue;

          add({
            mediaType: 'tv',
            externalId: series.tvdbId,
            title: series.title,
            year: series.year || null,
            sizeOnDisk,
            ...pickPoster(series.images, series.remotePoster),
          });
        }
      } catch (error) {
        complete = false;
        logger.warn('Unable to read the series library for clean-up.', {
          label: 'Cleanup',
          server: server.name,
          errorMessage: error.message,
        });
      }
    }),
  ]);

  return {
    items: [...items.values()].sort((a, b) => b.sizeOnDisk - a.sizeOnDisk),
    complete,
  };
};

/**
 * Everything on disk that Radarr and Sonarr know about, largest first.
 * Wrapped in an object so tests can replace `get`.
 */
const cleanupLibrary = {
  get: async (): Promise<CleanupLibrary> => {
    if (cached && cached.expires > Date.now()) {
      return cached.library;
    }

    const library = await loadLibrary();

    // Only keep a full read, so a server that was briefly down is retried.
    cached = library.complete
      ? { expires: Date.now() + CACHE_MS, library }
      : null;

    return library;
  },
  clearCache: (): void => {
    cached = null;
  },
};

export default cleanupLibrary;
