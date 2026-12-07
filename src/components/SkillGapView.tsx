import { BarChart3, Loader2, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { SkillGapAnalysis, SkillGapItem } from '../../shared/types';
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

export function SkillGapView() {
  const { profile } = useAuth();
  const [targetRole, setTargetRole] = useState(profile?.targetRole || 'Full Stack Developer');
  const [assessment, setAssessment] = useState<SkillGapAnalysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ assessment: SkillGapAnalysis | null }>('/api/skill-gap')
      .then((res) => {
        if (res.assessment) {
          setAssessment(res.assessment);
          setTargetRole(res.assessment.targetRole);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load skill gap data.'))
      .finally(() => setLoading(false));
  }, []);

  async function runAnalysis() {
    setAnalyzing(true);
    setError(null);
    try {
      const res = await apiRequest<{ assessment: SkillGapAnalysis }>('/api/skill-gap/analyze', {
        method: 'POST',
        body: JSON.stringify({ targetRole }),
      });
      setAssessment(res.assessment);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Skill gap analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  }

  const chartData = assessment
    ? [
        ...assessment.strongSkills,
        ...assessment.improvingSkills,
        ...assessment.missingSkills,
      ]
        .slice(0, 12)
        .map((s) => ({
          skill: s.skill,
          Current: s.currentLevel,
          Required: s.targetLevel,
        }))
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">Skill Gap Analysis</h1>
          <p className="mt-1 text-sm text-slate-600">
            Compare your current technical skills against requirements for your selected target
            role.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            aria-label="Target role for skill gap"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {TARGET_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={runAnalysis}
            disabled={analyzing}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {analyzing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            <span>{analyzing ? 'Analyzing Gaps...' : 'Analyze Skill Gaps'}</span>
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
      ) : !assessment ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <BarChart3 className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            No skill gap assessment yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
            Select a target role and click &ldquo;Analyze Skill Gaps&rdquo; to categorize your
            Strong, Improving, and Missing skills with priority rankings.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          <AnalysisModeNotice meta={assessment.analysisMeta} />

          {/* Summary & Readiness */}
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <div className="text-xs font-medium text-slate-500">
                  Target Role: {assessment.targetRole}
                </div>
                <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-700">
                  {assessment.summary}
                </p>
              </div>
              <div className="shrink-0 text-left sm:text-right">
                <div className="font-mono text-4xl font-bold text-indigo-700 tabular-nums">
                  {assessment.readinessScore}%
                </div>
                <div className="text-xs text-slate-500">Estimated Skill Readiness</div>
              </div>
            </div>
          </div>

          {/* Visual Comparison Chart */}
          {chartData.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-semibold text-slate-950">
                Current Level vs. Target Role Expectations
              </h2>
              <div className="mt-4 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="skill" tick={{ fontSize: 11, fill: '#475569' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#475569' }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="Current" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Required" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Three Skill Categories */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <SkillBucket
              title="1. Strong Skills"
              subtitle="Evidenced skills meeting target requirements"
              items={assessment.strongSkills}
              barColor="bg-emerald-600"
            />
            <SkillBucket
              title="2. Needs Improvement"
              subtitle="Foundational skills needing deeper practice"
              items={assessment.improvingSkills}
              barColor="bg-amber-500"
            />
            <SkillBucket
              title="3. Missing Skills (Prioritized)"
              subtitle="High-impact gaps to address next"
              items={assessment.missingSkills}
              barColor="bg-violet-700"
            />
          </div>
        </div>
      )}
    </div>
  );
}

function SkillBucket({
  title,
  subtitle,
  items,
  barColor,
}: {
  title: string;
  subtitle: string;
  items: SkillGapItem[];
  barColor: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
      <div>
        <h3 className="text-sm font-bold text-slate-950">{title}</h3>
        <p className="text-xs text-slate-500">{subtitle}</p>
      </div>
      {items.length === 0 ? (
        <p className="text-xs text-slate-500">No items in this category.</p>
      ) : (
        <div className="space-y-4 divide-y divide-slate-100">
          {items.map((item) => (
            <div key={item.skill} className="pt-3 first:pt-0">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900">{item.skill}</span>
                <span className="font-mono text-slate-600 tabular-nums">
                  {item.currentLevel}% / {item.targetLevel}% · {item.priority} Priority
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full ${barColor}`}
                  style={{ width: `${item.currentLevel}%` }}
                />
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.rationale}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
