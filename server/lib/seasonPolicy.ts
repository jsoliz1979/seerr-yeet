import PlexAPI from '@server/api/plexapi';
import PlexTvAPI from '@server/api/plextv';
import TheMovieDb from '@server/api/themoviedb';
import type { TmdbTvDetails } from '@server/api/themoviedb/interfaces';
import { MediaRequestStatus, MediaStatus } from '@server/constants/media';
import { MediaServerType } from '@server/constants/server';
import { getRepository } from '@server/datasource';
import type Media from '@server/entity/Media';
import { User } from '@server/entity/User';
import { getSettings } from '@server/lib/settings';

export const singleSeasonMessage = 'Choose exactly one season per request.';

export function isSingleSeason(value: unknown): value is [number] {
  return (
    Array.isArray(value) &&
    value.length === 1 &&
    Number.isSafeInteger(value[0]) &&
    value[0] >= 0
  );
}

export class SeasonPolicyError extends Error {}

const unavailable =
  'Could not verify your Plex watch status. Sign in with Plex and try again.';

// Check the owner across both qualities. Ignore only the pending request being
// replaced, or the exact request being approved/retried.
export async function seasonBlockReason(
  media: Media,
  ownerId: number,
  excludeId?: number,
  show?: Pick<TmdbTvDetails, 'seasons'>
): Promise<string | undefined> {
  const librarySeasons = new Map(
    (media.seasons ?? []).map((season) => [season.seasonNumber, season])
  );
  const required = new Set<number>();
  for (const request of media.requests ?? []) {
    if (
      request.id === excludeId ||
      request.requestedBy.id !== ownerId ||
      request.status === MediaRequestStatus.DECLINED ||
      request.status === MediaRequestStatus.FAILED
    )
      continue;
    if (request.status === MediaRequestStatus.PENDING) {
      return 'You already have a pending request for this series. Edit or cancel it first.';
    }
    const statusKey = request.is4k ? 'status4k' : 'status';
    for (const season of request.seasons) {
      // A replacement download can still have the old DELETED library flag
      // until Plex sees files. Only exempt finished requests or finished
      // seasons within an older multi-season request.
      const finished =
        request.status === MediaRequestStatus.COMPLETED ||
        season.status === MediaRequestStatus.COMPLETED;
      if (
        finished &&
        librarySeasons.get(season.seasonNumber)?.[statusKey] ===
          MediaStatus.DELETED
      ) {
        continue;
      }
      required.add(season.seasonNumber);
    }
  }
  if (!required.size) return;

  const keys = [
    ...new Set(
      [media.ratingKey, media.ratingKey4k].filter(
        (key): key is string => !!key && /^\d+$/.test(key)
      )
    ),
  ];
  if (!keys.length)
    return 'Your previous season must be available and watched in Plex first.';

  try {
    const settings = getSettings();
    const machine = settings.plex.machineId;
    if (!machine || settings.main.mediaServerType !== MediaServerType.PLEX)
      return unavailable;
    const owner = await getRepository(User).findOneOrFail({
      where: { id: ownerId },
      select: { id: true, plexId: true, plexToken: true },
    });
    if (!owner.plexId || !owner.plexToken) return unavailable;
    const account = new PlexTvAPI(owner.plexToken, 5000);
    if ((await account.getUser()).id !== owner.plexId) return unavailable;
    const device = (await account.getDevices()).find(
      (d) => d.clientIdentifier === machine && d.provides.includes('server')
    );
    // Shared servers issue a per-user resource token. Never fall back to
    // the library owner's credentials for another account.
    const token =
      device?.accessToken || (device?.owned ? owner.plexToken : undefined);
    if (!token) return unavailable;
    const plex = new PlexAPI({ plexToken: token, timeout: 5000 });
    if ((await plex.getStatus()).MediaContainer.machineIdentifier !== machine)
      return unavailable;
    const details =
      show ?? (await new TheMovieDb().getTvShow({ tvId: media.tmdbId }));
    const results = await Promise.allSettled(
      keys.map((key) => plex.getShowEpisodes(key))
    );
    const watched = new Map<number, Set<number>>();
    if (results.every((result) => result.status === 'rejected'))
      return unavailable;
    for (const result of results) {
      if (result.status !== 'fulfilled') continue;
      for (const episode of result.value) {
        if (
          episode.type !== 'episode' ||
          !(episode.viewCount && episode.viewCount > 0)
        )
          continue;
        const numbers = watched.get(episode.parentIndex) ?? new Set<number>();
        numbers.add(episode.index);
        watched.set(episode.parentIndex, numbers);
      }
    }
    for (const sn of [...required].sort((a, b) => a - b)) {
      const total = details.seasons.find(
        (s) => s.season_number === sn
      )?.episode_count;
      if (!total || !Number.isSafeInteger(total) || total < 1)
        return unavailable;
      const season = await new TheMovieDb().getTvSeason({
        tvId: media.tmdbId,
        seasonNumber: sn,
      });
      const expected = new Set(season.episodes.map((ep) => ep.episode_number));
      if (
        expected.size !== total ||
        season.season_number !== sn ||
        [...expected].some((n) => !Number.isSafeInteger(n) || n < 0)
      )
        return unavailable;
      const done = [...expected].filter((n) => watched.get(sn)?.has(n)).length;
      if (done < total) {
        const label = sn === 0 ? 'Specials' : 'Season ' + sn;
        return (
          'Finish ' +
          label +
          ' in Plex to request another season (' +
          done +
          ' of ' +
          total +
          ' watched).'
        );
      }
    }
  } catch {
    return unavailable;
  }
}

export async function checkSeasonRequest(
  media: Media,
  ownerId: number,
  seasons: unknown,
  excludeId?: number,
  show?: Pick<TmdbTvDetails, 'seasons'>
): Promise<void> {
  if (!isSingleSeason(seasons))
    throw new SeasonPolicyError(singleSeasonMessage);
  const details =
    show ?? (await new TheMovieDb().getTvShow({ tvId: media.tmdbId }));
  if (
    (!getSettings().main.enableSpecialEpisodes && seasons[0] === 0) ||
    !details.seasons.some(
      (s) => s.season_number === seasons[0] && s.episode_count > 0
    )
  ) {
    throw new SeasonPolicyError('Choose a season with episodes.');
  }
  const reason = await seasonBlockReason(media, ownerId, excludeId, details);
  // Detailed progress is returned only by the owner's private eligibility endpoint.
  if (reason)
    throw new SeasonPolicyError(
      'The requester must finish their previous season in Plex before requesting another.'
    );
}
