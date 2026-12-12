import { useEffect, useState } from 'react';
import { ArrowLeft, Globe, Plus, RotateCw, ShieldAlert, Trash2 } from 'lucide-react';
import { gameApiFetch } from '../types';

interface BrowserResponse {
  url: string;
  status: number;
  statusText: string;
  headers: Record<string, string>;
  contentType: string;
  body: string;
}

export function BrowserApp() {
  const [address, setAddress] = useState('http://target.lab/');
  const [history, setHistory] = useState<string[]>(['http://target.lab/']);
  const [historyIdx, setHistoryIdx] = useState(0);
  const [viewMode, setViewMode] = useState<'preview' | 'headers' | 'source'>(
    'preview'
  );
  const [showCustomHeaders, setShowCustomHeaders] = useState(false);
  const [customHeaderKey, setCustomHeaderKey] = useState('X-Staging-Role');
  const [customHeaderVal, setCustomHeaderVal] = useState('');
  const [activeHeaders, setActiveHeaders] = useState<Record<string, string>>({});
  const [response, setResponse] = useState<BrowserResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const navigate = async (
    targetUrl: string,
    pushHistory = true,
    overrideHeaders?: Record<string, string>
  ) => {
    setLoading(true);
    try {
      const hdrs = overrideHeaders ?? activeHeaders;
      const res = await gameApiFetch('/api/game/browser/fetch', {
        method: 'POST',
        body: JSON.stringify({ url: targetUrl, headers: hdrs }),
      });
      const data = (await res.json()) as BrowserResponse;
      setResponse(data);
      setAddress(data.url || targetUrl);
      if (pushHistory) {
        const nextHist = history.slice(0, historyIdx + 1);
        nextHist.push(data.url || targetUrl);
        setHistory(nextHist);
        setHistoryIdx(nextHist.length - 1);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    navigate('http://target.lab/', false, {});
  }, []);

  const applyCustomHeader = () => {
    const k = customHeaderKey.trim();
    const v = customHeaderVal.trim();
    if (!k) return;
    const next = { ...activeHeaders };
    if (v) next[k] = v;
    else delete next[k];
    setActiveHeaders(next);
    navigate(address, false, next);
  };

  return (
    <div className="flex h-full flex-col bg-[#0c121e] text-slate-200">
      {/* Address bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          navigate(address, true);
        }}
        className="flex flex-wrap items-center gap-2 border-b border-slate-800 bg-[#11192a] px-3 py-2"
      >
        <button
          type="button"
          disabled={historyIdx <= 0}
          onClick={() => {
            const idx = Math.max(0, historyIdx - 1);
            setHistoryIdx(idx);
            navigate(history[idx], false);
          }}
          className="cursor-pointer rounded border border-slate-700 p-1.5 text-slate-300 disabled:opacity-35"
          aria-label="Back"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => navigate(address, false)}
          className="cursor-pointer rounded border border-slate-700 p-1.5 text-slate-300 hover:border-sky-500"
          aria-label="Reload"
        >
          <RotateCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>

        <div className="flex min-w-[140px] flex-1 items-center gap-2 rounded border border-slate-700 bg-[#090d16] px-2.5 py-1.5 font-mono text-xs">
          <Globe className="h-3.5 w-3.5 shrink-0 text-sky-400" />
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            data-testid="browser-address-input"
            className="w-full bg-transparent text-slate-100 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          className="cursor-pointer rounded bg-sky-600 px-3 py-1.5 font-mono text-xs font-medium text-white hover:bg-sky-500"
        >
          Go
        </button>

        <button
          type="button"
          onClick={() => setShowCustomHeaders((s) => !s)}
          className={`cursor-pointer rounded border px-2.5 py-1.5 font-mono text-[11px] ${
            showCustomHeaders || Object.keys(activeHeaders).length > 0
              ? 'border-amber-500 bg-amber-500/15 text-amber-300'
              : 'border-slate-700 text-slate-300'
          }`}
        >
          Custom Header
        </button>
      </form>

      {/* Bookmarks + Inspector tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#0b111d] px-3 py-1.5 text-[11px] font-mono">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-slate-500">Scope: target.lab</span>
          {[
            'http://target.lab/',
            'http://target.lab/robots.txt',
            'http://target.lab/api/health',
          ].map((bm) => (
            <button
              key={bm}
              type="button"
              onClick={() => navigate(bm, true)}
              className="cursor-pointer rounded bg-slate-800/80 px-2 py-0.5 text-sky-300 hover:bg-slate-700"
            >
              {bm.replace('http://target.lab', '') || '/'}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          {(['preview', 'headers', 'source'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              data-testid={`browser-tab-${mode}`}
              onClick={() => setViewMode(mode)}
              className={`cursor-pointer rounded px-2 py-0.5 capitalize ${
                viewMode === mode
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* Custom Header drawer (Tasks 07-08) */}
      {showCustomHeaders && (
        <div className="flex flex-wrap items-center gap-2 border-b border-amber-500/30 bg-amber-950/20 px-3 py-2 font-mono text-xs">
          <input
            type="text"
            placeholder="Header Name"
            value={customHeaderKey}
            onChange={(e) => setCustomHeaderKey(e.target.value)}
            className="w-full rounded border border-slate-700 bg-[#090d16] px-2 py-1 text-slate-100 sm:w-40"
          />
          <input
            type="text"
            placeholder="Header Value"
            value={customHeaderVal}
            onChange={(e) => setCustomHeaderVal(e.target.value)}
            className="w-full rounded border border-slate-700 bg-[#090d16] px-2 py-1 text-slate-100 sm:w-40"
          />
          <button
            type="button"
            onClick={applyCustomHeader}
            className="inline-flex cursor-pointer items-center gap-1 rounded bg-amber-600 px-2.5 py-1 text-slate-950 font-semibold hover:bg-amber-500"
          >
            <Plus className="h-3 w-3" />
            <span>Send Header</span>
          </button>
          {Object.keys(activeHeaders).length > 0 && (
            <button
              type="button"
              onClick={() => {
                setActiveHeaders({});
                setCustomHeaderVal('');
                navigate(address, false, {});
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-700 px-2 py-1 text-slate-300"
            >
              <Trash2 className="h-3 w-3" />
              <span>Clear</span>
            </button>
          )}
        </div>
      )}

      {/* Viewport */}
      <div className="min-h-0 flex-1 overflow-y-auto bg-[#090d16] p-4">
        {response && (
          <div className="mb-3 flex items-center gap-2 font-mono text-xs">
            <span
              className={`rounded px-2 py-0.5 font-semibold ${
                response.status >= 200 && response.status < 300
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-amber-500/20 text-amber-300'
              }`}
            >
              HTTP {response.status} {response.statusText}
            </span>
            <span className="text-slate-500">{response.contentType}</span>
          </div>
        )}

        {!response ? (
          <div className="font-mono text-xs text-slate-400">Loading target.lab...</div>
        ) : viewMode === 'headers' ? (
          <div className="space-y-1.5 rounded border border-slate-800 bg-[#0e1523] p-3 font-mono text-xs">
            {Object.entries(response.headers).map(([k, v]) => (
              <div key={k} className="flex flex-wrap gap-2">
                <span className="text-sky-400">{k}:</span>
                <span className="text-slate-200">{v}</span>
              </div>
            ))}
          </div>
        ) : viewMode === 'source' ? (
          <pre className="whitespace-pre-wrap break-words rounded border border-slate-800 bg-[#0e1523] p-3 font-mono text-xs leading-relaxed text-emerald-200">
            {response.body}
          </pre>
        ) : response.status === 403 ? (
          <div className="rounded-lg border border-rose-500/40 bg-rose-950/20 p-4 font-mono text-xs text-rose-200">
            <div className="flex items-center gap-2 font-semibold text-rose-300">
              <ShieldAlert className="h-4 w-4" />
              <span>Isolated Scope Enforcement</span>
            </div>
            <pre className="mt-2 whitespace-pre-wrap">{response.body}</pre>
          </div>
        ) : response.contentType.includes('html') ? (
          <div className="space-y-4 rounded-lg border border-slate-800 bg-[#101828] p-5">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-widest text-sky-400">
                MotheeNode · 172.28.0.20
              </div>
              <h3 className="mt-1 text-xl font-semibold text-white">
                MotheeNode Staging Portal
              </h3>
              <p className="mt-1 text-sm text-slate-300">
                Authorized Ethical Training Target — Isolated Docker Bridge
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => navigate('http://target.lab/robots.txt', true)}
                className="cursor-pointer rounded border border-slate-700 bg-slate-900 px-3 py-1.5 font-mono text-xs text-sky-300 hover:border-sky-500"
              >
                Open /robots.txt
              </button>
              <button
                type="button"
                onClick={() => navigate('http://target.lab/api/health', true)}
                className="cursor-pointer rounded border border-slate-700 bg-slate-900 px-3 py-1.5 font-mono text-xs text-sky-300 hover:border-sky-500"
              >
                Open /api/health
              </button>
            </div>
            <p className="font-mono text-xs text-slate-400">
              Tip: Switch to the <span className="text-sky-300">Headers</span> or{' '}
              <span className="text-sky-300">Source</span> tab above to inspect server
              banners and HTML comments.
            </p>
          </div>
        ) : (
          <pre className="whitespace-pre-wrap break-words rounded border border-slate-800 bg-[#0e1523] p-4 font-mono text-xs leading-relaxed text-slate-100">
            {response.body}
          </pre>
        )}
      </div>
    </div>
  );
}
