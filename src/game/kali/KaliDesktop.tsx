import { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  Cpu,
  FileCode,
  FileText,
  Folder,
  FolderSearch,
  Globe,
  LogOut,
  Maximize2,
  Minimize2,
  Minus,
  NotebookPen,
  ShieldAlert,
  Terminal as TermIcon,
  X,
} from 'lucide-react';
import { computeKaliWindowRect } from '../../utils/roomLogic';
import { BrowserApp } from './apps/BrowserApp';
import { EvidenceBoardApp } from './apps/EvidenceBoardApp';
import { FileManagerApp } from './apps/FileManagerApp';
import { MissionInfoApp } from './apps/MissionInfoApp';
import { NotesApp } from './apps/NotesApp';
import { ResumeViewerApp } from './apps/ResumeViewerApp';
import { SystemInfoApp } from './apps/SystemInfoApp';
import { TerminalApp } from './apps/TerminalApp';
import { TextEditorApp } from './apps/TextEditorApp';
import { ToolReferenceApp } from './apps/ToolReferenceApp';
import { IdentityReveal } from './IdentityReveal';
import {
  gameApiFetch,
  GameSessionSnapshot,
  InvestigationNotes,
  LabInfrastructureStatus,
  PublicTaskDefinition,
  setStoredSessionToken,
  WindowAppId,
} from './types';

interface DesktopWindow {
  id: WindowAppId;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  minimized: boolean;
  maximized: boolean;
  zIndex: number;
}

const APP_CATALOG: Array<{
  id: WindowAppId;
  label: string;
  icon: typeof TermIcon;
  accent: string;
  defaultSize: { w: number; h: number };
}> = [
  { id: 'missions', label: 'Mission Info', icon: ShieldAlert, accent: 'text-amber-300', defaultSize: { w: 780, h: 520 } },
  { id: 'terminal', label: 'Terminal', icon: TermIcon, accent: 'text-sky-300', defaultSize: { w: 700, h: 440 } },
  { id: 'files', label: 'File Manager', icon: Folder, accent: 'text-amber-400', defaultSize: { w: 680, h: 450 } },
  { id: 'browser', label: 'Browser', icon: Globe, accent: 'text-cyan-300', defaultSize: { w: 740, h: 500 } },
  { id: 'editor', label: 'Text Editor', icon: FileCode, accent: 'text-emerald-300', defaultSize: { w: 640, h: 450 } },
  { id: 'notes', label: 'Investigation Notes', icon: NotebookPen, accent: 'text-indigo-300', defaultSize: { w: 620, h: 500 } },
  { id: 'evidence', label: 'Evidence Board', icon: FolderSearch, accent: 'text-teal-300', defaultSize: { w: 620, h: 440 } },
  { id: 'reference', label: 'Tool Reference', icon: BookOpen, accent: 'text-violet-300', defaultSize: { w: 660, h: 470 } },
  { id: 'sysinfo', label: 'System Info', icon: Cpu, accent: 'text-slate-300', defaultSize: { w: 560, h: 410 } },
  { id: 'resume', label: 'Resume Viewer', icon: FileText, accent: 'text-emerald-400', defaultSize: { w: 740, h: 540 } },
];

interface KaliDesktopProps {
  onExitGame: () => void;
}

