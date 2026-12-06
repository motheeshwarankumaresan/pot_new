import { CheckCircle2, FolderSearch } from 'lucide-react';
import { EvidenceRecord } from '../types';

interface EvidenceBoardAppProps {
  evidence: EvidenceRecord[];
}

export function EvidenceBoardApp({ evidence }: EvidenceBoardAppProps) {
  return (
    <div className="flex h-full flex-col bg-[#0c121e] text-slate-200">
      <div className="flex items-center justify-between border-b border-slate-800 bg-[#11192a] px-3 py-2 text-xs">
        <div className="flex items-center gap-2 font-mono text-sky-300">
          <FolderSearch className="h-3.5 w-3.5" />
          <span>Evidence Board ({evidence.length} / 10 clues verified)</span>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {evidence.length === 0 ? (
          <div className="rounded border border-slate-800 bg-[#090d16] p-6 text-center font-mono text-xs text-slate-400">
            No evidence logged yet. Complete Task 01 in Mission Info to record
            your first verified clue.
          </div>
        ) : (
          <div className="space-y-2.5">
            {evidence.map((item) => (
              <div
                key={item.id}
                className="rounded-md border border-emerald-500/25 bg-[#090d16] p-3"
              >
                <div className="flex items-center justify-between gap-2 font-mono text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {item.title}
                  </span>
                  <span className="text-[10px] text-slate-500">
                    {new Date(item.recordedAt).toLocaleTimeString()}
                  </span>
                </div>
                <p className="mt-1.5 font-mono text-xs text-slate-200">
                  {item.clue}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
