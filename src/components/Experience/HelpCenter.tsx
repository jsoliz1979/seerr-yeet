import PageTitle from '@app/components/Common/PageTitle';
import Link from 'next/link';

const linkClass =
  'font-medium text-gray-200 underline decoration-gray-600 underline-offset-4 hover:text-white';

const steps = [
  {
    title: 'Find something',
    text: 'Search for a movie or series, or use Help Me Choose when you are undecided.',
  },
  {
    title: 'Request it once',
    text: 'The status keeps updating by itself. Requesting again does not make it download faster.',
  },
  {
    title: 'Turn on notifications',
    text: 'Web Push can tell you when your request becomes ready.',
  },
  {
    title: 'Watch it in Plex',
    text: 'The finished request tells you which Plex library has it.',
  },
];

const libraries = [
  { name: 'New Movies', text: 'Movies released during the current year.' },
  { name: 'Old Movies', text: 'Movies released before the current year.' },
  { name: 'TV Shows', text: 'Requested series and their selected seasons.' },
];

const HelpCenter = () => (
  <>
    <PageTitle title="Help" />
    <div className="mx-auto max-w-3xl" data-testid="help-page">
      <h1 className="text-2xl font-bold text-white">Help</h1>
      <p className="mt-1 text-sm text-gray-400">
        Request here, let the server do the technical work, then watch in Plex.
      </p>

      <ol className="mt-6 divide-y divide-gray-700/70 border-y border-gray-700/70">
        {steps.map((step, index) => (
          <li key={step.title} className="flex gap-4 py-3">
            <span className="w-5 shrink-0 text-sm font-semibold text-gray-500">
              {index + 1}
            </span>
            <div>
              <h2 className="text-sm font-semibold text-gray-100">
                {step.title}
              </h2>
              <p className="mt-0.5 text-sm text-gray-400">{step.text}</p>
            </div>
          </li>
        ))}
      </ol>

      <h2 className="mt-8 text-base font-semibold text-gray-100">
        Where titles appear in Plex
      </h2>
      <dl className="mt-2 divide-y divide-gray-700/70 border-y border-gray-700/70">
        {libraries.map((library) => (
          <div
            key={library.name}
            className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:gap-4"
          >
            <dt className="w-32 shrink-0 text-sm font-semibold text-gray-100">
              {library.name}
            </dt>
            <dd className="text-sm text-gray-400">{library.text}</dd>
          </div>
        ))}
      </dl>

      <h2 className="mt-8 text-base font-semibold text-gray-100">
        Have an idea or found something broken?
      </h2>
      <p className="mt-1 text-sm text-gray-400">
        Suggestions go straight to the site owner.{' '}
        <Link href="/suggestions" className={linkClass}>
          Share an idea
        </Link>
      </p>
    </div>
  </>
);

export default HelpCenter;
