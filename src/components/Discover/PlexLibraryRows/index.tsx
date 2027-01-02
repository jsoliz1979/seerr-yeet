import Slider from '@app/components/Slider';
import TmdbTitleCard from '@app/components/TitleCard/TmdbTitleCard';
import { useUser } from '@app/hooks/useUser';
import useSWR from 'swr';

interface RecentPlexLibrariesResponse {
  libraries: {
    id: string;
    name: string;
    items: {
      tmdbId: number;
      ratingKey: string;
      addedAt: number;
    }[];
  }[];
}

const PlexLibraryRows = () => {
  const { user } = useUser();
  const isOwner = user?.id === 1;
  const { data, error } = useSWR<RecentPlexLibrariesResponse>(
    isOwner ? '/api/v1/service/plex/recent-libraries' : null,
    { revalidateOnMount: true, errorRetryCount: 2 }
  );

  if (!isOwner || error) {
    return null;
  }

  if (data && data.libraries.every((library) => !library.items.length)) {
    return null;
  }

  if (!data) {
    return (
      <p className="mb-6 text-sm text-gray-400">Loading your Plex libraries…</p>
    );
  }

  return (
    <>
      {data.libraries.map((library) =>
        library.items.length ? (
          <section key={library.id} className="mb-7">
            <div className="slider-header">
              <div className="slider-title">
                <span>Newest in {library.name}</span>
              </div>
            </div>
            <Slider
              sliderKey={`plex-library-${library.id}`}
              isLoading={false}
              items={library.items.map((item) => (
                <TmdbTitleCard
                  key={`${library.id}-${item.ratingKey}`}
                  id={item.tmdbId}
                  tmdbId={item.tmdbId}
                  type="movie"
                />
              ))}
            />
          </section>
        ) : null
      )}
    </>
  );
};

export default PlexLibraryRows;
