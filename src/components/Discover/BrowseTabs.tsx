import Link from 'next/link';
import { useRouter } from 'next/router';

const tabs = [
  { href: '/', label: 'All', match: /^\/(discover\/?)?$/ },
  { href: '/discover/movies', label: 'Movies', match: /^\/discover\/movies$/ },
  { href: '/discover/tv', label: 'Series', match: /^\/discover\/tv$/ },
];

/**
 * Switches between the home page and the Movies and Series browse pages.
 * These used to be three separate sidebar entries.
 */
const BrowseTabs = () => {
  const router = useRouter();

  return (
    <nav
      aria-label="Browse"
      data-testid="browse-tabs"
      className="mb-4 flex gap-5 border-b border-gray-700/70"
    >
      {tabs.map((tab) => {
        const active = tab.match.test(router.pathname);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? 'page' : undefined}
            className={`-mb-px border-b-2 pb-2 text-sm transition ${
              active
                ? 'border-gray-100 font-semibold text-white'
                : 'border-transparent text-gray-400 hover:text-gray-200'
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
};

export default BrowseTabs;
