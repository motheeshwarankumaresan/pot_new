import { useEffect, useState } from 'react';
import { Check, NotebookPen, Save } from 'lucide-react';
import { gameApiFetch, InvestigationNotes } from '../types';

interface NotesAppProps {
  notes: InvestigationNotes;
  onNotesSaved: (updated: InvestigationNotes) => void;
}

const FIELDS: Array<{ key: keyof InvestigationNotes; label: string; placeholder: string }> = [
  { key: 'targetIp', label: 'Target IP / Host', placeholder: 'e.g. target.lab · 172.28.0.20' },
  { key: 'openPorts', label: 'Open Ports', placeholder: 'e.g. 8080/tcp' },
  { key: 'runningServices', label: 'Running Services', placeholder: 'e.g. mothee-staging-archive' },
  { key: 'serviceVersions', label: 'Service Versions', placeholder: 'e.g. MotheeNode/1.4-staging' },
  { key: 'discoveredDirectories', label: 'Discovered Directories', placeholder: '/robots.txt, /backup/manifest.json, ...' },
  { key: 'vulnerabilities', label: 'Vulnerability Findings', placeholder: 'Trusts client X-Staging-Role header...' },
  { key: 'evidenceLocations', label: 'Evidence Locations', placeholder: 'Case_001/.hidden_route.log, ...' },
  { key: 'discoveredKeywords', label: 'Discovered Keywords / Tokens', placeholder: 'Save single-use unlock keys here...' },
  { key: 'observations', label: 'General Observations', placeholder: 'Timeline & analyst notes...' },
];

export function NotesApp({ notes, onNotesSaved }: NotesAppProps) {
  const [draft, setDraft] = useState<InvestigationNotes>(notes);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(notes);
  }, [notes]);

  const handleSave = async () => {
    setSaving(true);
    setSavedBanner(null);
    try {
      const res = await gameApiFetch('/api/game/notes', {
        method: 'PUT',
        body: JSON.stringify(draft),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save notes');
      onNotesSaved(data.notes);
      setSavedBanner('Notes saved to backend session');
    } catch (err) {
      setSavedBanner(err instanceof Error ? err.message : 'Save error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex h-full flex-col bg-[#0c121e] text-slate-200">
      <div className="flex items-center justify-between border-b border-slate-800 bg-[#11192a] px-3 py-2 text-xs">
        <div className="flex items-center gap-2 font-mono text-sky-300">
          <NotebookPen className="h-3.5 w-3.5" />
          <span>Investigation Notebook (Persisted)</span>
        </div>
        <button
          type="button"
          disabled={saving}
          data-testid="save-notes-btn"
          onClick={handleSave}
          className="inline-flex cursor-pointer items-center gap-1 rounded bg-sky-600 px-3 py-1 font-mono text-[11px] font-medium text-white hover:bg-sky-500 disabled:opacity-50"
        >
          <Save className="h-3 w-3" />
          <span>{saving ? 'Saving...' : 'Save Notes'}</span>
        </button>
      </div>

      {savedBanner && (
        <div className="flex items-center gap-1.5 border-b border-slate-800 bg-emerald-950/40 px-3 py-1.5 font-mono text-[11px] text-emerald-300">
          <Check className="h-3 w-3" />
          <span>{savedBanner}</span>
        </div>
      )}

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
        {FIELDS.map((field) => (
          <label key={field.key} className="block">
            <span className="block font-mono text-[11px] uppercase tracking-wider text-slate-400">
              {field.label}
            </span>
            <textarea
              rows={field.key === 'observations' ? 3 : 2}
              value={draft[field.key]}
              placeholder={field.placeholder}
              data-testid={`note-field-${field.key}`}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, [field.key]: e.target.value }))
              }
              className="mt-1 w-full rounded border border-slate-800 bg-[#090d16] p-2 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
            />
          </label>
        ))}
      </div>
    </div>
  );
}
