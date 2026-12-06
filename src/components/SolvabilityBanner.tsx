import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  RotateCcw,
  ShieldCheck,
  Undo2,
  X,
} from 'lucide-react';
import { SolvabilityReport } from '../solvers/types';

interface SolvabilityBannerProps {
  report: SolvabilityReport | null;
  noticeMessage?: string | null;
  canUndo: boolean;
  onUndo: () => void;
  onRestart: () => void;
  onDismiss: () => void;
}

export const SolvabilityBanner: React.FC<SolvabilityBannerProps> = ({
  report,
  noticeMessage,
  canUndo,
  onUndo,
  onRestart,
  onDismiss,
}) => {
  if (!report && !noticeMessage) return null;

  if (noticeMessage && !report) {
    return (
      <div className="rounded-2xl bg-amber-500/15 dark:bg-amber-950/50 border border-amber-500/40 px-4 py-3 flex items-center justify-between gap-3 shadow-sm backdrop-blur-md">
        <div className="flex items-center gap-2.5 text-amber-900 dark:text-amber-200">
          <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          <span className="text-xs font-medium">{noticeMessage}</span>
        </div>
      </div>
    );
  }

  if (!report) return null;

  const isDeadEnd =
    report.status === 'unsolvable' || report.status === 'no_progress';
  const isSolvedSure = report.status === 'solvable';

  const containerClasses = isDeadEnd
    ? 'bg-rose-500/15 dark:bg-rose-950/60 border-rose-500/40 text-rose-900 dark:text-rose-200'
    : isSolvedSure
    ? 'bg-emerald-500/15 dark:bg-emerald-950/55 border-emerald-500/40 text-emerald-900 dark:text-emerald-200'
    : 'bg-sky-500/15 dark:bg-sky-950/55 border-sky-500/40 text-sky-900 dark:text-sky-200';

  const iconBgClasses = isDeadEnd
    ? 'bg-rose-500/20 text-rose-600 dark:text-rose-400'
    : isSolvedSure
    ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
    : 'bg-sky-500/20 text-sky-600 dark:text-sky-400';

  return (
    <div
      className={`rounded-2xl border p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3 shadow-md backdrop-blur-md ${containerClasses}`}
    >
      <div className="flex items-start sm:items-center gap-3 flex-1 min-w-[240px]">
        <div
          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${iconBgClasses}`}
        >
          {isDeadEnd ? (
            <AlertTriangle className="w-5 h-5" />
          ) : isSolvedSure ? (
            <CheckCircle2 className="w-5 h-5" />
          ) : (
            <ShieldCheck className="w-5 h-5" />
          )}
        </div>
        <div>
          <h3 className="text-xs sm:text-sm font-bold leading-snug">
            {report.summaryDe}
          </h3>
          <p className="text-xs opacity-90 mt-0.5 leading-snug">
            {report.detailDe}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {isDeadEnd && canUndo && (
          <button
            type="button"
            onClick={onUndo}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-white/10 hover:bg-slate-100 dark:hover:bg-white/20 text-slate-900 dark:text-white border border-slate-300 dark:border-white/15 shadow-sm transition"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>Zug rückgängig</span>
          </button>
        )}
        {isDeadEnd && (
          <button
            type="button"
            onClick={onRestart}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white shadow-sm transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Neu starten</span>
          </button>
        )}
        <button
          type="button"
          onClick={onDismiss}
          title="Meldung schließen"
          className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
