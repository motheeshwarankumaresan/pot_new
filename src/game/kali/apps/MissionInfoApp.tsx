import { useState } from 'react';
import {
  CheckCircle2,
  HelpCircle,
  KeyRound,
  Lock,
  MessageSquare,
  Send,
  ShieldCheck,
} from 'lucide-react';
import {
  gameApiFetch,
  GameSessionSnapshot,
  PublicTaskDefinition,
} from '../types';

interface MissionInfoAppProps {
  tasks: PublicTaskDefinition[];
  session: GameSessionSnapshot;
  onSessionUpdate: (
    next: GameSessionSnapshot,
    toast?: { speaker: 'Alex' | 'Maya'; text: string }
  ) => void;
  onFinalIdentityUnlock: () => void;
}

export function MissionInfoApp({
  tasks,
  session,
  onSessionUpdate,
  onFinalIdentityUnlock,
}: MissionInfoAppProps) {
  const [selectedTaskNum, setSelectedTaskNum] = useState<number>(
    session.unlockedUpTo
  );
  const [evidenceInput, setEvidenceInput] = useState('');
  const [keywordInput, setKeywordInput] = useState('');
  const [revealedHints, setRevealedHints] = useState<Record<number, number>>(
    {}
  );
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [issuedKeywordsByTask, setIssuedKeywordsByTask] = useState<
    Record<number, string>
  >({});
  const [submitting, setSubmitting] = useState(false);

  const activeTask =
    tasks.find((t) => t.number === selectedTaskNum) || tasks[0];
  if (!activeTask) return null;

  const isCompleted = session.completedTasks.includes(activeTask.number);
  const isUnlocked = activeTask.number <= session.unlockedUpTo;
  const canUnlockNext =
    activeTask.number === session.unlockedUpTo + 1 &&
    session.completedTasks.includes(activeTask.number - 1);

  const handleSubmitEvidence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evidenceInput.trim()) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await gameApiFetch(
        `/api/game/tasks/${activeTask.number}/verify`,
        {
          method: 'POST',
          body: JSON.stringify({ evidence: evidenceInput }),
        }
      );
      const data = await res.json();
      setFeedback({ ok: Boolean(data.ok), message: data.message });
      if (data.ok) {
        setEvidenceInput('');
        if (data.issuedKeyword) {
          setIssuedKeywordsByTask((prev) => ({
            ...prev,
            [activeTask.number]: data.issuedKeyword,
          }));
        }
        const completionLine = activeTask.completionDialogue[0];
        onSessionUpdate(
          data.snapshot,
          completionLine
            ? { speaker: completionLine.speaker, text: completionLine.line }
            : undefined
        );
        if (activeTask.number === 10 && data.snapshot?.finalFlagVerified) {
          onFinalIdentityUnlock();
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRedeemUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keywordInput.trim()) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await gameApiFetch(
        `/api/game/tasks/${activeTask.number}/unlock`,
        {
          method: 'POST',
          body: JSON.stringify({ keyword: keywordInput }),
        }
      );
      const data = await res.json();
      setFeedback({ ok: Boolean(data.ok), message: data.message });
      if (data.ok) {
        setKeywordInput('');
        onSessionUpdate(data.snapshot, {
          speaker: 'Alex',
          text: `Task ${String(activeTask.number).padStart(
            2,
            '0'
          )} unlocked — check the briefing and inspect your tools.`,
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const hintCount = revealedHints[activeTask.number] || 0;
  const issuedKeyForThisTask = issuedKeywordsByTask[activeTask.number];

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#0c121e] text-slate-200 md:flex-row">
      {/* Task stepper: compact horizontal pill strip on mobile, left sidebar on tablet/desktop */}
      <aside className="shrink-0 border-b border-slate-800 bg-[#090e18] p-2 md:w-[235px] md:overflow-y-auto md:border-r md:border-b-0 md:p-2.5">
        <div className="hidden px-2 pb-2 font-mono text-[11px] uppercase tracking-wider text-slate-400 md:block">
          10-Task Investigation
        </div>
        <div className="flex flex-row gap-1.5 overflow-x-auto pb-0.5 md:flex-col md:gap-0 md:space-y-1 md:overflow-x-visible md:pb-0">
          {tasks.map((task) => {
            const done = session.completedTasks.includes(task.number);
            const open = task.number <= session.unlockedUpTo;
            const current = task.number === activeTask.number;
            return (
              <button
                key={task.id}
                type="button"
                data-testid={`mission-nav-${task.number}`}
                onClick={() => {
                  setSelectedTaskNum(task.number);
                  setFeedback(null);
                }}
                className={`flex max-w-[165px] shrink-0 cursor-pointer items-center justify-between gap-2 rounded px-2.5 py-2 text-left font-mono text-xs transition-colors md:w-full md:max-w-none ${
                  current
                    ? 'bg-sky-500/20 text-sky-200'
                    : 'hover:bg-slate-800/70 text-slate-300'
                }`}
              >
                <span className="truncate">
                  {String(task.number).padStart(2, '0')}. {task.title}
                </span>
                {done ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                ) : !open ? (
                  <Lock className="h-3.5 w-3.5 shrink-0 text-slate-600" />
                ) : (
                  <span className="h-2 w-2 shrink-0 rounded-full bg-amber-400" />
                )}
              </button>
            );
          })}
        </div>
      </aside>

      {/* Task detail panel */}
      <div className="min-h-0 flex-1 overflow-y-auto p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono text-[11px] uppercase tracking-wider text-sky-400">
              Task {String(activeTask.number).padStart(2, '0')} · {activeTask.badge}
            </span>
            <h2 className="mt-0.5 text-lg font-semibold text-white">
              {activeTask.title}
            </h2>
          </div>

          <span
            className={`rounded px-2.5 py-1 font-mono text-[11px] font-medium ${
              isCompleted
                ? 'bg-emerald-500/20 text-emerald-300'
                : isUnlocked
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'bg-slate-800 text-slate-400'
            }`}
          >
            {isCompleted ? 'Completed' : isUnlocked ? 'Active' : 'Locked'}
          </span>
        </div>

        {/* Locked screen -> Single-Use Keyword Unlock Prompt */}
        {!isUnlocked ? (
          <div className="mt-5 rounded-lg border border-slate-800 bg-[#090d16] p-4">
            <div className="flex items-center gap-2 font-mono text-xs font-semibold text-amber-300">
              <KeyRound className="h-4 w-4" />
              <span>Task {String(activeTask.number).padStart(2, '0')} Requires Single-Use Keyword</span>
            </div>
            {canUnlockNext ? (
              <form onSubmit={handleRedeemUnlock} className="mt-3 space-y-3">
                <p className="text-xs text-slate-300">
                  Enter the single-use unlock keyword issued after completing Task{' '}
                  {String(activeTask.number - 1).padStart(2, '0')}:
                </p>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={keywordInput}
                    onChange={(e) => setKeywordInput(e.target.value)}
                    placeholder={`KEY-${String(activeTask.number).padStart(2, '0')}-XXXXXX`}
                    data-testid="unlock-keyword-input"
                    className="min-w-[210px] flex-1 rounded border border-slate-700 bg-[#0f1624] px-3 py-2 font-mono text-xs text-white focus:border-sky-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    data-testid="unlock-task-btn"
                    className="cursor-pointer rounded bg-amber-500 px-4 py-2 font-mono text-xs font-semibold text-slate-950 hover:bg-amber-400"
                  >
                    Unlock Task
                  </button>
                </div>
              </form>
            ) : (
              <p className="mt-2 text-xs text-slate-400">
                Complete earlier tasks sequentially to earn the single-use unlock
                keyword for this task.
              </p>
            )}

            {feedback && (
              <div
                className={`mt-3 rounded border p-2.5 font-mono text-xs ${
                  feedback.ok
                    ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300'
                    : 'border-rose-500/40 bg-rose-950/30 text-rose-300'
                }`}
              >
                {feedback.message}
              </div>
            )}
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {/* Alex & Maya Dialogue */}
            <div className="space-y-2 rounded-lg border border-slate-800 bg-[#090d16] p-3">
              <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-slate-400">
                <MessageSquare className="h-3.5 w-3.5 text-sky-400" />
                <span>Analyst Briefing (Alex & Maya)</span>
              </div>
              {activeTask.introDialogue.map((d, i) => (
                <p key={i} className="text-xs leading-relaxed text-slate-200">
                  <span
                    className={
                      d.speaker === 'Alex'
                        ? 'font-semibold text-sky-300'
                        : 'font-semibold text-amber-300'
                    }
                  >
                    {d.speaker}:
                  </span>{' '}
                  {d.line}
                </p>
              ))}
            </div>

            {/* Objective & Tools */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded border border-slate-800 bg-[#090d16] p-3">
                <div className="font-mono text-[11px] uppercase text-slate-400">
                  Learning Objective
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-200">
                  {activeTask.learningObjective}
                </p>
              </div>
              <div className="rounded border border-slate-800 bg-[#090d16] p-3">
                <div className="font-mono text-[11px] uppercase text-slate-400">
                  Recommended Tools
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {activeTask.tools.map((tool) => (
                    <span
                      key={tool}
                      className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-sky-300"
                    >
                      {tool}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Practical Objective */}
            <div className="rounded border border-sky-500/30 bg-sky-950/20 p-3">
              <div className="font-mono text-[11px] uppercase text-sky-300">
                Practical Objective
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-100">
                {activeTask.practicalObjective}
              </p>
            </div>

            {/* Evidence Verification Form */}
            <form
              onSubmit={handleSubmitEvidence}
              className="rounded-lg border border-slate-800 bg-[#090d16] p-3.5"
            >
              <label className="block font-mono text-xs text-slate-200">
                {activeTask.evidencePrompt}
              </label>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <input
                  type="text"
                  value={evidenceInput}
                  onChange={(e) => setEvidenceInput(e.target.value)}
                  placeholder={activeTask.evidencePlaceholder}
                  data-testid="evidence-submit-input"
                  className="min-w-[220px] flex-1 rounded border border-slate-700 bg-[#0f1624] px-3 py-2 font-mono text-xs text-white focus:border-sky-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  data-testid="evidence-submit-btn"
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded bg-sky-600 px-4 py-2 font-mono text-xs font-medium text-white hover:bg-sky-500 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{isCompleted ? 'Re-verify' : 'Verify Evidence'}</span>
                </button>
              </div>

              {feedback && (
                <div
                  data-testid="mission-feedback"
                  className={`mt-3 rounded border p-2.5 font-mono text-xs ${
                    feedback.ok
                      ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300'
                      : 'border-rose-500/40 bg-rose-950/30 text-rose-300'
                  }`}
                >
                  {feedback.message}
                </div>
              )}

              {issuedKeyForThisTask && (
                <div
                  data-testid="issued-unlock-keyword"
                  className="mt-3 rounded border border-amber-500/50 bg-amber-950/35 p-3 font-mono text-xs"
                >
                  <div className="flex items-center gap-1.5 font-semibold text-amber-300">
                    <ShieldCheck className="h-4 w-4" />
                    <span>
                      Single-Use Unlock Keyword Issued for Task{' '}
                      {String(activeTask.number + 1).padStart(2, '0')}:
                    </span>
                  </div>
                  <div className="mt-1.5 select-all rounded bg-[#090d16] px-3 py-1.5 text-sm font-bold tracking-wider text-white">
                    {issuedKeyForThisTask}
                  </div>
                  <button
                    type="button"
                    data-testid="goto-next-task-btn"
                    onClick={() => {
                      setSelectedTaskNum(activeTask.number + 1);
                      setKeywordInput(issuedKeyForThisTask);
                      setFeedback(null);
                    }}
                    className="mt-2 cursor-pointer text-[11px] text-sky-300 underline hover:text-sky-200"
                  >
                    Proceed to Task {String(activeTask.number + 1).padStart(2, '0')} Unlock →
                  </button>
                </div>
              )}
            </form>

            {/* Optional Hints */}
            <div className="rounded border border-slate-800 bg-[#090d16] p-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-400">
                  <HelpCircle className="h-3.5 w-3.5" />
                  <span>Conceptual Hints ({hintCount}/{activeTask.hints.length})</span>
                </span>
                {hintCount < activeTask.hints.length && (
                  <button
                    type="button"
                    onClick={() =>
                      setRevealedHints((prev) => ({
                        ...prev,
                        [activeTask.number]: hintCount + 1,
                      }))
                    }
                    className="cursor-pointer font-mono text-[11px] text-sky-400 hover:underline"
                  >
                    Reveal Hint
                  </button>
                )}
              </div>
              {hintCount > 0 && (
                <ul className="mt-2 space-y-1 font-mono text-xs text-slate-300">
                  {activeTask.hints.slice(0, hintCount).map((h, idx) => (
                    <li key={idx}>• {h}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
