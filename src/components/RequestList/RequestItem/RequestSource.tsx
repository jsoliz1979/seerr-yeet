import defineMessages from '@app/utils/defineMessages';
import axios from 'axios';
import { useState } from 'react';
import { useIntl } from 'react-intl';

const messages = defineMessages('components.RequestList.RequestSource', {
  label: 'Submission IP',
  reveal: 'Show IP',
  hide: 'Hide IP',
  loading: 'Loading…',
  unavailable: 'Not recorded',
  retry: 'Retry',
  error: 'IP unavailable',
  forwarded: 'Original connection via trusted proxy',
  peer: 'Original connection (may be a proxy)',
});

type Source = { address: string | null; forwarded: boolean | null };

// No shared response cache: addresses should disappear on hide or logout.
export default function RequestSource({ requestId }: { requestId: number }) {
  const { formatMessage } = useIntl();
  const [result, setResult] = useState<Source | 'loading' | 'error'>();
  const reveal = async () => {
    setResult('loading');
    try {
      const { data } = await axios.get<Source>(
        `/api/v1/request/${requestId}/source-ip`,
        { timeout: 8000 }
      );
      setResult(data);
    } catch {
      setResult('error');
    }
  };

  return (
    <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 py-0.5 text-sm sm:py-1">
      <span className="font-bold">{formatMessage(messages.label)}</span>
      {typeof result === 'object' ? (
        result.address ? (
          <>
            <bdi className="min-w-0 select-text break-all font-mono text-gray-200">
              {result.address}
            </bdi>
            <button
              type="button"
              className="text-indigo-300 hover:underline"
              onClick={() => setResult(undefined)}
            >
              {formatMessage(messages.hide)}
            </button>
            <span className="w-full text-xs text-gray-400">
              {formatMessage(
                result.forwarded ? messages.forwarded : messages.peer
              )}
            </span>
          </>
        ) : (
          <span role="status" className="text-gray-400">
            {formatMessage(messages.unavailable)}
          </span>
        )
      ) : (
        <>
          {result === 'error' && (
            <span role="alert">{formatMessage(messages.error)}</span>
          )}
          <button
            type="button"
            className="text-indigo-300 hover:underline disabled:text-gray-400"
            disabled={result === 'loading'}
            onClick={reveal}
          >
            {formatMessage(
              result === 'loading'
                ? messages.loading
                : result === 'error'
                  ? messages.retry
                  : messages.reveal
            )}
          </button>
        </>
      )}
    </div>
  );
}
