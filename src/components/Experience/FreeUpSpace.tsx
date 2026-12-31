import CachedImage from '@app/components/Common/CachedImage';
import PageTitle from '@app/components/Common/PageTitle';
import useToasts from '@app/hooks/useToasts';
import { Permission, useUser } from '@app/hooks/useUser';
import { formatBytes } from '@app/utils/formatBytes';
import type {
  CleanupItem,
  CleanupLibraryResponse,
} from '@server/interfaces/api/cleanupInterfaces';
import axios from 'axios';
import { useMemo, useState } from 'react';
import useSWR from 'swr';

type TypeFilter = 'all' | 'movie' | 'tv';
type ViewFilter = 'library' | 'mine' | 'anyone';

const PAGE_SIZE = 60;

const keyOf = (item: Pick<CleanupItem, 'mediaType' | 'externalId'>) =>
  `${item.mediaType}:${item.externalId}`;

const tabClass = (active: boolean) =>
  `border-b-2 px-1 pb-2 text-sm transition ${
    active
      ? 'border-white font-semibold text-white'
      : 'border-transparent text-gray-400 hover:text-gray-200'
  }`;

/**
 * "Free up space": everyone can mark titles they have finished. Marking never
 * deletes anything; the owner reviews the marked list and clears titles out
 * separately.
 */
