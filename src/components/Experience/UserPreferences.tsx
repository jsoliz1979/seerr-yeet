import type { XmagePreferences } from '@app/hooks/useXmagePreferences';

const genres = [
  { id: 28, name: 'Action' },
  { id: 12, name: 'Adventure' },
  { id: 16, name: 'Animation' },
  { id: 35, name: 'Comedy' },
  { id: 80, name: 'Crime' },
  { id: 99, name: 'Documentary' },
  { id: 18, name: 'Drama' },
  { id: 10751, name: 'Family' },
  { id: 14, name: 'Fantasy' },
  { id: 27, name: 'Horror' },
  { id: 9648, name: 'Mystery' },
  { id: 10749, name: 'Romance' },
  { id: 878, name: 'Science Fiction' },
  { id: 53, name: 'Thriller' },
];

type Taste = 'more' | 'less' | 'neutral';

const tasteOf = (preferences: XmagePreferences, id: number): Taste =>
  preferences.favoriteGenres.includes(id)
    ? 'more'
    : preferences.hiddenGenres.includes(id)
      ? 'less'
      : 'neutral';

/** One click moves a genre on: no preference, more of it, less of it. */
const nextTaste: Record<Taste, Taste> = {
  neutral: 'more',
  more: 'less',
  less: 'neutral',
};

/**
 * The "My tastes" part of Help Me Choose. Choices are kept on this device and
 * saved as soon as they change, so there is no save button.
 */
const TasteSettings = ({
  preferences,
  onChange,
}: {
  preferences: XmagePreferences;
  onChange: (next: XmagePreferences) => void;
}) => {
  const setTaste = (id: number, taste: Taste) =>
    onChange({
      ...preferences,
      favoriteGenres: [
        ...preferences.favoriteGenres.filter((item) => item !== id),
        ...(taste === 'more' ? [id] : []),
      ],
      hiddenGenres: [
        ...preferences.hiddenGenres.filter((item) => item !== id),
        ...(taste === 'less' ? [id] : []),
      ],
    });

  return (
    <div data-testid="taste-settings">
      <p className="text-sm text-gray-400">
        Click a genre once for more of it, twice for less, a third time to
        clear. Saved on this device only.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {genres.map((genre) => {
          const taste = tasteOf(preferences, genre.id);
          return (
            <button
              key={genre.id}
              type="button"
              aria-label={`${genre.name}: ${
                taste === 'more'
                  ? 'more'
                  : taste === 'less'
                    ? 'less'
                    : 'no preference'
              }`}
              onClick={() => setTaste(genre.id, nextTaste[taste])}
              className={`rounded-sm border px-3 py-1.5 text-sm transition ${
                taste === 'more'
                  ? 'border-gray-200 font-semibold text-white'
                  : taste === 'less'
                    ? 'border-gray-700 text-gray-500 line-through'
                    : 'border-gray-700 text-gray-300 hover:border-gray-500'
              }`}
            >
              {taste === 'more' && <span aria-hidden="true">+ </span>}
              {genre.name}
            </button>
          );
        })}
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="block text-sm text-gray-300">
          <span className="mb-1 block font-semibold text-gray-100">Anime</span>
          <select
            value={preferences.animePreference}
            onChange={(event) =>
              onChange({
                ...preferences,
                animePreference: event.target
                  .value as XmagePreferences['animePreference'],
              })
            }
          >
            <option value="normal">Show normally</option>
            <option value="more">Show me more anime</option>
            <option value="hide">Hide anime suggestions</option>
          </select>
        </label>

        <label className="flex cursor-pointer items-start gap-3 text-sm text-gray-300">
          <input
            type="checkbox"
            aria-label="Favor family-friendly suggestions"
            checked={preferences.familyFriendly}
            onChange={(event) =>
              onChange({ ...preferences, familyFriendly: event.target.checked })
            }
            className="mt-1 h-5 w-5"
          />
          <span>
            <span className="block font-semibold text-gray-100">
              Family-friendly suggestions
            </span>
            Favor family and animation picks.
          </span>
        </label>
      </div>
    </div>
  );
};

export default TasteSettings;
