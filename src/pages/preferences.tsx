import { useRouter } from 'next/router';
import { useEffect } from 'react';

/** My Preferences moved into Help Me Choose; keep the old address working. */
const PreferencesRedirect = () => {
  const router = useRouter();

  useEffect(() => {
    router.replace('/discover/choose#tastes');
  }, [router]);

  return null;
};

export default PreferencesRedirect;
