import { getRepository } from '@server/datasource';
import CleanupFlag from '@server/entity/CleanupFlag';
import { User } from '@server/entity/User';
import cleanupLibrary from '@server/lib/cleanupLibrary';
import { isAuthenticated } from '@server/middleware/auth';
import { setupTestDb } from '@server/test/db';
import express from 'express';
import assert from 'node:assert/strict';
import { beforeEach, it, mock } from 'node:test';
import request from 'supertest';
import cleanupRoutes from './cleanup';

const app = express();
app.use(express.json());
app.use(async (req, _res, next) => {
  const id = req.header('Test-User');
  if (id) {
    req.user =
      (await getRepository(User).findOneBy({ id: Number(id) })) ?? undefined;
  }
  next();
});
app.use('/cleanup', isAuthenticated(), cleanupRoutes);

setupTestDb();

beforeEach(() => {
  mock.method(cleanupLibrary, 'get', async () => ({
    complete: true,
    items: [
      {
        mediaType: 'tv',
        externalId: 100,
        title: 'Big Show',
        year: 2019,
        sizeOnDisk: 5000,
        poster: null,
        posterType: null,
      },
      {
        mediaType: 'movie',
        externalId: 200,
        title: 'Small Movie',
        year: 2001,
        sizeOnDisk: 1000,
        poster: null,
        posterType: null,
      },
    ],
  }));
});

it('requires sign-in', async () => {
  await request(app).get('/cleanup/library').expect(403);
  await request(app)
    .post('/cleanup/flag')
    .send({ mediaType: 'tv', externalId: 100 })
    .expect(403);
});

it('lets a user mark and unmark a title without exposing other users', async () => {
  await request(app)
    .post('/cleanup/flag')
    .set('Test-User', '2')
    .send({ mediaType: 'tv', externalId: 100 })
    .expect(201);
  // Marking twice keeps a single mark.
  await request(app)
    .post('/cleanup/flag')
    .set('Test-User', '2')
    .send({ mediaType: 'tv', externalId: 100 })
    .expect(201);
  await request(app)
    .post('/cleanup/flag')
    .set('Test-User', '1')
    .send({ mediaType: 'tv', externalId: 100 })
    .expect(201);
  assert.equal(await getRepository(CleanupFlag).count(), 2);

  const mine = await request(app)
    .get('/cleanup/library')
    .set('Test-User', '2')
    .expect(200);
  assert.equal(mine.body.myFlaggedCount, 1);
  assert.equal(mine.body.myFlaggedBytes, 5000);
  assert.equal(mine.body.items[0].flaggedByMe, true);
  assert.equal(mine.body.items[0].flaggedBy, undefined);
  assert.equal(mine.body.items[1].flaggedByMe, false);

  await request(app)
    .delete('/cleanup/flag/tv/100')
    .set('Test-User', '2')
    .expect(204);
  const after = await request(app)
    .get('/cleanup/library')
    .set('Test-User', '2')
    .expect(200);
  assert.equal(after.body.myFlaggedCount, 0);
  // The other user's mark is untouched.
  assert.equal(await getRepository(CleanupFlag).count(), 1);
});

it('takes the title from the library and rejects unknown titles', async () => {
  await request(app)
    .post('/cleanup/flag')
    .set('Test-User', '2')
    .send({ mediaType: 'movie', externalId: 999 })
    .expect(404);
  await request(app)
    .post('/cleanup/flag')
    .set('Test-User', '2')
    .send({ mediaType: 'book', externalId: 200 })
    .expect(400);

  await request(app)
    .post('/cleanup/flag')
    .set('Test-User', '2')
    .send({ mediaType: 'movie', externalId: 200, title: 'Injected' })
    .expect(201);
  const flag = await getRepository(CleanupFlag).findOneByOrFail({
    externalId: 200,
  });
  assert.equal(flag.title, 'Small Movie');
});

it('shows the owner who marked what, and lets only the owner clear marks', async () => {
  for (const [user, mediaType, externalId] of [
    ['2', 'tv', 100],
    ['1', 'tv', 100],
    ['2', 'movie', 200],
  ] as const) {
    await request(app)
      .post('/cleanup/flag')
      .set('Test-User', user)
      .send({ mediaType, externalId })
      .expect(201);
  }

  await request(app).get('/cleanup/flags').set('Test-User', '2').expect(403);
  await request(app)
    .delete('/cleanup/flags/tv/100')
    .set('Test-User', '2')
    .expect(403);

  const review = await request(app)
    .get('/cleanup/flags')
    .set('Test-User', '1')
    .expect(200);
  assert.equal(review.body.totalBytes, 6000);
  assert.equal(review.body.items[0].title, 'Big Show');
  assert.deepEqual(
    review.body.items[0].flaggedBy
      .map((flagger: { displayName: string }) => flagger.displayName)
      .sort(),
    ['admin', 'demo']
  );

  const library = await request(app)
    .get('/cleanup/library')
    .set('Test-User', '1')
    .expect(200);
  assert.equal(library.body.items[0].flaggedBy.length, 2);

  await request(app)
    .delete('/cleanup/flags/tv/100')
    .set('Test-User', '1')
    .expect(204);
  const cleared = await request(app)
    .get('/cleanup/flags')
    .set('Test-User', '1')
    .expect(200);
  assert.equal(cleared.body.items.length, 1);
  assert.equal(cleared.body.totalBytes, 1000);
});
