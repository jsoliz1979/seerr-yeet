export type CleanupMediaType = 'movie' | 'tv';

export interface CleanupFlagger {
  displayName: string;
  flaggedAt: string;
}

export interface CleanupItem {
  mediaType: CleanupMediaType;
  /** TMDB id for movies, TVDB id for series. */
  externalId: number;
  title: string;
  year: number | null;
  sizeOnDisk: number;
  poster: string | null;
  posterType: 'tmdb' | 'tvdb' | null;
  flaggedByMe: boolean;
  /** Only present for administrators. */
  flaggedBy?: CleanupFlagger[];
}

export interface CleanupLibraryResponse {
  items: CleanupItem[];
  /** False when a download server could not be read, so the list is partial. */
  complete: boolean;
  myFlaggedCount: number;
  myFlaggedBytes: number;
}

export interface CleanupFlaggedItem {
  mediaType: CleanupMediaType;
  externalId: number;
  title: string;
  year: number | null;
  /** 0 when the title is no longer on disk. */
  sizeOnDisk: number;
  onDisk: boolean;
  flaggedBy: CleanupFlagger[];
}

export interface CleanupFlagsResponse {
  items: CleanupFlaggedItem[];
  totalBytes: number;
}

export interface CleanupFlagRequestBody {
  mediaType: CleanupMediaType;
  externalId: number;
}