const FreeUpSpace = () => {
  const { hasPermission } = useUser();
  const { addToast } = useToasts();
  const isAdmin = hasPermission(Permission.ADMIN);
  const { data, error, mutate } = useSWR<CleanupLibraryResponse>(
    '/api/v1/cleanup/library',
    { revalidateOnFocus: false }
  );
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [view, setView] = useState<ViewFilter>('library');
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [busy, setBusy] = useState<Record<string, boolean>>({});

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();

    return (data?.items ?? []).filter(
      (item) =>
        (typeFilter === 'all' || item.mediaType === typeFilter) &&
        (view === 'library' ||
          (view === 'mine' && item.flaggedByMe) ||
          (view === 'anyone' && (item.flaggedBy?.length ?? 0) > 0)) &&
        (!term || item.title.toLowerCase().includes(term))
    );
  }, [data, typeFilter, view, search]);

  const anyone = useMemo(() => {
    const marked = (data?.items ?? []).filter(
      (item) => (item.flaggedBy?.length ?? 0) > 0
    );

    return {
      count: marked.length,
      bytes: marked.reduce((sum, item) => sum + item.sizeOnDisk, 0),
    };
  }, [data]);

  const patchItem = (
    current: CleanupLibraryResponse,
    target: CleanupItem,
    patch: Partial<CleanupItem>
  ): CleanupLibraryResponse => {
    const items = current.items.map((item) =>
      keyOf(item) === keyOf(target) ? { ...item, ...patch } : item
    );
    const mine = items.filter((item) => item.flaggedByMe);

    return {
      ...current,
      items,
      myFlaggedCount: mine.length,
      myFlaggedBytes: mine.reduce((sum, item) => sum + item.sizeOnDisk, 0),
    };
  };

  const toggle = async (item: CleanupItem) => {
    if (!data) return;

    const key = keyOf(item);
    setBusy((state) => ({ ...state, [key]: true }));

    try {
      if (item.flaggedByMe) {
        await axios.delete(
          `/api/v1/cleanup/flag/${item.mediaType}/${item.externalId}`
        );
      } else {
        await axios.post('/api/v1/cleanup/flag', {
          mediaType: item.mediaType,
          externalId: item.externalId,
        });
      }

      // Show the change at once, then pick up names and totals from the server.
      await mutate(patchItem(data, item, { flaggedByMe: !item.flaggedByMe }), {
        revalidate: isAdmin,
      });
    } catch {
      addToast('That could not be saved. Please try again.', {
        appearance: 'error',
        autoDismiss: true,
      });
    } finally {
      setBusy((state) => ({ ...state, [key]: false }));
    }
  };

  const clearMarks = async (item: CleanupItem) => {
    if (!data) return;

    const key = keyOf(item);
    setBusy((state) => ({ ...state, [key]: true }));

    try {
      await axios.delete(
        `/api/v1/cleanup/flags/${item.mediaType}/${item.externalId}`
      );
      await mutate(
        patchItem(data, item, { flaggedByMe: false, flaggedBy: [] }),
        { revalidate: false }
      );
    } catch {
      addToast('The marks could not be cleared. Please try again.', {
        appearance: 'error',
        autoDismiss: true,
      });
    } finally {
      setBusy((state) => ({ ...state, [key]: false }));
    }
  };

  const changeView = (next: ViewFilter) => {
    setView(next);
    setLimit(PAGE_SIZE);
  };

  return (
    <>
      <PageTitle title="Free Up Space" />
      <div className="mx-auto max-w-5xl">
        <h1 className="text-2xl font-bold text-white">Free up space</h1>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-gray-300">
          Finished a show or a movie and don&apos;t need it kept? Mark it here.
          Nothing is deleted when you mark it: the owner reviews the list first.
          The biggest titles are at the top.
        </p>

        {data && (
          <p
            className="mt-3 text-sm text-gray-300"
            data-testid="cleanup-summary"
          >
            {data.myFlaggedCount > 0 ? (
              <>
                You have marked{' '}
                <strong className="font-semibold text-white">
                  {data.myFlaggedCount}{' '}
                  {data.myFlaggedCount === 1 ? 'title' : 'titles'}
                </strong>
                , {formatBytes(data.myFlaggedBytes)} in all.
              </>
            ) : (
              'You have not marked anything yet.'
            )}
            {isAdmin && anyone.count > 0 && (
              <>
                {' '}
                Across everyone:{' '}
                <strong className="font-semibold text-white">
                  {anyone.count} {anyone.count === 1 ? 'title' : 'titles'}
                </strong>
                , {formatBytes(anyone.bytes)} that could be freed.
              </>
            )}
          </p>
        )}

        <div className="mt-5 flex flex-col gap-3 border-b border-gray-700 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex gap-5">
            <button
              type="button"
              className={tabClass(view === 'library')}
              onClick={() => changeView('library')}
            >
              Everything
            </button>
            <button
              type="button"
              className={tabClass(view === 'mine')}
              onClick={() => changeView('mine')}
            >
              Marked by me
            </button>
            {isAdmin && (
              <button
                type="button"
                className={tabClass(view === 'anyone')}
                onClick={() => changeView('anyone')}
              >
                Marked by anyone
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 pb-2">
            <label className="sr-only" htmlFor="cleanup-type">
              Type
            </label>
            <select
              id="cleanup-type"
              value={typeFilter}
              onChange={(event) => {
                setTypeFilter(event.target.value as TypeFilter);
                setLimit(PAGE_SIZE);
              }}
              className="rounded border border-gray-600 bg-gray-800 py-1.5 pl-2 pr-8 text-sm text-gray-100"
            >
              <option value="all">Movies and series</option>
              <option value="movie">Movies</option>
              <option value="tv">Series</option>
            </select>
            <label className="sr-only" htmlFor="cleanup-search">
              Find a title
            </label>
            <input
              id="cleanup-search"
              type="search"
              value={search}
              placeholder="Find a title"
              onChange={(event) => {
                setSearch(event.target.value);
                setLimit(PAGE_SIZE);
              }}
              className="w-40 rounded border border-gray-600 bg-gray-800 px-2 py-1.5 text-sm text-gray-100 placeholder-gray-500 sm:w-56"
            />
          </div>
        </div>

        {error && (
          <p className="mt-6 text-sm text-red-200">
            The library could not be loaded. Please try again in a moment.
          </p>
        )}
        {!data && !error && (
          <p className="mt-6 text-sm text-gray-400">Loading the library…</p>
        )}
        {data && !data.complete && (
          <p className="mt-4 text-sm text-amber-200">
            Part of the library could not be read just now, so this list may be
            missing titles.
          </p>
        )}
        {data && visible.length === 0 && (
          <p className="mt-6 text-sm text-gray-400">
            {view === 'mine'
              ? 'Nothing marked yet. Open “Everything” and mark what you have finished.'
              : view === 'anyone'
                ? 'Nobody has marked anything yet.'
                : 'No titles match.'}
          </p>
        )}

        <ul data-testid="cleanup-list">
          {visible.slice(0, limit).map((item) => {
            const key = keyOf(item);
            const markedBy = item.flaggedBy ?? [];

            return (
              <li
                key={key}
                className="flex items-center gap-3 border-b border-gray-700/70 py-2.5 sm:gap-4"
              >
                <div className="relative h-[66px] w-11 shrink-0 overflow-hidden rounded-sm bg-gray-800">
                  {item.poster && item.posterType && (
                    <CachedImage
                      type={item.posterType}
                      src={item.poster}
                      alt=""
                      fill
                      sizes="44px"
                      style={{ objectFit: 'cover' }}
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-gray-100 sm:text-base">
                    {item.title}
                    {item.year ? (
                      <span className="font-normal text-gray-400">
                        {' '}
                        ({item.year})
                      </span>
                    ) : null}
                  </div>
                  <div className="text-xs text-gray-400">
                    {item.mediaType === 'tv' ? 'Series' : 'Movie'}
                    <span className="sm:hidden">
                      {' · '}
                      {formatBytes(item.sizeOnDisk)}
                    </span>
                  </div>
                  {isAdmin && markedBy.length > 0 && (
                    <div className="mt-0.5 truncate text-xs text-gray-300">
                      Marked by{' '}
                      {markedBy
                        .map((flagger) => flagger.displayName)
                        .join(', ')}
                    </div>
                  )}
                </div>
                <div className="hidden w-20 shrink-0 text-right text-sm tabular-nums text-gray-200 sm:block">
                  {formatBytes(item.sizeOnDisk)}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1 sm:w-56">
                  <button
                    type="button"
                    disabled={busy[key]}
                    aria-pressed={item.flaggedByMe}
                    onClick={() => toggle(item)}
                    className={`rounded border px-3 py-1.5 text-sm transition disabled:opacity-50 ${
                      item.flaggedByMe
                        ? 'border-white bg-white font-semibold text-gray-900 hover:bg-gray-200'
                        : 'border-gray-500 text-gray-100 hover:border-white'
                    }`}
                  >
                    {item.flaggedByMe ? (
                      <>
                        Marked<span className="hidden sm:inline"> · Undo</span>
                      </>
                    ) : (
                      <>
                        <span className="hidden sm:inline">
                          Seen it, OK to delete
                        </span>
                        <span className="sm:hidden">OK to delete</span>
                      </>
                    )}
                  </button>
                  {isAdmin && view === 'anyone' && (
                    <button
                      type="button"
                      disabled={busy[key]}
                      onClick={() => clearMarks(item)}
                      className="text-xs text-gray-400 underline decoration-gray-600 underline-offset-4 hover:text-white disabled:opacity-50"
                    >
                      Keep it, clear marks
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        {visible.length > limit && (
          <button
            type="button"
            onClick={() => setLimit((value) => value + PAGE_SIZE)}
            className="mt-4 rounded border border-gray-500 px-4 py-2 text-sm text-gray-100 hover:border-white"
          >
            Show more ({visible.length - limit} left)
          </button>
        )}
      </div>
    </>
  );
};

export default FreeUpSpace;
