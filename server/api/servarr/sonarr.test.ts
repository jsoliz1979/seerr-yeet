import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';

import type { AxiosInstance } from 'axios';

import SonarrAPI from '@server/api/servarr/sonarr';

function buildSonarr(): SonarrAPI {
  return new SonarrAPI({ url: 'http://localhost:8989/api/v3', apiKey: 'test' });
}

function getAxios(sonarr: SonarrAPI): AxiosInstance {
  return (sonarr as unknown as { axios: AxiosInstance }).axios;
}

describe('SonarrAPI removeSeries', () => {
  afterEach(() => mock.restoreAll());

  it('removes the series when it exists in the library', async () => {
    const sonarr = buildSonarr();
    mock.method(SonarrAPI.prototype, 'getSeriesByTvdbId', async () => ({
      id: 9,
      title: 'Test Series',
    }));
    const del = mock.method(getAxios(sonarr), 'delete', async () => ({}));

    await sonarr.removeSeries(1234);

    assert.strictEqual(del.mock.callCount(), 1);
    assert.strictEqual(del.mock.calls[0].arguments[0], '/series/9');
  });

  it('does nothing when the series is not in the library', async () => {
    const sonarr = buildSonarr();
    mock.method(getAxios(sonarr), 'get', async () => ({
      data: [{ id: 0, title: 'Breaking Bad' }],
    }));
    const del = mock.method(getAxios(sonarr), 'delete', async () => ({}));

    await assert.doesNotReject(() => sonarr.removeSeries(1234));
    assert.strictEqual(del.mock.callCount(), 0);
  });

  it('rejects when the tvdbId is unknown to the lookup', async () => {
    const sonarr = buildSonarr();
    mock.method(getAxios(sonarr), 'get', async () => ({ data: [] }));
    const del = mock.method(getAxios(sonarr), 'delete', async () => ({}));

    await assert.rejects(() => sonarr.removeSeries(1234), /Series not found/);
    assert.strictEqual(del.mock.callCount(), 0);
  });

  it('ignores a 404 when the series was already removed in Sonarr', async () => {
    const sonarr = buildSonarr();
    mock.method(SonarrAPI.prototype, 'getSeriesByTvdbId', async () => ({
      id: 9,
      title: 'Test Series',
    }));
    mock.method(getAxios(sonarr), 'delete', async () => {
      throw { response: { status: 404 } };
    });

    await assert.doesNotReject(() => sonarr.removeSeries(1234));
  });

  it('rethrows errors other than 404', async () => {
    const sonarr = buildSonarr();
    mock.method(SonarrAPI.prototype, 'getSeriesByTvdbId', async () => ({
      id: 9,
      title: 'Test Series',
    }));
    mock.method(getAxios(sonarr), 'delete', async () => {
      throw { response: { status: 500 } };
    });

    await assert.rejects(() => sonarr.removeSeries(1234));
  });

  it('rethrows a 404 from the lookup instead of treating it as removed', async () => {
    const sonarr = buildSonarr();
    mock.method(getAxios(sonarr), 'get', async () => {
      throw { response: { status: 404 } };
    });
    const del = mock.method(getAxios(sonarr), 'delete', async () => ({}));

    await assert.rejects(
      () => sonarr.removeSeries(1234),
      (e: unknown) =>
        (e as { response?: { status?: number } }).response?.status === 404
    );
    assert.strictEqual(del.mock.callCount(), 0);
  });
});

describe('SonarrAPI getSeriesByTvdbId', () => {
  afterEach(() => mock.restoreAll());

  it('rethrows a 401 from the lookup with the status intact', async () => {
    const sonarr = buildSonarr();
    mock.method(getAxios(sonarr), 'get', async () => {
      throw { response: { status: 401 } };
    });

    await assert.rejects(
      () => sonarr.getSeriesByTvdbId(1234),
      (e: unknown) =>
        (e as { response?: { status?: number } }).response?.status === 401
    );
  });

  it('throws "Series not found" when the lookup returns no results', async () => {
    const sonarr = buildSonarr();
    mock.method(getAxios(sonarr), 'get', async () => ({ data: [] }));

    await assert.rejects(() => sonarr.getSeriesByTvdbId(1234), {
      message: 'Series not found',
    });
  });
});

describe('Sonarr season scope', () => {
  const options = {
    tvdbid: 9,
    title: 'Example',
    profileId: 1,
    seasons: [3],
    seasonFolder: true,
    rootFolderPath: '/tv',
    seriesType: 'standard' as const,
    monitored: true,
    searchNow: true,
    monitorNewItems: 'none' as const,
  };
  it('searches each selected season once and leaves earlier monitoring alone', async (t) => {
    const api = buildSonarr();
    const series = {
      id: 7,
      seasons: [
        { seasonNumber: 1, monitored: true },
        { seasonNumber: 2, monitored: false },
        { seasonNumber: 3, monitored: false },
      ],
    };
    t.mock.method(api, 'getSeriesByTvdbId', async () => series);
    t.mock.method(api, 'getEpisodes', async () => []);
    t.mock.method(getAxios(api), 'put', async () => ({ data: series }));
    const post = t.mock.method(getAxios(api), 'post', async () => ({}));
    await api.addSeries({ ...options, seasons: [2, 3, 3] });
    assert.deepEqual(
      series.seasons.map((s) => s.monitored),
      [true, true, true]
    );
    assert.deepEqual(
      post.mock.calls.map((c) => c.arguments),
      [
        ['/command', { name: 'SeasonSearch', seriesId: 7, seasonNumber: 2 }],
        ['/command', { name: 'SeasonSearch', seriesId: 7, seasonNumber: 3 }],
      ]
    );
  });
  it('keeps the request active if the season is monitored but search fails', async (t) => {
    const api = buildSonarr();
    const series = { id: 7, seasons: [{ seasonNumber: 3, monitored: false }] };
    t.mock.method(api, 'getSeriesByTvdbId', async () => series);
    t.mock.method(api, 'getEpisodes', async () => []);
    t.mock.method(getAxios(api), 'put', async () => ({ data: series }));
    t.mock.method(getAxios(api), 'post', async () => {
      throw new Error('Search failed');
    });
    assert.equal((await api.addSeries(options)).id, 7);
    assert.equal(series.seasons[0].monitored, true);
  });
  it('only monitors the selected seasons for a new series', async (t) => {
    const api = buildSonarr();
    t.mock.method(api, 'getSeriesByTvdbId', async () => ({
      id: 0,
      seasons: [1, 2, 3].map((seasonNumber) => ({
        seasonNumber,
        monitored: true,
      })),
    }));
    const post = t.mock.method(getAxios(api), 'post', async () => ({
      data: { id: 7 },
    }));
    await assert.rejects(api.addSeries({ ...options, seasons: [] }));
    await api.addSeries({ ...options, seasons: [1, 3] });
    assert.equal(post.mock.callCount(), 1);
    const payload = post.mock.calls[0].arguments[1] as {
      seasons: { monitored: boolean }[];
      monitorNewItems: string;
    };
    assert.deepEqual(
      payload.seasons.map((s) => s.monitored),
      [true, false, true]
    );
    assert.equal(payload.monitorNewItems, 'none');
  });
});