export function KaliDesktop({ onExitGame }: KaliDesktopProps) {
  const [session, setSession] = useState<GameSessionSnapshot | null>(null);
  const [tasks, setTasks] = useState<PublicTaskDefinition[]>([]);
  const [labStatus, setLabStatus] = useState<LabInfrastructureStatus | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editorPath, setEditorPath] = useState<string | null>(null);
  const [showAppMenu, setShowAppMenu] = useState(false);
  const [showIdentityReveal, setShowIdentityReveal] = useState(false);
  const [toast, setToast] = useState<{ speaker: 'Alex' | 'Maya'; text: string } | null>({
    speaker: 'Alex',
    text: 'Workstation online. Open Mission Info and inspect Case_001 inside File Manager.',
  });
  const [clockText, setClockText] = useState('');
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));

  useEffect(() => {
    const updateViewport = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', updateViewport);
    window.addEventListener('orientationchange', updateViewport);
    return () => {
      window.removeEventListener('resize', updateViewport);
      window.removeEventListener('orientationchange', updateViewport);
    };
  }, []);

  const [windows, setWindows] = useState<DesktopWindow[]>([
    {
      id: 'missions',
      title: 'Mission Info — THE MOTHEE FILES',
      x: 260,
      y: 28,
      width: 780,
      height: 520,
      minimized: false,
      maximized: false,
      zIndex: 15,
    },
  ]);

  const refreshLabStatus = useCallback(async () => {
    try {
      const res = await gameApiFetch('/api/lab/status');
      if (res.ok) {
        setLabStatus(await res.json());
      }
    } catch {
      // ignore transient poll failure
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await gameApiFetch('/api/game/session', { method: 'POST' });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to initialize session');
        if (!active) return;
        if (data.token) setStoredSessionToken(data.token);
        setSession(data.session);
        setTasks(data.tasks || []);
        await refreshLabStatus();
      } catch (err) {
        if (active) {
          setLoadError(
            err instanceof Error ? err.message : 'Unable to connect to game server'
          );
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshLabStatus]);

  useEffect(() => {
    const updateClock = () => {
      try {
        setClockText(
          new Intl.DateTimeFormat('en-IN', {
            timeZone: 'Asia/Kolkata',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: true,
          }).format(new Date())
        );
      } catch {
        setClockText(new Date().toLocaleTimeString());
      }
    };
    updateClock();
    const id = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(id);
  }, []);

  const openOrFocusApp = useCallback((appId: WindowAppId) => {
    setShowAppMenu(false);
    setWindows((prev) => {
      const nextZ = prev.reduce((m, w) => Math.max(m, w.zIndex), 15) + 1;
      const existing = prev.find((w) => w.id === appId);
      if (existing) {
        return prev.map((w) =>
          w.id === appId ? { ...w, minimized: false, zIndex: nextZ } : w
        );
      }
      const spec = APP_CATALOG.find((a) => a.id === appId)!;
      const offset = (prev.length % 5) * 26;
      return [
        ...prev,
        {
          id: appId,
          title: spec.label,
          x: 260 + offset,
          y: 28 + offset,
          width: spec.defaultSize.w,
          height: spec.defaultSize.h,
          minimized: false,
          maximized: false,
          zIndex: nextZ,
        },
      ];
    });
  }, []);

  const focusWindow = useCallback((appId: WindowAppId) => {
    setWindows((prev) => {
      const target = prev.find((w) => w.id === appId);
      if (!target) return prev;
      const maxZ = prev.reduce((m, w) => Math.max(m, w.zIndex), 15);
      if (target.zIndex >= maxZ && maxZ > 0) return prev;
      const nextZ = maxZ + 1;
      return prev.map((w) => (w.id === appId ? { ...w, zIndex: nextZ } : w));
    });
  }, []);

  const closeWindow = useCallback((appId: WindowAppId) => {
    setWindows((prev) => prev.filter((w) => w.id !== appId));
  }, []);

  const toggleMinimize = useCallback((appId: WindowAppId) => {
    setWindows((prev) =>
      prev.map((w) =>
        w.id === appId ? { ...w, minimized: !w.minimized } : w
      )
    );
  }, []);

  const toggleMaximize = useCallback((appId: WindowAppId) => {
    setWindows((prev) =>
      prev.map((w) =>
        w.id === appId ? { ...w, maximized: !w.maximized } : w
      )
    );
  }, []);

  const startDraggingWindow = (
    appId: WindowAppId,
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    if ((e.target as HTMLElement).closest('button')) return;
    const win = windows.find((w) => w.id === appId);
    if (!win || win.maximized) return;
    focusWindow(appId);
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = win.x;
    const origY = win.y;

    const onMove = (me: PointerEvent) => {
      const dx = me.clientX - startX;
      const dy = me.clientY - startY;
      setWindows((prev) =>
        prev.map((w) =>
          w.id === appId
            ? {
                ...w,
                x: Math.max(0, origX + dx),
                y: Math.max(0, origY + dy),
              }
            : w
        )
      );
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  if (loadError) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#070d18] p-6 text-center font-mono text-slate-200">
        <p className="text-sm text-rose-300">{loadError}</p>
        <button
          type="button"
          onClick={onExitGame}
          className="mt-4 cursor-pointer rounded bg-[#f08a4b] px-4 py-2 text-xs font-semibold text-[#14100c]"
        >
          Return to Portfolio
        </button>
      </div>
    );
  }

  return (
    <div
      data-testid="kali-desktop"
      className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#07111e] text-slate-100 select-none"
      style={{
        backgroundImage:
          'radial-gradient(circle at 65% 35%, rgba(14, 116, 144, 0.22), transparent 52%), radial-gradient(circle at 20% 80%, rgba(30, 58, 138, 0.25), transparent 50%), linear-gradient(160deg, #060d18 0%, #0a182d 55%, #07101b 100%)',
      }}
    >
      {/* Top Panel / Taskbar */}
      <header className="relative z-40 flex h-10 shrink-0 items-center justify-between gap-2 border-b border-slate-800/90 bg-[#080f1c]/95 px-2 text-xs sm:px-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            data-testid="kali-apps-menu-btn"
            onClick={() => setShowAppMenu((m) => !m)}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded bg-sky-600/20 px-2 py-1 font-mono text-[11px] font-semibold text-sky-300 hover:bg-sky-600/35 sm:px-2.5 sm:text-xs"
          >
            <span>Applications</span>
          </button>

          <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
            {windows.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() =>
                  w.minimized ? openOrFocusApp(w.id) : toggleMinimize(w.id)
                }
                className={`max-w-[120px] shrink-0 cursor-pointer truncate rounded px-2 py-1 font-mono text-[11px] sm:max-w-[150px] ${
                  w.minimized
                    ? 'bg-slate-900 text-slate-400'
                    : 'bg-slate-800 text-sky-200 border border-sky-500/30'
                }`}
              >
                {w.title.split('—')[0].trim()}
              </button>
            ))}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 font-mono text-[11px] sm:gap-2.5">
          {session && (
            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-emerald-300 sm:px-2 sm:text-[11px]">
              {session.completedTasks.length}/10
              <span className="hidden sm:inline"> Tasks</span>
            </span>
          )}
          <span
            className={`hidden rounded px-2 py-0.5 lg:inline ${
              labStatus?.mode === 'gateway-connected'
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'bg-sky-500/15 text-sky-300'
            }`}
          >
            {labStatus?.mode === 'gateway-connected'
              ? 'Docker PTY'
              : 'Lab Shell Ready'}
          </span>
          <span className="hidden text-slate-300 lg:inline">{clockText} IST</span>
          <button
            type="button"
            data-testid="kali-exit-game-btn"
            onClick={onExitGame}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded border border-[#f08a4b]/50 px-2 py-1 text-[#f08a4b] hover:bg-[#f08a4b] hover:text-[#14100c]"
          >
            <LogOut className="h-3 w-3" />
            <span className="hidden sm:inline">Exit Game</span>
            <span className="sm:hidden">Exit</span>
          </button>
        </div>

        {/* Applications Dropdown */}
        {showAppMenu && (
          <div className="absolute top-10 left-2 z-50 max-h-[calc(100dvh-52px)] w-60 overflow-y-auto rounded-md border border-slate-700 bg-[#0b1322] p-1.5 shadow-2xl">
            {APP_CATALOG.map((app) => {
              const Icon = app.icon;
              return (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => openOrFocusApp(app.id)}
                  className="flex w-full cursor-pointer items-center gap-2.5 rounded px-2.5 py-2 text-left font-mono text-xs text-slate-200 hover:bg-slate-800"
                >
                  <Icon className={`h-4 w-4 shrink-0 ${app.accent}`} />
                  <span>{app.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </header>

      {/* Alex & Maya Notification Toast: in-flow strip below taskbar on mobile/tablet so nothing is covered; floating bottom-right on desktop */}
      {toast && (
        <div
          data-testid="kali-toast"
          className="shrink-0 border-b border-sky-500/35 bg-[#0b1322]/95 px-3 py-2 shadow-lg lg:fixed lg:right-3 lg:bottom-3 lg:z-50 lg:max-w-xs lg:rounded-lg lg:border lg:p-3 lg:shadow-xl"
        >
          <div className="flex items-start justify-between gap-2 font-mono text-xs">
            <div className="min-w-0">
              <span
                className={
                  toast.speaker === 'Alex'
                    ? 'font-semibold text-sky-300'
                    : 'font-semibold text-amber-300'
                }
              >
                {toast.speaker}:
              </span>{' '}
              <span className="text-slate-200">{toast.text}</span>
            </div>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => setToast(null)}
              className="shrink-0 cursor-pointer rounded p-0.5 text-slate-400 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Desktop Canvas & Icon Grid + Windows */}
      <div
        className="relative min-h-0 flex-1 overflow-hidden"
        onClick={() => {
          if (showAppMenu) setShowAppMenu(false);
        }}
      >
        {/* Subtle Kali emblem watermark */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-10">
          <div className="text-center font-mono">
            <div className="text-5xl font-bold tracking-[0.3em] text-sky-400">
              KALI
            </div>
            <div className="mt-1 text-xs tracking-[0.4em] text-slate-300">
              THE MOTHEE FILES
            </div>
          </div>
        </div>

        {/* Desktop Icons (scrollable grid on mobile/tablet, 2-col left rail on desktop) */}
        <div className="relative z-10 h-full overflow-y-auto p-3 sm:p-4 lg:max-w-[230px]">
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-2">
            {APP_CATALOG.map((app) => {
              const Icon = app.icon;
              return (
                <button
                  key={app.id}
                  type="button"
                  data-testid={`desktop-icon-${app.id}`}
                  onClick={() => openOrFocusApp(app.id)}
                  className="flex cursor-pointer flex-col items-center gap-1.5 rounded-md p-2 text-center transition-colors hover:bg-sky-500/15 focus-visible:outline-2 focus-visible:outline-sky-400"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700/80 bg-[#0c1628]/90 shadow">
                    <Icon className={`h-5 w-5 ${app.accent}`} />
                  </div>
                  <span className="font-mono text-[11px] leading-tight text-slate-200 drop-shadow">
                    {app.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Open Windows */}
        {session &&
          windows
            .filter((w) => !w.minimized)
            .map((win) => {
              const rect = computeKaliWindowRect(win, viewport);

              return (
                <div
                  key={win.id}
                  data-testid={`window-${win.id}`}
                  onPointerDown={() => focusWindow(win.id)}
                  style={
                    rect.full
                      ? { zIndex: win.zIndex }
                      : {
                          left: rect.left,
                          top: rect.top,
                          width: rect.width,
                          height: rect.height,
                          zIndex: win.zIndex,
                        }
                  }
                  className={`absolute flex flex-col overflow-hidden rounded-lg border border-slate-700/90 bg-[#0c121e] shadow-2xl ${
                    rect.full ? 'inset-1.5' : ''
                  }`}
                >
                  {/* Title Bar */}
                  <div
                    onPointerDown={(e) => {
                      if (!rect.full) startDraggingWindow(win.id, e);
                    }}
                    className={`flex h-8 shrink-0 items-center justify-between border-b border-slate-800 bg-[#131c2e] px-3 ${
                      rect.full ? '' : 'cursor-move'
                    }`}
                  >
                    <span className="truncate font-mono text-xs font-medium text-slate-200">
                      {win.title}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label="Minimize"
                        onClick={() => toggleMinimize(win.id)}
                        className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        aria-label="Maximize"
                        onClick={() => toggleMaximize(win.id)}
                        className="hidden cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:inline-flex"
                      >
                        {win.maximized ? (
                          <Minimize2 className="h-3 w-3" />
                        ) : (
                          <Maximize2 className="h-3 w-3" />
                        )}
                      </button>
                      <button
                        type="button"
                        aria-label="Close"
                        data-testid={`close-window-${win.id}`}
                        onClick={() => closeWindow(win.id)}
                        className="cursor-pointer rounded p-1 text-slate-400 hover:bg-rose-600 hover:text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  {/* Window Content */}
                  <div className="min-h-0 flex-1 overflow-hidden">
                    {win.id === 'terminal' && (
                      <TerminalApp
                        labStatus={labStatus}
                        onRefreshStatus={refreshLabStatus}
                      />
                    )}
                    {win.id === 'files' && (
                      <FileManagerApp
                        onOpenFileInEditor={(p) => {
                          setEditorPath(p);
                          openOrFocusApp('editor');
                        }}
                      />
                    )}
                    {win.id === 'browser' && <BrowserApp />}
                    {win.id === 'editor' && (
                      <TextEditorApp initialPath={editorPath} />
                    )}
                    {win.id === 'notes' && (
                      <NotesApp
                        notes={session.notes}
                        onNotesSaved={(updated: InvestigationNotes) =>
                          setSession((s) => (s ? { ...s, notes: updated } : s))
                        }
                      />
                    )}
                    {win.id === 'evidence' && (
                      <EvidenceBoardApp evidence={session.evidence} />
                    )}
                    {win.id === 'missions' && (
                      <MissionInfoApp
                        tasks={tasks}
                        session={session}
                        onSessionUpdate={(next, nextToast) => {
                          setSession(next);
                          if (nextToast) setToast(nextToast);
                        }}
                        onFinalIdentityUnlock={() => setShowIdentityReveal(true)}
                      />
                    )}
                    {win.id === 'reference' && <ToolReferenceApp />}
                    {win.id === 'sysinfo' && (
                      <SystemInfoApp
                        session={session}
                        labStatus={labStatus}
                        onRefreshStatus={refreshLabStatus}
                      />
                    )}
                    {win.id === 'resume' && <ResumeViewerApp session={session} />}
                  </div>
                </div>
              );
            })}

      </div>

      {/* Identity Reveal Finale Overlay */}
      {showIdentityReveal && (
        <IdentityReveal
          onOpenResume={() => {
            setShowIdentityReveal(false);
            openOrFocusApp('resume');
          }}
          onContinueDesktop={() => setShowIdentityReveal(false)}
          onExitGame={onExitGame}
        />
      )}
    </div>
  );
}
