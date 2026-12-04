import {
  SuggestionCategory,
  SuggestionStatus,
} from '@server/constants/suggestion';
import { getRepository } from '@server/datasource';
import { User } from '@server/entity/User';
import { isAuthenticated } from '@server/middleware/auth';
import { setupTestDb } from '@server/test/db';
import express from 'express';
import assert from 'node:assert/strict';
import { it } from 'node:test';
import request from 'supertest';
import serviceRoutes from './service';
import suggestionRoutes from './suggestion';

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
app.use('/suggestion', suggestionRoutes);
app.use('/service', isAuthenticated(), serviceRoutes);

setupTestDb();

it('returns only public author names for suggestion writes and inbox reads', async () => {
  const created = await request(app)
    .post('/suggestion')
    .set('Test-User', '2')
    .send({
      category: SuggestionCategory.SUGGESTION,
      message: 'Add another filter',
    })
    .expect(201);
  assert.deepEqual(created.body.createdBy, { displayName: 'demo' });
  assert.equal(created.body.modifiedBy, null);

  const updated = await request(app)
    .put(`/suggestion/${created.body.id}`)
    .set('Test-User', '1')
    .send({ status: SuggestionStatus.REVIEWED })
    .expect(200);
  assert.deepEqual(updated.body.modifiedBy, { displayName: 'admin' });

  const inbox = await request(app)
    .get('/suggestion')
    .set('Test-User', '1')
    .expect(200);
  assert.deepEqual(inbox.body.results[0].createdBy, { displayName: 'demo' });
  assert.deepEqual(inbox.body.results[0].modifiedBy, { displayName: 'admin' });
  await request(app).get('/suggestion').set('Test-User', '2').expect(403);
});

it('denies Plex activity and library access even to a non-owner administrator', async () => {
  await getRepository(User).update(2, { permissions: 2 });
  for (const endpoint of ['sessions', 'recent-libraries']) {
    await request(app).get(`/service/plex/${endpoint}`).expect(403);
    await request(app)
      .get(`/service/plex/${endpoint}`)
      .set('Test-User', '2')
      .expect(403);
  }
});
