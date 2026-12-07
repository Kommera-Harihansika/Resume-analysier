import { CheckCircle2, GraduationCap, Loader2, RefreshCw, Send } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { InterviewSession } from '../../shared/types';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { AnalysisModeNotice } from './AnalysisModeNotice';

const TARGET_ROLES = [
  'AI Engineer',
  'Machine Learning Engineer',
  'Data Scientist',
  'Data Analyst',
  'Python Developer',
  'Java Developer',
  'Backend Developer',
  'Full Stack Developer',
  'Cloud Engineer',
  'Cybersecurity Analyst',
];

const FOCUS_AREAS = [
  'Mixed (Technical, Project, Coding, Scenario, HR)',
  'Technical & Coding Heavy',
  'Project Deep-Dive & System Design',
  'Behavioral & HR Preparation',
];

export function InterviewPrepView() {
  const { profile } = useAuth();
  const [targetRole, setTargetRole] = useState(profile?.targetRole || 'Full Stack Developer');
  const [focusArea, setFocusArea] = useState(FOCUS_AREAS[0]);
  const [sessions, setSessions] = useState<InterviewSession[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draftAnswers, setDraftAnswers] = useState<Record<string, string>>({});
  const [evaluatingQId, setEvaluatingQId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ sessions: InterviewSession[] }>('/api/interviews')
      .then((res) => {
        setSessions(res.sessions);
        if (res.sessions[0]) setActiveId(res.sessions[0].id);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load sessions.'))
      .finally(() => setLoading(false));
  }, []);

  const activeSession = sessions.find((s) => s.id === activeId) || null;

  async function handleGenerateSession() {
    setGenerating(true);
    setError(null);
    try {
      const res = await apiRequest<{ session: InterviewSession }>('/api/interviews/generate', {
        method: 'POST',
        body: JSON.stringify({ targetRole, focusArea }),
      });
      setSessions((prev) => [res.session, ...prev]);
      setActiveId(res.session.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate interview session.');
    } finally {
      setGenerating(false);
    }
  }

  async function handleSubmitAnswer(questionId: string) {
    if (!activeSession) return;
    const answer = (draftAnswers[questionId] || '').trim();
    if (answer.length < 15) {
      setError('Please enter at least 15 characters for an accurate evaluation.');
      return;
    }

    setEvaluatingQId(questionId);
    setError(null);
    try {
      const res = await apiRequest<{ session: InterviewSession }>(
        `/api/interviews/${activeSession.id}/evaluate`,
        {
          method: 'POST',
          body: JSON.stringify({ questionId, answer }),
        }
      );
      setSessions((prev) => prev.map((s) => (s.id === activeSession.id ? res.session : s)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to evaluate answer.');
    } finally {
      setEvaluatingQId(null);
    }
  }

  const answeredCount = activeSession
    ? activeSession.questions.filter((q) => Boolean(q.evaluation)).length
    : 0;

  const avgScore =
    answeredCount > 0 && activeSession
      ? Math.round(
          activeSession.questions.reduce((acc, q) => acc + (q.evaluation?.score || 0), 0) /
            answeredCount
        )
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            AI Interview Preparation
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Practice tailored Technical, Project, Coding, Scenario, and HR questions with detailed
            critiques.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            aria-label="Interview target role"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {TARGET_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <select
            value={focusArea}
            onChange={(e) => setFocusArea(e.target.value)}
            aria-label="Interview focus area"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {FOCUS_AREAS.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleGenerateSession}
            disabled={generating}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {generating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            <span>{generating ? 'Generating...' : 'New Mock Session'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
      ) : sessions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <GraduationCap className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            Start your first interview practice session
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
            Questions are tailored to your target role, experience level, and uploaded resume
            projects.
          </p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {sessions.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveId(s.id)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  s.id === activeId
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-950'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                {s.targetRole} · {new Date(s.createdAt).toLocaleDateString()}
              </button>
            ))}
          </div>

          {activeSession && (
            <div className="space-y-5">
              <AnalysisModeNotice meta={activeSession.analysisMeta} />

              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5">
                <div>
                  <h2 className="text-base font-bold text-slate-950">
                    {activeSession.targetRole} · {activeSession.focusArea}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Progress: {answeredCount} of {activeSession.questions.length} questions answered
                  </p>
                </div>
                <div className="text-right">
                  <div className="font-mono text-2xl font-bold text-indigo-700 tabular-nums">
                    {answeredCount > 0 ? `${avgScore}/100` : '—'}
                  </div>
                  <div className="text-xs text-slate-500">Session Average</div>
                </div>
              </div>

              {activeSession.questions.map((q, idx) => (
                <article
                  key={q.id}
                  className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-indigo-700">
                      Question {idx + 1} · {q.category} · {q.difficulty} · {q.focusTopic}
                    </span>
                    {q.evaluation && (
                      <span className="inline-flex items-center gap-1 font-mono font-semibold text-emerald-700 tabular-nums">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{q.evaluation.score}/100</span>
                      </span>
                    )}
                  </div>

                  <p className="text-base font-semibold leading-snug text-slate-950">{q.question}</p>

                  <div className="space-y-3">
                    <textarea
                      rows={4}
                      value={draftAnswers[q.id] ?? q.userAnswer ?? ''}
                      onChange={(e) =>
                        setDraftAnswers({ ...draftAnswers, [q.id]: e.target.value })
                      }
                      placeholder="Write your response clearly (include concrete examples, trade-offs, or metrics)..."
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleSubmitAnswer(q.id)}
                      disabled={evaluatingQId === q.id}
                      className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-60 cursor-pointer"
                    >
                      {evaluatingQId === q.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {evaluatingQId === q.id
                          ? 'Evaluating Answer...'
                          : q.evaluation
                            ? 'Re-Evaluate Answer'
                            : 'Submit for Feedback'}
                      </span>
                    </button>
                  </div>

                  {q.evaluation && (
                    <div className="space-y-4 border-t border-slate-100 pt-4 text-xs">
                      <p className="text-sm leading-relaxed text-slate-800">
                        {q.evaluation.feedback}
                      </p>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <div>
                          <h4 className="font-semibold text-emerald-800">Strengths</h4>
                          <ul className="mt-1.5 space-y-1 text-slate-700">
                            {q.evaluation.strengths.map((s, i) => (
                              <li key={i}>• {s}</li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <h4 className="font-semibold text-amber-800">Weaknesses</h4>
                          <ul className="mt-1.5 space-y-1 text-slate-700">
                            {q.evaluation.weaknesses.map((w, i) => (
                              <li key={i}>• {w}</li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <h4 className="font-semibold text-indigo-800">Suggested Improvements</h4>
                          <ul className="mt-1.5 space-y-1 text-slate-700">
                            {q.evaluation.improvements.map((imp, i) => (
                              <li key={i}>• {imp}</li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="rounded-lg bg-slate-50 p-4">
                        <h4 className="font-semibold text-slate-900">Strong Example Answer</h4>
                        <p className="mt-1.5 leading-relaxed text-slate-700">
                          {q.evaluation.exampleAnswer}
                        </p>
                      </div>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
