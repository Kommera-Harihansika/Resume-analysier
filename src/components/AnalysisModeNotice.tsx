import { AlertCircle, CheckCircle2 } from 'lucide-react';
import type { AnalysisMeta } from '../../shared/types';

export function AnalysisModeNotice({ meta }: { meta?: AnalysisMeta | null }) {
  if (!meta) return null;

  if (meta.engine === 'rule-based-fallback') {
    return (
      <div
        role="status"
        className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950"
      >
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <div className="space-y-1">
          <div className="font-semibold">
            {meta.engineLabel} — Not Gemini AI Output
          </div>
          <p className="leading-relaxed text-amber-900">
            {meta.aiErrorReason ||
              'AI-powered analysis is temporarily unavailable. Results below were computed locally using deterministic PDF/DOCX parsing, our technical skills dictionary, and rule-based scoring.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
      <span>Analysis Engine: {meta.engineLabel}</span>
    </div>
  );
}
