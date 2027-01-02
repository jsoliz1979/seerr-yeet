import defineMessages from '@app/utils/defineMessages';
import { useIntl } from 'react-intl';

const messages = defineMessages('components.RequestModal.RequestSourceNotice', {
  notice:
    'Administrators may review the IP address used to submit this request.',
});

export default function RequestSourceNotice() {
  const { formatMessage } = useIntl();
  return (
    <p className="mt-3 text-xs text-gray-400">
      {formatMessage(messages.notice)}
    </p>
  );
}
