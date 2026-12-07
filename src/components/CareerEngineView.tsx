import { CheckCircle2, Compass, ExternalLink, Info, Loader2, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { AnalysisMeta, CareerRoleRecommendation } from '../../shared/types';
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

export function CareerEngineView() {
  const { profile, refreshProfile } = useAuth();
  const [selectedTarget, setSelectedTarget] = useState(profile?.targetRole || 'Full Stack Developer');
  const [recommendations, setRecommendations] = useState<CareerRoleRecommendation[]>([]);
  const [analysisMeta, setAnalysisMeta] = useState<AnalysisMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{
      targetRole: string;
      recommendations: CareerRoleRecommendation[];
      analysisMeta?: AnalysisMeta | null;
    }>('/api/careers')
      .then((res) => {
        if (res.targetRole) setSelectedTarget(res.targetRole);
        setRecommendations(res.recommendations || []);
        setAnalysisMeta(res.analysisMeta || null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load careers.'))
      .finally(() => setLoading(false));
  }, []);

  async function handleGenerate() {
    setGenerating(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{
        targetRole: string;
        recommendations: CareerRoleRecommendation[];
        analysisMeta?: AnalysisMeta | null;
      }>('/api/careers/generate', {
        method: 'POST',
        body: JSON.stringify({ targetRole: selectedTarget }),
      });
      setRecommendations(res.recommendations);
      setAnalysisMeta(res.analysisMeta || null);
      if (res.analysisMeta?.engine === 'rule-based-fallback') {
        setNotice(
          'Generated career recommendations using transparent rule-based role matching (Gemini AI unavailable).'
        );
      } else {
        setNotice('Updated career recommendations based on your profile and resume.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate recommendations.');
    } finally {
      setGenerating(false);
    }
  }

  async function handleSelectPrimary(roleName: string) {
    setError(null);
    setNotice(null);
    try {
      await apiRequest('/api/careers/select-role', {
        method: 'POST',
        body: JSON.stringify({ targetRole: roleName }),
      });
      setSelectedTarget(roleName);
      await refreshProfile();
      setNotice(`Primary target role set to ${roleName}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to select role.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            AI Career Recommendation Engine
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Compare suitable technology tracks based on your education, projects, skills, and
            career goals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedTarget}
            onChange={(e) => setSelectedTarget(e.target.value)}
            aria-label="Select target career role"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            {TARGET_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleGenerate}
            disabled={generating}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {generating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            <span>{generating ? 'Evaluating...' : 'Generate Recommendations'}</span>
          </button>
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white p-3.5 text-xs text-slate-600">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-700" />
        <span>
          Fit scores reflect alignment between your recorded skills/projects and typical role
          expectations. They are advisory guidance, not a guarantee of hiring outcomes.
        </span>
      </div>

      <AnalysisModeNotice meta={analysisMeta} />

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
          {error}
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
          <span>{notice}</span>
        </div>
      )}

      {loading ? (
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
      ) : recommendations.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Compass className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            Ready to explore matching career tracks
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
            Click &ldquo;Generate Recommendations&rdquo; to evaluate your profile and resume across
            software, data, AI, cloud, and security roles.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {recommendations.map((rec) => {
            const isPrimary = profile?.targetRole === rec.roleName;
            return (
              <article
                key={rec.roleName}
                className="rounded-xl border border-slate-200 bg-white p-6 space-y-5"
              >
                <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex items-center gap-3">
                      <h2 className="text-xl font-bold text-slate-950">{rec.roleName}</h2>
                      <span className="font-mono text-sm font-semibold text-indigo-700 tabular-nums">
                        {rec.fitScore}% fit
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-600">{rec.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectPrimary(rec.roleName)}
                    disabled={isPrimary}
                    className={`rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      isPrimary
                        ? 'border border-emerald-300 bg-emerald-50 text-emerald-800 cursor-default'
                        : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    {isPrimary ? 'Active Target Role' : 'Set as Target Role'}
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <div className="space-y-4 text-xs leading-relaxed">
                    <div>
                      <h3 className="font-semibold text-slate-900">Why It Fits Your Background</h3>
                      <p className="mt-1 text-slate-700">{rec.whySuitable}</p>
                    </div>
                    <div>
                      <h3 className="font-semibold text-slate-900">Entry-Level Expectations</h3>
                      <p className="mt-1 text-slate-700">{rec.entryLevelExpectations}</p>
                    </div>
                    <div>
                      <h3 className="font-semibold text-slate-900">Matching Skills</h3>
                      <p className="mt-1 text-emerald-800">
                        {rec.matchingSkills.join(' · ') || 'Foundational overlap'}
                      </p>
                    </div>
                    <div>
                      <h3 className="font-semibold text-slate-900">Missing Skills to Build</h3>
                      <p className="mt-1 text-amber-800">
                        {rec.missingSkills.join(' · ') || 'Core requirements met'}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-4 text-xs leading-relaxed">
                    <div>
                      <h3 className="font-semibold text-slate-900">Required Technologies</h3>
                      <p className="mt-1 text-slate-700">{rec.requiredTechnologies.join(' · ')}</p>
                    </div>
                    <div>
                      <h3 className="font-semibold text-slate-900">Suggested Portfolio Projects</h3>
                      <ul className="mt-1 space-y-1 text-slate-700">
                        {rec.suggestedProjects.map((p, i) => (
                          <li key={i}>• {p}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h3 className="font-semibold text-slate-900">Next Steps</h3>
                      <ul className="mt-1 space-y-1 text-slate-700">
                        {rec.nextSteps.map((n, i) => (
                          <li key={i}>• {n}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h3 className="font-semibold text-slate-900">Learning Resources</h3>
                      <div className="mt-1.5 flex flex-wrap gap-3">
                        {rec.learningResources.map((resItem, idx) => (
                          <a
                            key={idx}
                            href={resItem.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-indigo-700 hover:underline"
                          >
                            <span>
                              {resItem.title} ({resItem.provider})
                            </span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
