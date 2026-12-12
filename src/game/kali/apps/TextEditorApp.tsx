import { useCallback, useEffect, useState } from 'react';
import { Check, FileCode, Save } from 'lucide-react';
import { gameApiFetch } from '../types';

interface TextEditorAppProps {
  initialPath: string | null;
}

const QUICK_FILES = [
  'Case_001/manifest.txt',
  'Case_001/topology_brief.txt',
  'Notes/onboarding.txt',
  'Reports/template_report.md',
  'Recovered_Files/node_checksum.sha256',
];

export function TextEditorApp({ initialPath }: TextEditorAppProps) {
  const [filePath, setFilePath] = useState(
    initialPath || 'Case_001/manifest.txt'
  );
  const [content, setContent] = useState('');
  const [savedContent, setSavedContent] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loadFile = useCallback(async (target: string) => {
    setLoading(true);
    setStatus(null);
    try {
      const res = await gameApiFetch(
        `/api/game/fs/read?path=${encodeURIComponent(target)}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not read file');
      setFilePath(data.path);
      setContent(data.content);
      setSavedContent(data.content);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Load failed');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialPath) {
      loadFile(initialPath);
    }
  }, [initialPath, loadFile]);

  useEffect(() => {
    loadFile(filePath);
  }, []);

  const handleSave = async () => {
    setStatus('Saving...');
    try {
      const res = await gameApiFetch('/api/game/fs/write', {
        method: 'POST',
        body: JSON.stringify({ path: filePath, content }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      setSavedContent(content);
      setStatus('Saved to workspace');
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Save error');
    }
  };

  const dirty = content !== savedContent;

  return (
    <div className="flex h-full flex-col bg-[#0c121e] text-slate-200">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#11192a] px-3 py-2 text-xs">
        <div className="flex min-w-0 flex-1 items-center gap-2 font-mono">
          <FileCode className="h-3.5 w-3.5 shrink-0 text-sky-400" />
          <span className="truncate text-sky-300">~/Desktop/Investigation/{filePath}</span>
          {dirty && <span className="shrink-0 text-amber-400">*</span>}
        </div>

        <div className="flex items-center gap-2">
          <select
            value={QUICK_FILES.includes(filePath) ? filePath : ''}
            onChange={(e) => {
              if (e.target.value) loadFile(e.target.value);
            }}
            className="rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[11px] text-slate-300"
          >
            <option value="">Quick open...</option>
            {QUICK_FILES.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleSave}
            className="inline-flex cursor-pointer items-center gap-1 rounded bg-sky-600 px-2.5 py-1 font-mono text-[11px] font-medium text-white hover:bg-sky-500"
          >
            <Save className="h-3 w-3" />
            <span>Save</span>
          </button>
        </div>
      </div>

      {status && (
        <div className="flex items-center gap-1.5 border-b border-slate-800 bg-slate-900/80 px-3 py-1 font-mono text-[11px] text-emerald-300">
          <Check className="h-3 w-3" />
          <span>{status}</span>
        </div>
      )}

      <textarea
        value={loading ? 'Loading file...' : content}
        onChange={(e) => setContent(e.target.value)}
        spellCheck={false}
        className="min-h-0 flex-1 resize-none bg-[#090d16] p-3 font-mono text-xs leading-relaxed text-slate-200 focus:outline-none"
      />
    </div>
  );
}
