import { useCallback, useEffect, useState } from 'react';
import {
  ChevronRight,
  Eye,
  EyeOff,
  FileText,
  Folder,
  FolderOpen,
  RefreshCw,
} from 'lucide-react';
import { gameApiFetch, WorkspaceEntry } from '../types';

interface FileManagerAppProps {
  onOpenFileInEditor: (filePath: string) => void;
}

export function FileManagerApp({ onOpenFileInEditor }: FileManagerAppProps) {
  const [currentPath, setCurrentPath] = useState('');
  const [showHidden, setShowHidden] = useState(false);
  const [entries, setEntries] = useState<WorkspaceEntry[]>([]);
  const [selected, setSelected] = useState<WorkspaceEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDir = useCallback(async (dirPath: string, hidden: boolean) => {
    setLoading(true);
    setError(null);
    try {
      const res = await gameApiFetch(
        `/api/game/fs/list?path=${encodeURIComponent(dirPath)}&hidden=${
          hidden ? 'true' : 'false'
        }`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to read directory');
      setEntries(data.entries || []);
      setSelected(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to list files');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDir(currentPath, showHidden);
  }, [currentPath, showHidden, loadDir]);

  const segments = currentPath ? currentPath.split('/').filter(Boolean) : [];

  return (
    <div className="flex h-full flex-col bg-[#0c121e] text-slate-200">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#11192a] px-3 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-1 font-mono text-slate-300">
          <button
            type="button"
            onClick={() => setCurrentPath('')}
            className="cursor-pointer rounded px-1.5 py-0.5 hover:bg-slate-800 text-sky-400"
          >
            ~/Desktop/Investigation
          </button>
          {segments.map((seg, i) => {
            const target = segments.slice(0, i + 1).join('/');
            return (
              <span key={target} className="flex items-center gap-1">
                <ChevronRight className="h-3 w-3 text-slate-500" />
                <button
                  type="button"
                  onClick={() => setCurrentPath(target)}
                  className="cursor-pointer rounded px-1.5 py-0.5 hover:bg-slate-800"
                >
                  {seg}
                </button>
              </span>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="toggle-hidden-files"
            onClick={() => setShowHidden((h) => !h)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-2.5 py-1 font-mono text-[11px] ${
              showHidden
                ? 'border-sky-500 bg-sky-500/15 text-sky-300'
                : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
            }`}
          >
            {showHidden ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
            <span>{showHidden ? 'Hidden Shown' : 'Show Hidden'}</span>
          </button>
          <button
            type="button"
            onClick={() => loadDir(currentPath, showHidden)}
            className="inline-flex cursor-pointer items-center rounded border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:border-sky-500"
            aria-label="Refresh folder"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Main list + inspector */}
      <div className="grid min-h-0 flex-1 grid-cols-1 sm:grid-cols-[1fr_210px]">
        <div className="overflow-y-auto p-3">
          {error && (
            <div className="rounded border border-rose-500/40 bg-rose-950/30 p-2 text-xs text-rose-300">
              {error}
            </div>
          )}

          {loading ? (
            <div className="py-8 text-center font-mono text-xs text-slate-400">
              Loading directory...
            </div>
          ) : entries.length === 0 ? (
            <div className="py-8 text-center font-mono text-xs text-slate-500">
              Empty directory
            </div>
          ) : (
            <div className="space-y-1">
              {currentPath && (
                <button
                  type="button"
                  onClick={() =>
                    setCurrentPath(segments.slice(0, -1).join('/'))
                  }
                  className="flex w-full cursor-pointer items-center gap-2 rounded px-2.5 py-1.5 text-left font-mono text-xs text-slate-400 hover:bg-slate-800/70"
                >
                  <FolderOpen className="h-4 w-4 text-amber-400" />
                  <span>.. (Parent Directory)</span>
                </button>
              )}

              {entries.map((entry) => {
                const isSelected = selected?.path === entry.path;
                return (
                  <button
                    key={entry.path}
                    type="button"
                    data-testid={`fs-entry-${entry.name}`}
                    onClick={() => {
                      setSelected(entry);
                      if (entry.type === 'dir') {
                        setCurrentPath(entry.path);
                      } else {
                        onOpenFileInEditor(entry.path);
                      }
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded px-2.5 py-2 text-left font-mono text-xs transition-colors ${
                      isSelected
                        ? 'bg-sky-500/20 text-sky-200'
                        : 'hover:bg-slate-800/75 text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      {entry.type === 'dir' ? (
                        <Folder className="h-4 w-4 shrink-0 text-amber-400" />
                      ) : (
                        <FileText className="h-4 w-4 shrink-0 text-sky-400" />
                      )}
                      <span className="truncate">{entry.name}</span>
                      {entry.hidden && (
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-amber-300">
                          hidden
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 text-[11px] text-slate-500">
                      {entry.type === 'dir' ? 'folder' : `${entry.size} B`}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Properties sidebar */}
        <aside className="hidden border-l border-slate-800 bg-[#090e18] p-3 text-xs sm:block">
          <div className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
            Properties
          </div>
          {selected ? (
            <div className="mt-3 space-y-2 font-mono text-[11px]">
              <div>
                <div className="text-slate-500">Name</div>
                <div className="break-all text-slate-200">{selected.name}</div>
              </div>
              <div>
                <div className="text-slate-500">Path</div>
                <div className="break-all text-sky-300">
                  ~/Desktop/Investigation/{selected.path}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Size</div>
                <div className="text-slate-300">{selected.size} bytes</div>
              </div>
            </div>
          ) : (
            <p className="mt-3 text-[11px] text-slate-500">
              Click any folder to open it, or click a file to inspect it in Text
              Editor.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
