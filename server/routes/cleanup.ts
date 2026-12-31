import { getRepository } from '@server/datasource';
import CleanupFlag from '@server/entity/CleanupFlag';
import type { User } from '@server/entity/User';
import type {
  CleanupFlaggedItem,
  CleanupFlagger,
  CleanupFlagRequestBody,
  CleanupFlagsResponse,
  CleanupLibraryResponse,
  CleanupMediaType,
} from '@server/interfaces/api/cleanupInterfaces';
import cleanupLibrary from '@server/lib/cleanupLibrary';
import { Permission } from '@server/lib/permissions';
import { isAuthenticated } from '@server/middleware/auth';
import { Router } from 'express';

/**
 * "Free up space": users mark titles they no longer need. Nothing here
 * deletes media; the owner reviews the marked list and removes titles
 * separately.
 */
const cleanupRoutes = Router();

const isMediaType = (value: unknown): value is CleanupMediaType =>
  value === 'movie' || value === 'tv';

const keyOf = (mediaType: string, externalId: number) =>
  `${mediaType}:${externalId}`;

const displayNameOf = (user: User) =>
  user.username || user.plexUsername || user.jellyfinUsername || 'User';

const toFlagger = (flag: CleanupFlag): CleanupFlagger => ({
  displayName: displayNameOf(flag.user),
  flaggedAt: new Date(flag.createdAt).toISOString(),
});

const groupFlags = (flags: CleanupFlag[]) => {
  const grouped = new Map<string, CleanupFlag[]>();

  for (const flag of flags) {
    const key = keyOf(flag.mediaType, flag.externalId);
    grouped.set(key, [...(grouped.get(key) ?? []), flag]);
  }

  return grouped;
};

cleanupRoutes.get<never, CleanupLibraryResponse>(
  '/library',
  async (req, res, next) => {
    if (!req.user) {
      return next({ status: 401, message: 'You must be signed in.' });
    }

    const isAdmin = req.user.hasPermission(Permission.ADMIN);
    const library = await cleanupLibrary.get();
    const flags = await getRepository(CleanupFlag).find(
      isAdmin ? {} : { where: { user: { id: req.user.id } } }
    );
    const grouped = groupFlags(flags);
    const userId = req.user.id;

    let myFlaggedCount = 0;
    let myFlaggedBytes = 0;

    const items = library.items.map((item) => {
      const itemFlags = grouped.get(keyOf(item.mediaType, item.externalId));
      const flaggedByMe =
        itemFlags?.some((flag) => flag.user.id === userId) ?? false;

      if (flaggedByMe) {
        myFlaggedCount++;
        myFlaggedBytes += item.sizeOnDisk;
      }

      return {
        ...item,
        flaggedByMe,
        ...(isAdmin ? { flaggedBy: (itemFlags ?? []).map(toFlagger) } : {}),
      };
    });

    return res.json({
      items,
      complete: library.complete,
      myFlaggedCount,
      myFlaggedBytes,
    });
  }
);

cleanupRoutes.post<never, unknown, CleanupFlagRequestBody>(
  '/flag',
  async (req, res, next) => {
    if (!req.user) {
      return next({ status: 401, message: 'You must be signed in.' });
    }

    const externalId = Number(req.body.externalId);

    if (
      !isMediaType(req.body.mediaType) ||
      !Number.isInteger(externalId) ||
      externalId <= 0
    ) {
      return next({ status: 400, message: 'Invalid title.' });
    }

    // The title comes from the library, never from the browser.
    const library = await cleanupLibrary.get();
    const item = library.items.find(
      (entry) =>
        entry.mediaType === req.body.mediaType &&
        entry.externalId === externalId
    );

    if (!item) {
      return next({
        status: 404,
        message: 'That title is not in the library.',
      });
    }

    const repository = getRepository(CleanupFlag);
    const existing = await repository.findOne({
      where: {
        mediaType: item.mediaType,
        externalId,
        user: { id: req.user.id },
      },
    });

    if (!existing) {
      await repository.save(
        new CleanupFlag({
          mediaType: item.mediaType,
          externalId,
          title: item.title.slice(0, 250),
          year: item.year,
          user: req.user,
        })
      );
    }

    return res.status(201).json({
      mediaType: item.mediaType,
      externalId,
      flaggedByMe: true,
    });
  }
);

cleanupRoutes.delete<{ mediaType: string; externalId: string }>(
  '/flag/:mediaType/:externalId',
  async (req, res, next) => {
    if (!req.user) {
      return next({ status: 401, message: 'You must be signed in.' });
    }

    const externalId = Number(req.params.externalId);

    if (!isMediaType(req.params.mediaType) || !Number.isInteger(externalId)) {
      return next({ status: 400, message: 'Invalid title.' });
    }

    await getRepository(CleanupFlag).delete({
      mediaType: req.params.mediaType,
      externalId,
      user: { id: req.user.id },
    });

    return res.status(204).send();
  }
);

cleanupRoutes.get<never, CleanupFlagsResponse>(
  '/flags',
  isAuthenticated(Permission.ADMIN),
  async (_req, res) => {
    const library = await cleanupLibrary.get();
    const onDisk = new Map(
      library.items.map((item) => [
        keyOf(item.mediaType, item.externalId),
        item,
      ])
    );
    const flags = await getRepository(CleanupFlag).find({
      order: { createdAt: 'ASC' },
    });

    const items: CleanupFlaggedItem[] = [...groupFlags(flags).entries()]
      .map(([key, itemFlags]) => {
        const libraryItem = onDisk.get(key);
        const first = itemFlags[0];

        return {
          mediaType: first.mediaType,
          externalId: first.externalId,
          title: libraryItem?.title ?? first.title,
          year: libraryItem?.year ?? first.year ?? null,
          sizeOnDisk: libraryItem?.sizeOnDisk ?? 0,
          onDisk: Boolean(libraryItem),
          flaggedBy: itemFlags.map(toFlagger),
        };
      })
      .sort((a, b) => b.sizeOnDisk - a.sizeOnDisk);

    return res.json({
      items,
      totalBytes: items.reduce((sum, item) => sum + item.sizeOnDisk, 0),
    });
  }
);

cleanupRoutes.delete<{ mediaType: string; externalId: string }>(
  '/flags/:mediaType/:externalId',
  isAuthenticated(Permission.ADMIN),
  async (req, res, next) => {
    const externalId = Number(req.params.externalId);

    if (!isMediaType(req.params.mediaType) || !Number.isInteger(externalId)) {
      return next({ status: 400, message: 'Invalid title.' });
    }

    await getRepository(CleanupFlag).delete({
      mediaType: req.params.mediaType,
      externalId,
    });

    return res.status(204).send();
  }
);

export default cleanupRoutes;
