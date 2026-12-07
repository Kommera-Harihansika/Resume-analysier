import { CheckCircle2, Loader2, Target, Trash2, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { JobMatchResult, ResumeRecord } from '../../shared/types';
import { apiRequest } from '../lib/api';
import { AnalysisModeNotice } from './AnalysisModeNotice';

export function JobMatcherView() {
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [company, setCompany] = useState('');
  const [jdText, setJdText] = useState('');
  const [matches, setMatches] = useState<JobMatchResult[]>([]);
  const [activeMatch, setActiveMatch] = useState<JobMatchResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      apiRequest<{ resumes: ResumeRecord[] }>('/api/resumes'),
      apiRequest<{ matches: JobMatchResult[] }>('/api/jd-matches'),
    ])
      .then(([resData, matchData]) => {
        setResumes(resData.resumes);
        if (resData.resumes[0]) setSelectedResumeId(resData.resumes[0].id);
        setMatches(matchData.matches);
        if (matchData.matches[0]) setActiveMatch(matchData.matches[0]);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load data.'))
      .finally(() => setLoading(false));
  }, []);

  async function handleMatch(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setAnalyzing(true);
    try {
      const res = await apiRequest<{ match: JobMatchResult }>('/api/jd-match', {
        method: 'POST',
        body: JSON.stringify({
          resumeId: selectedResumeId,
          jobTitle,
          company,
          jdText,
        }),
      });
      setMatches((prev) => [res.match, ...prev]);
      setActiveMatch(res.match);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Job description matching failed.');
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleDelete(id: string) {
    await apiRequest(`/api/jd-matches/${id}`, { method: 'DELETE' });
    const remaining = matches.filter((m) => m.id !== id);
    setMatches(remaining);
    if (activeMatch?.id === id) setActiveMatch(remaining[0] || null);
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-950">
          Job Description Matcher
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Compare your uploaded resume against a specific job posting using weighted skill, keyword,
          and experience scoring.
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleMatch}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5"
        >
          <h2 className="text-base font-semibold text-slate-950">Target Job Details</h2>

          <div>
            <label className="block text-xs font-medium text-slate-700">Resume to Compare</label>
            <select
              value={selectedResumeId}
              onChange={(e) => setSelectedResumeId(e.target.value)}
              disabled={resumes.length === 0}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {resumes.length === 0 ? (
                <option value="">No resume uploaded yet</option>
              ) : (
                resumes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.fileName} ({r.evaluation.overallScore}/100)
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Job Title</label>
              <input
                type="text"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="e.g. Backend Engineer"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Company</label>
              <input
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="e.g. Acme Corp"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Paste Job Description
            </label>
            <textarea
              required
              rows={9}
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
              placeholder="Paste the full responsibilities, required skills, and qualifications..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-600 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={analyzing || resumes.length === 0}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {analyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Target className="h-4 w-4" />}
            <span>{analyzing ? 'Comparing Resume & JD...' : 'Run Weighted Match'}</span>
          </button>
        </form>

        <div className="space-y-6 lg:col-span-7">
          {loading ? (
            <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ) : activeMatch ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-6">
              <AnalysisModeNotice meta={activeMatch.analysisMeta} />

              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-950">{activeMatch.jobTitle}</h2>
                  <p className="text-xs text-slate-500">{activeMatch.company}</p>
                </div>
                <div className="text-right">
                  <div className="font-mono text-3xl font-bold text-indigo-700 tabular-nums">
                    {activeMatch.matchPercentage}%
                  </div>
                  <div className="text-xs text-slate-500">Weighted Match Score</div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 border-b border-slate-100 pb-4 text-xs">
                <div>
                  <div className="text-slate-500">Skill Overlap (50%)</div>
                  <div className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums">
                    {activeMatch.weightedBreakdown.skillOverlapScore}%
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Keywords (25%)</div>
                  <div className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums">
                    {activeMatch.weightedBreakdown.keywordAlignmentScore}%
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Experience Fit (25%)</div>
                  <div className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums">
                    {activeMatch.weightedBreakdown.experienceFitScore}%
                  </div>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-slate-700">
                {activeMatch.weightedBreakdown.overallExplanation}
              </p>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                    <span>Matching Skills ({activeMatch.matchingSkills.length})</span>
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-700">
                    {activeMatch.matchingSkills.join(' · ') || 'None detected'}
                  </p>
                </div>

                <div>
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold text-red-800">
                    <XCircle className="h-4 w-4 text-red-600" />
                    <span>Missing Skills ({activeMatch.missingSkills.length})</span>
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-700">
                    {activeMatch.missingSkills.join(' · ') || 'No major skill gaps detected'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 border-t border-slate-100 pt-4 sm:grid-cols-2">
                <div>
                  <h3 className="text-xs font-semibold text-slate-900">Relevant Experience</h3>
                  <ul className="mt-2 space-y-1 text-xs text-slate-600">
                    {activeMatch.relevantExperience.map((item, idx) => (
                      <li key={idx}>• {item}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-slate-900">Missing Keywords</h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    {activeMatch.missingKeywords.join(' · ') || 'All key terms covered'}
                  </p>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <h3 className="text-xs font-semibold text-slate-900">
                  Tailoring Recommendations
                </h3>
                <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-700">
                  {activeMatch.recommendations.map((rec, idx) => (
                    <li key={idx}>• {rec}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              Paste a job description on the left to see an objective match breakdown.
            </div>
          )}

          {matches.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="text-xs font-semibold text-slate-900">Previous Comparisons</h3>
              <div className="mt-3 divide-y divide-slate-100">
                {matches.map((m) => (
                  <div key={m.id} className="flex items-center justify-between py-2.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setActiveMatch(m)}
                      className="text-left font-medium text-slate-800 hover:text-indigo-700 cursor-pointer"
                    >
                      {m.jobTitle} · {m.company} ({m.matchPercentage}%)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(m.id)}
                      aria-label="Delete comparison"
                      className="text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
