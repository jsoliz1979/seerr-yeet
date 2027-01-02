import { AddRequestSource1798864874036 } from '@server/migration/sqlite/1798864874036-AddRequestSource';
import assert from 'node:assert/strict';
import { it } from 'node:test';
import { DataSource } from 'typeorm';
import { resolveRequestSource } from './requestSource';

it('migrates an existing SQLite database and rolls back only request sources', async () => {
  const db = await new DataSource({
    type: 'sqlite',
    database: ':memory:',
  }).initialize();
  try {
    const runner = db.createQueryRunner();
    await runner.query('PRAGMA foreign_keys = ON');
    await runner.query('CREATE TABLE media_request (id integer PRIMARY KEY)');
    await runner.query('INSERT INTO media_request VALUES (1), (2)');
    const migration = new AddRequestSource1798864874036();
    await migration.up(runner);
    assert.deepEqual(await runner.query('SELECT * FROM request_source'), []);
    await runner.query("INSERT INTO request_source VALUES (2, '192.0.2.3', 1)");
    await runner.query('DELETE FROM media_request WHERE id=2');
    assert.deepEqual(await runner.query('SELECT * FROM request_source'), []);
    await migration.down(runner);
    assert.equal(await runner.hasTable('request_source'), false);
    assert.deepEqual(await runner.query('SELECT * FROM media_request'), [
      { id: 1 },
    ]);
  } finally {
    await db.destroy();
  }
});

it('uses the TCP peer by default, ignoring a forged forwarding header', () => {
  assert.deepEqual(
    resolveRequestSource('::ffff:192.0.2.41', '192.0.2.77', ''),
    {
      address: '192.0.2.41',
      forwarded: false,
    }
  );
  assert.deepEqual(
    resolveRequestSource('2001:0db8::2', '192.0.2.77', '192.0.2.1'),
    {
      address: '2001:db8::2',
      forwarded: false,
    }
  );
  assert.equal(resolveRequestSource(undefined, '192.0.2.7', ''), undefined);
  assert.equal(resolveRequestSource('invalid', undefined, ''), undefined);
});

it('walks only explicitly trusted proxies from right to left', () => {
  const proxies = '192.0.2.10, 2001:db8::1';
  assert.deepEqual(
    resolveRequestSource(
      '::ffff:192.0.2.10',
      '198.51.100.50, 203.0.113.4, 2001:db8::1',
      proxies
    ),
    { address: '203.0.113.4', forwarded: true }
  );
  assert.deepEqual(
    resolveRequestSource('2001:db8::1', '2001:db8:0:1::99', proxies),
    { address: '2001:db8:0:1::99', forwarded: true }
  );
  for (const invalid of [
    undefined,
    '',
    'unknown',
    '192.0.2.10',
    'bad,192.0.2.10',
    '192.0.2.1:234',
    'fe80::1%foo',
    '192.0.2.1,'.repeat(40),
  ]) {
    assert.equal(
      resolveRequestSource('192.0.2.10', invalid, proxies),
      undefined
    );
  }
});
