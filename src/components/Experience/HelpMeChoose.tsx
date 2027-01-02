import Button from '@app/components/Common/Button';
import ListView from '@app/components/Common/ListView';
import PageTitle from '@app/components/Common/PageTitle';
import TasteSettings from '@app/components/Experience/UserPreferences';
import useXmagePreferences from '@app/hooks/useXmagePreferences';
import { ArrowPathIcon, FaceSmileIcon } from '@heroicons/react/24/solid';
import type { MovieResult, TvResult } from '@server/models/Search';
import { useMemo, useState } from 'react';
import useSWR from 'swr';

interface DiscoverResponse {
  results: (MovieResult | TvResult)[];
}

type Mood = 'funny' | 'action' | 'scary' | 'relaxing' | 'surprise';
type Age = 'new' | 'classic' | 'either';
type MediaKind = 'movie' | 'tv';

const moodGenres: Record<Mood, { movie: number; tv: number }> = {
  funny: { movie: 35, tv: 35 },
  action: { movie: 28, tv: 10759 },
  scary: { movie: 27, tv: 9648 },
  relaxing: { movie: 10751, tv: 18 },
  surprise: { movie: 0, tv: 0 },
};

const HelpMeChoose = () => {
  const { preferences, setPreferences } = useXmagePreferences();
  const [mediaKind, setMediaKind] = useState<MediaKind>('movie');
  const [mood, setMood] = useState<Mood>('funny');
  const [age, setAge] = useState<Age>('either');
  const [shortOnly, setShortOnly] = useState(false);
  const [seed, setSeed] = useState(0);
  const [started, setStarted] = useState(false);

  const queryUrl = useMemo(() => {
    if (!started) return null;

    const now = new Date();
    const currentYear = now.getFullYear();
    const params = new URLSearchParams({
      page: String((seed % 4) + 1),
      sortBy: seed % 2 ? 'vote_average.desc' : 'popularity.desc',
      voteCountGte: '75',
    });

    let genre = moodGenres[mood][mediaKind];
    if (mood === 'surprise' && preferences.favoriteGenres.length > 0) {
      genre =
        preferences.favoriteGenres[seed % preferences.favoriteGenres.length];
    }
    if (preferences.familyFriendly) genre = 10751;
    if (preferences.animePreference === 'more') genre = 16;
    if (genre) params.set('genre', String(genre));
    if (shortOnly)
      params.set('withRuntimeLte', mediaKind === 'movie' ? '120' : '50');

    if (age === 'new') {
      const field =
        mediaKind === 'movie' ? 'primaryReleaseDateGte' : 'firstAirDateGte';
      params.set(field, `${currentYear - 2}-01-01`);
    } else if (age === 'classic') {
      const field =
        mediaKind === 'movie' ? 'primaryReleaseDateLte' : 'firstAirDateLte';
      params.set(field, `${currentYear - 10}-12-31`);
    }

    return `/api/v1/discover/${mediaKind === 'movie' ? 'movies' : 'tv'}?${params}`;
  }, [age, mediaKind, mood, preferences, seed, shortOnly, started]);

  const { data, isLoading } = useSWR<DiscoverResponse>(queryUrl);
  const suggestions = (data?.results ?? [])
    .filter((title) => {
      const genreIds = 'genreIds' in title ? (title.genreIds ?? []) : [];
      return !genreIds.some((id) => preferences.hiddenGenres.includes(id));
    })
    .slice(0, 5);

  const choose = () => {
    setStarted(true);
    setSeed((current) => current + 1);
  };

  const choiceClass = (selected: boolean) =>
    `rounded-sm border px-3 py-1.5 text-sm transition ${
      selected
        ? 'border-gray-200 font-semibold text-white'
        : 'border-gray-700 text-gray-300 hover:border-gray-500'
    }`;
  const tasteCount =
    preferences.favoriteGenres.length +
    preferences.hiddenGenres.length +
    (preferences.animePreference !== 'normal' ? 1 : 0) +
    (preferences.familyFriendly ? 1 : 0);

  return (
    <>
      <PageTitle title="Help Me Choose" />
      <div className="mx-auto max-w-5xl">
        <h1 className="text-2xl font-bold text-white">Help Me Choose</h1>
        <p className="mt-1 text-sm text-gray-400">
          Answer a few questions and get five ideas.
        </p>

        <div className="mt-6 divide-y divide-gray-700/70 border-y border-gray-700/70">
          <div
            role="group"
            aria-label="What do you want?"
            className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center"
          >
            <span className="w-40 shrink-0 text-sm font-semibold text-gray-100">
              What do you want?
            </span>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['movie', 'Movie'],
                  ['tv', 'Series'],
                ] as [MediaKind, string][]
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={mediaKind === value}
                  onClick={() => setMediaKind(value)}
                  className={choiceClass(mediaKind === value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div
            role="group"
            aria-label="What mood?"
            className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center"
          >
            <span className="w-40 shrink-0 text-sm font-semibold text-gray-100">
              What mood?
            </span>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['funny', 'Funny'],
                  ['action', 'Action'],
                  ['scary', 'Scary'],
                  ['relaxing', 'Relaxing'],
                  ['surprise', 'Surprise me'],
                ] as [Mood, string][]
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={mood === value}
                  onClick={() => setMood(value)}
                  className={choiceClass(mood === value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div
            role="group"
            aria-label="New or classic?"
            className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center"
          >
            <span className="w-40 shrink-0 text-sm font-semibold text-gray-100">
              New or classic?
            </span>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['new', 'Newer'],
                  ['classic', 'Classic'],
                  ['either', 'Either'],
                ] as [Age, string][]
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={age === value}
                  onClick={() => setAge(value)}
                  className={choiceClass(age === value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-3 py-3 text-sm text-gray-300">
            <input
              type="checkbox"
              aria-label="Keep suggestions reasonably short"
              checked={shortOnly}
              onChange={(event) => setShortOnly(event.target.checked)}
              className="h-5 w-5"
            />
            <span>
              <span className="font-semibold text-gray-100">Keep it short</span>{' '}
              (under two hours, or about 50 minutes an episode)
            </span>
          </label>

          <details id="tastes" className="py-3" data-testid="my-tastes">
            <summary className="cursor-pointer text-sm font-semibold text-gray-100">
              My tastes
              <span className="ml-2 font-normal text-gray-400">
                {tasteCount > 0 ? `${tasteCount} set` : 'optional'}
              </span>
            </summary>
            <div className="mt-3">
              <TasteSettings
                preferences={preferences}
                onChange={setPreferences}
              />
            </div>
          </details>
        </div>

        <div className="mt-5">
          <Button buttonType="primary" onClick={choose}>
            {started ? <ArrowPathIcon /> : <FaceSmileIcon />}
            {started ? 'Give Me Five Different Ideas' : 'Find Five Ideas'}
          </Button>
        </div>

        {started && (
          <div className="mt-8">
            <h2 className="mb-4 text-lg font-semibold text-white">
              Your five picks
            </h2>
            <ListView
              items={suggestions}
              isEmpty={!isLoading && suggestions.length === 0}
              isLoading={isLoading}
              isReachingEnd
              onScrollBottom={() => undefined}
              className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(10rem,1fr))]"
              showStaticMetadata
            />
          </div>
        )}
      </div>
    </>
  );
};

export default HelpMeChoose;
