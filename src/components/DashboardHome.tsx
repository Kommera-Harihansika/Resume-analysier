import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Briefcase,
  CheckCircle2,
  Compass,
  FileText,
  Map,
  MessageSquare,
  Upload,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  ActivityLog,
  CareerRoleRecommendation,
  JobListing,
  ResumeEvaluation,
  SkillGapAnalysis,
  UserProfile,
} from '../../shared/types';
import { apiRequest } from '../lib/api';

export type NavSection =
  | 'dashboard'
  | 'resume'
  | 'matcher'
  | 'careers'
  | 'skills'
  | 'roadmap'
  | 'jobs'
  | 'interview'
  | 'mentor'
  | 'profile';

interface DashboardData {
  profile: UserProfile | null;
  latestResumeEvaluation: ResumeEvaluation | null;
  recommendations: CareerRoleRecommendation[];
  skillAssessment: SkillGapAnalysis | null;
  roadmapProgress: {
    totalTasks: number;
    completedTasks: number;
    targetRole: string;
    durationDays: number;
  };
  interviewProgress: {
    sessionsCount: number;
    totalQuestions: number;
    answeredQuestions: number;
    averageScore: number;
  };
  topJobs: JobListing[];
  jobsIsLive: boolean;
  recentActivities: ActivityLog[];
}

