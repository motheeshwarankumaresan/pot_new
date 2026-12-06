import { CONTENT } from '../content';

export function PoemsPanel() {
  const hasPoems = CONTENT.poems.items.length > 0;

  return (
    <div className="mx-auto flex min-h-[65vh] max-w-[60ch] flex-col items-center justify-center py-8 text-center">
      <h2
        id="panel-title-poems"
        className="font-serif text-4xl font-medium tracking-tight text-[#17122b] sm:text-5xl"
      >
        {CONTENT.poems.title}
      </h2>

      <p className="mt-5 max-w-[46ch] text-[17px] leading-[1.7] text-[#2a1f4a] sm:text-[18px]">
        {CONTENT.poems.intro}
      </p>

      {hasPoems ? (
        <div className="mt-14 w-full space-y-16">
          {CONTENT.poems.items.map((poem) => (
            <article key={poem.title} className="space-y-4">
              <h3 className="font-tamil text-xl font-semibold text-[#2a1f4a] sm:text-2xl">
                {poem.title}
              </h3>
              <p className="font-tamil whitespace-pre-line text-2xl leading-[1.95] text-[#17122b] sm:text-3xl">
                {poem.body}
              </p>
            </article>
          ))}
        </div>
      ) : (
        <p className="mt-14 font-serif text-2xl italic text-[#2a1f4a]/75 sm:text-3xl">
          {CONTENT.poems.emptyMessage}
        </p>
      )}
    </div>
  );
}
