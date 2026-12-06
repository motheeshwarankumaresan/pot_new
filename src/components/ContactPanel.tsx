import { ArrowUpRight, Check, Copy, Mail } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CONTENT } from '../content';

function formatShortIST(): string {
  try {
    const t = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date());
    return `${t} IST`;
  } catch {
    return 'IST';
  }
}

export function ContactPanel() {
  const [showPhone, setShowPhone] = useState(false);
  const [emailCopied, setEmailCopied] = useState(false);
  const [noteCopied, setNoteCopied] = useState(false);
  const [selectedTopic, setSelectedTopic] = useState<string>(
    CONTENT.contact.topics[0]
  );
  const [senderName, setSenderName] = useState('');
  const [message, setMessage] = useState('');
  const [istClock, setIstClock] = useState<string>(formatShortIST);

  useEffect(() => {
    const id = window.setInterval(() => setIstClock(formatShortIST()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const externalLinks = [
    { label: 'LinkedIn', href: CONTENT.links.linkedin },
    { label: 'GitHub', href: CONTENT.links.github },
    { label: 'TryHackMe', href: CONTENT.links.tryhackme },
    { label: 'Hack The Box', href: CONTENT.links.hackthebox },
    { label: 'OffSec', href: CONTENT.links.offsec },
  ].filter((item) => item.href.trim().length > 0);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CONTENT.links.email);
      setEmailCopied(true);
      window.setTimeout(() => setEmailCopied(false), 2200);
    } catch {
      setEmailCopied(false);
    }
  };

  const buildMailtoUrl = () => {
    const subject = encodeURIComponent(
      `[${selectedTopic}] Hello Mothee${senderName.trim() ? ` — from ${senderName.trim()}` : ''}`
    );
    const bodyText = message.trim()
      ? `${senderName.trim() ? `From: ${senderName.trim()}\n\n` : ''}${message.trim()}`
      : `Hi Mothee,\n\nI'm reaching out regarding ${selectedTopic.toLowerCase()}.`;
    return `mailto:${CONTENT.links.email}?subject=${subject}&body=${encodeURIComponent(bodyText)}`;
  };

  const handleCopyNote = async () => {
    const formatted = [
      `To: ${CONTENT.links.email}`,
      `Topic: ${selectedTopic}`,
      senderName.trim() ? `From: ${senderName.trim()}` : '',
      '',
      message.trim() || '(Write a short note first)',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(formatted);
      setNoteCopied(true);
      window.setTimeout(() => setNoteCopied(false), 2200);
    } catch {
      setNoteCopied(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1040px] py-4 sm:py-8">
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start lg:gap-14">
        {/* Left column: Huge email headline + direct channels */}
        <div className="lg:col-span-7">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2
              id="panel-title-contact"
              className="font-serif text-4xl font-medium tracking-tight text-[#f4ead8] sm:text-5xl"
            >
              {CONTENT.contact.title}
            </h2>
            <span className="text-sm tabular-nums text-[#6fd6d0]">
              My clock: {istClock}
            </span>
          </div>

          <p className="mt-4 max-w-[46ch] text-[17px] leading-[1.7] text-[#f4ead8]/80 sm:text-[18px]">
            {CONTENT.contact.subtitle}
          </p>

          {/* Huge clickable email link */}
          <div className="mt-8">
            <a
              href={`mailto:${CONTENT.links.email}`}
              className="inline-block break-all font-serif text-[clamp(1.25rem,3vw,2.35rem)] font-medium leading-[1.25] text-[#f4ead8] underline decoration-[#f08a4b] decoration-2 underline-offset-8 transition-colors duration-150 hover:text-[#f08a4b] sm:break-words"
            >
              {CONTENT.links.email}
            </a>

            <div className="mt-5 flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={handleCopyEmail}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 text-sm font-medium text-[#6fd6d0] underline decoration-[#6fd6d0]/40 underline-offset-4 transition-colors duration-150 hover:text-[#f08a4b] hover:decoration-[#f08a4b]"
              >
                {emailCopied ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>Email copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    <span>Copy email address</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowPhone((prev) => !prev)}
                aria-expanded={showPhone}
                className="min-h-[40px] cursor-pointer text-sm font-medium text-[#f4ead8]/80 underline decoration-[#f4ead8]/30 underline-offset-4 transition-colors duration-150 hover:text-[#f08a4b] hover:decoration-[#f08a4b]"
              >
                {showPhone
                  ? CONTENT.contact.hidePhoneLabel
                  : CONTENT.contact.showPhoneLabel}
              </button>

              {showPhone && (
                <a
                  href={CONTENT.links.phoneHref}
                  className="text-base tabular-nums text-[#f4ead8] underline decoration-[#f08a4b] underline-offset-4 transition-colors duration-150 hover:text-[#f08a4b]"
                >
                  {CONTENT.links.phone}
                </a>
              )}
            </div>
          </div>

          {/* Profile & Resume links */}
          <div className="mt-10 border-t border-[#f4ead8]/15 pt-7">
            <ul className="flex flex-wrap items-center gap-x-7 gap-y-3 text-[17px] leading-[1.7] text-[#f4ead8]/85">
              {externalLinks.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 underline decoration-[#f4ead8]/30 underline-offset-4 transition-colors duration-150 hover:text-[#f08a4b] hover:decoration-[#f08a4b]"
                  >
                    <span>{link.label}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
                  </a>
                </li>
              ))}
              <li>
                <a
                  href={CONTENT.media.resumePdf}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 underline decoration-[#f4ead8]/30 underline-offset-4 transition-colors duration-150 hover:text-[#f08a4b] hover:decoration-[#f08a4b]"
                >
                  <span>Resume (PDF)</span>
                  <ArrowUpRight className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Right column: Handcrafted Dusk Postcard composer */}
        <div className="lg:col-span-5">
          <div className="relative rounded-[6px] border border-[#f4ead8]/18 bg-[#2a1f4a]/65 p-6 sm:p-7">
            {/* Decorative Dusk Postage Stamp SVG */}
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-serif text-2xl font-medium text-[#f4ead8]">
                  Send a dusk postcard
                </h3>
                <p className="mt-1 text-sm text-[#f4ead8]/70">
                  Draft a quick note and open it straight in your mail app.
                </p>
              </div>
              <svg
                aria-hidden="true"
                viewBox="0 0 56 64"
                fill="none"
                className="h-14 w-12 shrink-0 text-[#f4ead8]/80"
              >
                <rect
                  x="2"
                  y="2"
                  width="52"
                  height="60"
                  rx="2"
                  stroke="currentColor"
                  strokeOpacity="0.35"
                  strokeDasharray="3 2.5"
                />
                <circle cx="28" cy="27" r="10" fill="#f08a4b" fillOpacity="0.85" />
                <path
                  d="M10 38c6-3 12-3 18 0s12 3 18 0"
                  stroke="#6fd6d0"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <text
                  x="28"
                  y="54"
                  textAnchor="middle"
                  fill="currentColor"
                  fontSize="7.5"
                  fontFamily="Figtree, sans-serif"
                >
                  IN · IST
                </text>
              </svg>
            </div>

            {/* Topic selector */}
            <div className="mt-6">
              <p className="text-sm text-[#f4ead8]/75">What is it about?</p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {CONTENT.contact.topics.map((topic) => {
                  const active = selectedTopic === topic;
                  return (
                    <button
                      key={topic}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedTopic(topic)}
                      className={`min-h-[38px] cursor-pointer rounded-[4px] border px-3 py-1.5 text-sm transition-colors duration-150 ${
                        active
                          ? 'border-[#f08a4b] bg-[#f08a4b] font-medium text-[#17122b]'
                          : 'border-[#f4ead8]/20 bg-transparent text-[#f4ead8]/85 hover:border-[#f08a4b]/70 hover:text-[#f4ead8]'
                      }`}
                    >
                      {topic}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Name & Message inputs */}
            <div className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="postcard-name"
                  className="block text-sm text-[#f4ead8]/80"
                >
                  Your name
                </label>
                <input
                  id="postcard-name"
                  type="text"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="Optional"
                  className="mt-1.5 w-full rounded-[4px] border border-[#f4ead8]/20 bg-[#17122b]/75 px-3.5 py-2.5 text-[16px] text-[#f4ead8] placeholder-[#f4ead8]/40 focus:border-[#f08a4b] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="postcard-message"
                  className="block text-sm text-[#f4ead8]/80"
                >
                  Note
                </label>
                <textarea
                  id="postcard-message"
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Tell me what you're working on or where the role is..."
                  className="mt-1.5 w-full rounded-[4px] border border-[#f4ead8]/20 bg-[#17122b]/75 px-3.5 py-2.5 text-[16px] leading-[1.6] text-[#f4ead8] placeholder-[#f4ead8]/40 focus:border-[#f08a4b] focus:outline-none"
                />
              </div>
            </div>

            {/* Postcard actions */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href={buildMailtoUrl()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[4px] bg-[#f08a4b] px-4 py-2.5 text-sm font-medium text-[#17122b] transition-colors duration-150 hover:bg-[#f4ead8]"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                <span>Open in mail app</span>
              </a>

              <button
                type="button"
                onClick={handleCopyNote}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[4px] border border-[#f4ead8]/25 px-4 py-2.5 text-sm text-[#f4ead8] transition-colors duration-150 hover:border-[#6fd6d0] hover:text-[#6fd6d0]"
              >
                {noteCopied ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>Copied note</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    <span>Copy note</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
