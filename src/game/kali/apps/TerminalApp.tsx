import '@xterm/xterm/css/xterm.css';
import { FitAddon } from '@xterm/addon-fit';
import { Terminal } from '@xterm/xterm';
import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, Terminal as TermIcon } from 'lucide-react';
import {
  gameApiFetch,
  getStoredSessionToken,
  LabInfrastructureStatus,
  setStoredSessionToken,
} from '../types';

interface TerminalAppProps {
  labStatus: LabInfrastructureStatus | null;
  onRefreshStatus: () => void;
}

export function TerminalApp({ labStatus, onRefreshStatus }: TerminalAppProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitRef = useRef<FitAddon | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const wsConnectedRef = useRef(false);
  const retriedSessionRef = useRef(false);
  const disposedRef = useRef(false);

  const [wsState, setWsState] = useState<'connecting' | 'connected' | 'offline'>(
    'connecting'
  );
  const [statusBanner, setStatusBanner] = useState<string>(
    'Connecting to isolated Kali lab shell...'
  );

  const connectWebSocket = useCallback(async (forceSessionRefresh = false) => {
    if (disposedRef.current || !termRef.current) return;

    try {
      wsRef.current?.close();
    } catch {
      // ignore close errors on stale socket
    }

    wsConnectedRef.current = false;
    setWsState('connecting');
    setStatusBanner('Connecting to isolated Kali lab shell...');

    let token = getStoredSessionToken();
    if (forceSessionRefresh || !token) {
      try {
        const res = await gameApiFetch('/api/game/session', { method: 'POST' });
        if (res.ok) {
          const data = await res.json();
          if (data.token) {
            setStoredSessionToken(data.token);
            token = data.token;
          }
        }
      } catch {
        // continue with cookie auth fallback
      }
    }

    if (disposedRef.current) return;

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws/terminal${
      token ? `?token=${encodeURIComponent(token)}` : ''
    }`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    let everConnected = false;

    ws.onmessage = (event) => {
      const term = termRef.current;
      if (!term) return;
      try {
        const msg = JSON.parse(String(event.data));
        if (msg.type === 'status') {
          if (msg.connected) {
            everConnected = true;
            retriedSessionRef.current = false;
            wsConnectedRef.current = true;
            setWsState('connected');
            setStatusBanner(
              msg.status?.mode === 'gateway-connected'
                ? 'Docker Kali PTY Connected'
                : 'Isolated Lab Shell Ready (~/Desktop/Investigation)'
            );
            term.focus();
          } else {
            wsConnectedRef.current = false;
            setWsState('offline');
            setStatusBanner(msg.status?.message || 'Shell disconnected');
          }
          return;
        }
        if (msg.type === 'output' && typeof msg.data === 'string') {
          term.write(msg.data);
        }
      } catch {
        term.write(String(event.data));
      }
    };

    ws.onerror = () => {
      if (wsRef.current !== ws) return;
      wsConnectedRef.current = false;
      setWsState('offline');
      setStatusBanner('Unable to reach /ws/terminal');
    };

    ws.onclose = () => {
      if (wsRef.current !== ws || disposedRef.current) return;
      wsConnectedRef.current = false;
      if (!everConnected && !retriedSessionRef.current) {
        retriedSessionRef.current = true;
        void connectWebSocket(true);
        return;
      }
      setWsState('offline');
      setStatusBanner('Shell disconnected — click Reconnect');
    };
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    disposedRef.current = false;

    const term = new Terminal({
      cursorBlink: true,
      fontFamily: '"JetBrains Mono", monospace',
      fontSize: typeof window !== 'undefined' && window.innerWidth < 640 ? 11 : 13,
      theme: {
        background: '#090d16',
        foreground: '#e2e8f0',
        cursor: '#38bdf8',
        selectionBackground: '#1e3a5f',
      },
      convertEol: true,
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(el);
    try {
      fit.fit();
    } catch {
      // ignore initial layout before paint
    }
    term.focus();
    termRef.current = term;
    fitRef.current = fit;

    const dataDisposable = term.onData((data) => {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN && wsConnectedRef.current) {
        ws.send(JSON.stringify({ type: 'input', data }));
      }
    });

    const observer = new ResizeObserver(() => {
      try {
        fit.fit();
        const ws = wsRef.current;
        if (ws && ws.readyState === WebSocket.OPEN && wsConnectedRef.current) {
          ws.send(
            JSON.stringify({
              type: 'resize',
              cols: term.cols,
              rows: term.rows,
            })
          );
        }
      } catch {
        // ignore resize before visible
      }
    });
    observer.observe(el);

    void connectWebSocket(false);

    return () => {
      disposedRef.current = true;
      observer.disconnect();
      dataDisposable.dispose();
      try {
        wsRef.current?.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
      term.dispose();
      termRef.current = null;
    };
  }, [connectWebSocket]);

  const handleRecheck = () => {
    onRefreshStatus();
    if (wsState !== 'connected' || wsRef.current?.readyState !== WebSocket.OPEN) {
      retriedSessionRef.current = false;
      void connectWebSocket(true);
    } else {
      termRef.current?.focus();
    }
  };

  const sendTerminalSequence = (seq: string) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN && wsConnectedRef.current) {
      ws.send(JSON.stringify({ type: 'input', data: seq }));
      termRef.current?.focus();
    }
  };

  const modeLabel =
    labStatus?.mode === 'gateway-connected'
      ? 'Docker PTY Online'
      : 'Lab Shell Ready';

  return (
    <div
      data-testid="terminal-app-root"
      className="flex h-full select-text flex-col bg-[#090d16] text-slate-200"
      onClick={() => termRef.current?.focus()}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#0d1422] px-3 py-2 text-xs">
        <div className="flex items-center gap-2 font-mono">
          <TermIcon
            className={`h-3.5 w-3.5 ${
              wsState === 'connected' ? 'text-emerald-400' : 'text-amber-400'
            }`}
          />
          <span
            className={
              wsState === 'connected' ? 'text-emerald-300' : 'text-amber-300'
            }
          >
            {wsState === 'connected'
              ? modeLabel
              : wsState === 'offline'
              ? 'Disconnected'
              : 'Connecting...'}
          </span>
          <span className="hidden text-slate-400 sm:inline">· {statusBanner}</span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleRecheck();
          }}
          className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[11px] text-slate-300 hover:border-sky-500"
        >
          <RefreshCw className="h-3 w-3" />
          <span>{wsState === 'offline' ? 'Reconnect' : 'Recheck'}</span>
        </button>
      </div>

      <div ref={containerRef} className="min-h-0 flex-1 p-2" />

      {/* Mobile & Tablet Touch Quick-Key Strip (hidden on desktop) */}
      <div
        className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-t border-slate-800 bg-[#0d1422] px-2 py-1.5 font-mono text-[11px] lg:hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {[
          { label: 'Tab', seq: '\t' },
          { label: '↑', seq: '\x1b[A' },
          { label: '↓', seq: '\x1b[B' },
          { label: 'Ctrl+C', seq: '\x03' },
          { label: 'ls -la', seq: 'ls -la\r' },
          { label: 'clear', seq: 'clear\r' },
        ].map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => sendTerminalSequence(item.seq)}
            className="shrink-0 cursor-pointer rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-slate-200 active:bg-sky-600 active:text-white"
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
