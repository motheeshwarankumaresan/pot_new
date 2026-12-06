import { Cpu, RefreshCw, Shield } from 'lucide-react';
import { GameSessionSnapshot, LabInfrastructureStatus } from '../types';

interface SystemInfoAppProps {
  session: GameSessionSnapshot;
  labStatus: LabInfrastructureStatus | null;
  onRefreshStatus: () => void;
}

export function SystemInfoApp({
  session,
  labStatus,
  onRefreshStatus,
}: SystemInfoAppProps) {
  return (
    <div className="flex h-full flex-col bg-[#0c121e] text-slate-200">
      <div className="flex items-center justify-between border-b border-slate-800 bg-[#11192a] px-3 py-2 text-xs">
        <div className="flex items-center gap-2 font-mono text-sky-300">
          <Cpu className="h-3.5 w-3.5" />
          <span>System & Lab Infrastructure</span>
        </div>
        <button
          type="button"
          onClick={onRefreshStatus}
          className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[11px] text-slate-300 hover:border-sky-500"
        >
          <RefreshCw className="h-3 w-3" />
          <span>Refresh</span>
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 font-mono text-xs">
        <div className="rounded border border-slate-800 bg-[#090d16] p-3 space-y-1.5">
          <div className="text-slate-400 uppercase text-[11px]">Session Context</div>
          <div>Session ID: <span className="text-sky-300">{session.sessionId}</span></div>
          <div>Workspace: <span className="text-slate-200">~/Desktop/Investigation</span></div>
          <div>Completed Tasks: <span className="text-emerald-300">{session.completedTasks.length} / 10</span></div>
          <div>Target Node Scope: <span className="text-amber-300">target.lab (172.28.0.20)</span></div>
        </div>

        <div className="rounded border border-slate-800 bg-[#090d16] p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] uppercase text-slate-400">
            <Shield className="h-3.5 w-3.5 text-sky-400" />
            <span>Docker PTY Gateway Status</span>
          </div>
          <div>
            Mode:{' '}
            <span
              className={
                labStatus?.ptyAvailable ? 'text-emerald-300' : 'text-amber-300'
              }
            >
              {labStatus?.mode || 'checking...'}
            </span>
          </div>
          <p className="text-slate-300 leading-relaxed">
            {labStatus?.message || 'Checking infrastructure...'}
          </p>
          <p className="text-slate-400 leading-relaxed">
            {labStatus?.deploymentHint}
          </p>
        </div>
      </div>
    </div>
  );
}
