import { useState } from 'react';
import { CONTENT } from '../content';

export function StoryPanel() {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(CONTENT.story.photo.src) && !imgFailed;

  return (
    <article className="mx-auto max-w-[60ch]">
      <h2
        id="panel-title-story"
        className="font-serif text-4xl font-medium tracking-tight text-[#17122b] sm:text-5xl"
      >
        {CONTENT.story.title}
      </h2>

      {/* Photo slot */}
      <figure className="mt-8">
        {showImage ? (
          <div className="overflow-hidden rounded-[6px] border border-[#17122b]/12 bg-[#e8dcc5]">
            <img
              src={CONTENT.story.photo.src}
              alt={CONTENT.story.photo.alt}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="aspect-[16/9] w-full object-cover object-center"
            />
          </div>
        ) : (
          <div
            role="img"
            aria-label={CONTENT.story.photo.alt}
            className="flex aspect-[16/10] w-full flex-col items-center justify-center rounded-[6px] border border-[#17122b]/15 bg-[#eadcc3] px-6 text-center"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 64 64"
              fill="none"
              className="h-12 w-12 text-[#2a1f4a]/45"
            >
              <circle
                cx="32"
                cy="24"
                r="10"
                stroke="currentColor"
                strokeWidth="2"
              />
              <path
                d="M14 52c2.5-9.5 10-14 18-14s15.5 4.5 18 14"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
            <p className="mt-3 text-sm text-[#2a1f4a]/75">
              {CONTENT.story.photo.caption}
            </p>
          </div>
        )}
        {showImage && (
          <figcaption className="mt-2.5 text-sm text-[#2a1f4a]/75">
            {CONTENT.story.photo.caption}
          </figcaption>
        )}
      </figure>

      {/* Narrow reading column */}
      <div className="mt-8 space-y-6 text-[17px] leading-[1.7] text-[#17122b] sm:text-[18px]">
        {CONTENT.story.paragraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>

      {/* Single sticky-note card (slightly rotated, used only once on the site) */}
      <aside
        aria-label="Currently learning"
        className="relative my-10 max-w-[34ch] -rotate-1 rounded-[4px] border border-[#17122b]/12 bg-[#fbf3df] px-6 py-5 text-[17px] leading-[1.65] text-[#17122b] shadow-[0_8px_20px_rgba(23,18,43,0.1)]"
      >
        <span
          aria-hidden="true"
          className="absolute left-1/2 top-2.5 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-[#6fd6d0]"
        />
        <p className="pt-2">{CONTENT.story.stickyNote}</p>
      </aside>

      {/* Full tools inventory in clean ruled prose */}
      <section aria-label="Tools I work with" className="mt-10">
        <p className="text-[17px] leading-[1.7] text-[#17122b] sm:text-[18px]">
          {CONTENT.story.toolsIntro}
        </p>

        <dl className="mt-6 divide-y divide-[#17122b]/15 border-y border-[#17122b]/15">
          {CONTENT.story.toolGroups.map((group) => (
            <div
              key={group.area}
              className="grid grid-cols-1 gap-1.5 py-4 sm:grid-cols-[155px_1fr] sm:gap-6"
            >
              <dt className="text-sm font-medium text-[#2a1f4a]/80 sm:pt-0.5 sm:text-[15px]">
                {group.area}
              </dt>
              <dd className="text-[16px] leading-[1.7] text-[#17122b] sm:text-[17px]">
                {group.tools.join(' · ')}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </article>
  );
}