export function DashboardHome({ onNavigate }: { onNavigate: (section: NavSection) => void }) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiRequest<DashboardData>('/api/dashboard')
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white p-5" />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
        {error || 'Dashboard data unavailable.'}
      </div>
    );
  }

  const roadmapPct =
    data.roadmapProgress.totalTasks > 0
      ? Math.round((data.roadmapProgress.completedTasks / data.roadmapProgress.totalTasks) * 100)
      : 0;

  const categoryChartData =
    data.latestResumeEvaluation?.categories.map((c) => ({
      name: c.label.split(' ')[0],
      fullLabel: c.label,
      score: c.score,
    })) || [];

  const skillChartData = data.skillAssessment
    ? [
        {
          group: 'Strong',
          count: data.skillAssessment.strongSkills.length,
        },
        {
          group: 'Improving',
          count: data.skillAssessment.improvingSkills.length,
        },
        {
          group: 'Missing',
          count: data.skillAssessment.missingSkills.length,
        },
      ]
    : [];

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Welcome back{data.profile?.fullName ? `, ${data.profile.fullName}` : ''}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Target Role: <span className="font-medium text-slate-900">{data.profile?.targetRole || 'Not selected'}</span>
            {' · '}
            Experience: <span className="font-medium text-slate-900">{data.profile?.experienceLevel || 'Student'}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('resume')}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="h-4 w-4" />
            <span>Analyze Resume</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('mentor')}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MessageSquare className="h-4 w-4" />
            <span>Ask Career Mentor</span>
          </button>
        </div>
      </div>

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Resume Quality Estimate</span>
            <FileText className="h-4 w-4 text-indigo-700" />
          </div>
          <div className="mt-3 font-mono text-3xl font-semibold text-slate-950 tabular-nums">
            {data.latestResumeEvaluation ? `${data.latestResumeEvaluation.overallScore}/100` : '—'}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            {data.latestResumeEvaluation
              ? 'Advisory quality rubric'
              : 'Upload a PDF or DOCX resume'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Skill Readiness</span>
            <BarChart3 className="h-4 w-4 text-violet-700" />
          </div>
          <div className="mt-3 font-mono text-3xl font-semibold text-slate-950 tabular-nums">
            {data.skillAssessment ? `${data.skillAssessment.readinessScore}%` : '—'}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            {data.skillAssessment
              ? `${data.skillAssessment.missingSkills.length} missing skills identified`
              : 'Run Skill Gap Analysis'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Roadmap Progress</span>
            <Map className="h-4 w-4 text-indigo-700" />
          </div>
          <div className="mt-3 font-mono text-3xl font-semibold text-slate-950 tabular-nums">
            {data.roadmapProgress.totalTasks > 0 ? `${roadmapPct}%` : '—'}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            {data.roadmapProgress.totalTasks > 0
              ? `${data.roadmapProgress.completedTasks} of ${data.roadmapProgress.totalTasks} tasks done`
              : 'Generate 30/60/90-day plan'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Interview Practice</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
          </div>
          <div className="mt-3 font-mono text-3xl font-semibold text-slate-950 tabular-nums">
            {data.interviewProgress.answeredQuestions > 0
              ? `${data.interviewProgress.averageScore}/100`
              : '—'}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            {data.interviewProgress.answeredQuestions > 0
              ? `${data.interviewProgress.answeredQuestions} answers evaluated`
              : 'Start a mock interview session'}
          </p>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-950">
                Resume Category Breakdown
              </h2>
              <p className="text-xs text-slate-500">
                Estimated evaluation across 8 structural and content dimensions
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('resume')}
              className="text-xs font-semibold text-indigo-700 hover:underline cursor-pointer"
            >
              View details
            </button>
          </div>

          {categoryChartData.length > 0 ? (
            <div className="mt-6 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryChartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#475569' }} />
                  <Tooltip
                    formatter={(value) => [`${value}/100`, 'Score']}
                    labelFormatter={(_, payload) => payload?.[0]?.payload?.fullLabel || ''}
                  />
                  <Bar dataKey="score" fill="#4338ca" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="mt-6 flex h-56 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
              <AlertCircle className="h-6 w-6 text-slate-400" />
              <p className="mt-2 text-sm font-medium text-slate-700">No resume analyzed yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Upload a PDF or DOCX resume to unlock scoring and personalized feedback.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('resume')}
                className="mt-4 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                Upload Resume
              </button>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-950">Skill Gap Distribution</h2>
              <p className="text-xs text-slate-500">
                Comparison against {data.skillAssessment?.targetRole || data.profile?.targetRole}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('skills')}
              className="text-xs font-semibold text-indigo-700 hover:underline cursor-pointer"
            >
              Analyze skills
            </button>
          </div>

          {skillChartData.length > 0 ? (
            <div className="mt-6 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={skillChartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="group" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#7c3aed" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="mt-6 flex h-56 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
              <BarChart3 className="h-6 w-6 text-slate-400" />
              <p className="mt-2 text-sm font-medium text-slate-700">No skill assessment yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Benchmark your skills against your target role requirements.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('skills')}
                className="mt-4 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                Run Skill Gap Check
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Recommendations, Jobs, and Recent Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-950">
              <Compass className="h-4 w-4 text-indigo-700" />
              <span>Career Paths</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('careers')}
              className="text-xs font-semibold text-indigo-700 hover:underline cursor-pointer"
            >
              Explore all
            </button>
          </div>
          <div className="mt-4 divide-y divide-slate-100">
            {data.recommendations.length > 0 ? (
              data.recommendations.map((rec) => (
                <div key={rec.roleName} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-900">{rec.roleName}</span>
                    <span className="font-mono text-xs font-semibold text-indigo-700 tabular-nums">
                      {rec.fitScore}% fit
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-600">{rec.whySuitable}</p>
                </div>
              ))
            ) : (
              <p className="py-4 text-xs text-slate-500">
                Generate AI career recommendations tailored to your background and resume.
              </p>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-950">
              <Briefcase className="h-4 w-4 text-indigo-700" />
              <span>Top Matching Roles</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('jobs')}
              className="text-xs font-semibold text-indigo-700 hover:underline cursor-pointer"
            >
              Discover jobs
            </button>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {data.jobsIsLive ? 'Live job provider' : 'DEMO DATA sample roles'}
          </p>
          <div className="mt-4 divide-y divide-slate-100">
            {data.topJobs.map((job) => (
              <div key={job.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-slate-900">{job.title}</span>
                  <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums shrink-0">
                    {job.matchScore ?? 0}%
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  {job.company} · {job.location}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-950">Recent Activity</h2>
            <button
              type="button"
              onClick={() => onNavigate('roadmap')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:underline cursor-pointer"
            >
              <span>Roadmap</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>
          <div className="mt-4 divide-y divide-slate-100">
            {data.recentActivities.length > 0 ? (
              data.recentActivities.slice(0, 5).map((act) => (
                <div key={act.id} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="text-xs font-semibold text-slate-900">{act.action}</div>
                  <div className="mt-0.5 text-xs text-slate-500">{act.detail}</div>
                </div>
              ))
            ) : (
              <p className="py-4 text-xs text-slate-500">No recent activity recorded yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
