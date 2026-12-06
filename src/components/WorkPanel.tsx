import { ArrowUpRight } from 'lucide-react';
import { CONTENT } from '../content';

export function WorkPanel() {
  return (
    <div className="mx-auto max-w-[820px]">
      <h2
        id="panel-title-work"
        className="font-serif text-4xl font-medium tracking-tight text-[#17122b] sm:text-5xl"
      >
        {CONTENT.work.title}
      </h2>

      <p className="mt-5 max-w-[58ch] text-[17px] leading-[1.7] text-[#2a1f4a] sm:text-[18px]">
        {CONTENT.work.intro}
      </p>

      {/* Plain ruled list: date/label left, text right */}
      <ul className="mt-10 divide-y divide-[#17122b]/15 border-y border-[#17122b]/15">
        {CONTENT.work.entries.map((entry) => (
          <li
            key={entry.id}
            className="grid grid-cols-1 gap-1.5 py-5 sm:grid-cols-[175px_1fr] sm:gap-8 sm:py-6"
          >
            <div className="text-sm font-medium tabular-nums text-[#2a1f4a]/75 sm:pt-1 sm:text-[15px]">
              {entry.label}
            </div>
            <div className="text-[17px] leading-[1.7] text-[#17122b] sm:text-[18px]">
              <span>{entry.text}</span>
              {entry.href && entry.linkLabel && (
                <>
                  {' '}
                  <a
                    href={entry.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 font-medium text-[#2a1f4a] underline decoration-[#f08a4b] decoration-2 underline-offset-4 transition-colors hover:text-[#17122b]"
                  >
                    <span>{entry.linkLabel}</span>
                    <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </a>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>

      <p className="mt-10 text-[17px] leading-[1.7] text-[#17122b] sm:text-[18px]">
        {CONTENT.work.certificatesPrefix}
        <a
          href={CONTENT.links.ctfDriveFolder}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-[#2a1f4a] underline decoration-[#f08a4b] decoration-2 underline-offset-4 transition-colors hover:text-[#17122b]"
        >
          {CONTENT.work.certificatesLinkText}
        </a>
        .
      </p>
    </div>
  );
}
