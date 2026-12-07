import {
  CheckSquare,
  Edit3,
  ExternalLink,
  Loader2,
  Map,
  RefreshCw,
  Save,
  Square,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { LearningRoadmap } from '../../shared/types';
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

export function RoadmapView() {
  const { profile } = useAuth();
  const [targetRole, setTargetRole] = useState(profile?.targetRole || 'Full Stack Developer');
  const [durationDays, setDurationDays] = useState<30 | 60 | 90>(30);
  const [roadmaps, setRoadmaps] = useState<LearningRoadmap[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draftRoadmap, setDraftRoadmap] = useState<LearningRoadmap | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ roadmaps: LearningRoadmap[] }>('/api/roadmap')
      .then((res) => {
        setRoadmaps(res.roadmaps);
        if (res.roadmaps[0]) setActiveId(res.roadmaps[0].id);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load roadmaps.'))
      .finally(() => setLoading(false));
  }, []);

  const activeRoadmap = roadmaps.find((r) => r.id === activeId) || null;

  async function handleGenerate() {
    setGenerating(true);
    setError(null);
    setEditing(false);
    try {
      const res = await apiRequest<{ roadmap: LearningRoadmap }>('/api/roadmap/generate', {
        method: 'POST',
        body: JSON.stringify({ targetRole, durationDays }),
      });
      setRoadmaps((prev) => [res.roadmap, ...prev]);
      setActiveId(res.roadmap.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate learning roadmap.');
    } finally {
      setGenerating(false);
    }
  }

  async function handleToggleTask(taskId: string, nextCompleted: boolean) {
    if (!activeRoadmap) return;
    try {
      const res = await apiRequest<{ roadmap: LearningRoadmap }>(
        `/api/roadmap/${activeRoadmap.id}/task`,
        {
          method: 'PATCH',
          body: JSON.stringify({ taskId, completed: nextCompleted }),
        }
      );
      setRoadmaps((prev) => prev.map((r) => (r.id === activeRoadmap.id ? res.roadmap : r)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update task status.');
    }
  }

  async function handleSaveEdits() {
    if (!draftRoadmap) return;
    setError(null);
    try {
      const res = await apiRequest<{ roadmap: LearningRoadmap }>(`/api/roadmap/${draftRoadmap.id}`, {
        method: 'PUT',
        body: JSON.stringify({ roadmap: draftRoadmap }),
      });
      setRoadmaps((prev) => prev.map((r) => (r.id === res.roadmap.id ? res.roadmap : r)));
      setEditing(false);
      setDraftRoadmap(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save roadmap changes.');
    }
  }

  async function handleDelete(id: string) {
    await apiRequest(`/api/roadmap/${id}`, { method: 'DELETE' });
    const next = roadmaps.filter((r) => r.id !== id);
    setRoadmaps(next);
    setActiveId(next[0]?.id || null);
  }

  const displayed = editing && draftRoadmap ? draftRoadmap : activeRoadmap;
  const allTasks = displayed ? displayed.weeks.flatMap((w) => w.tasks) : [];
  const completedCount = allTasks.filter((t) => t.completed).length;
  const progressPct = allTasks.length > 0 ? Math.round((completedCount / allTasks.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Personalized Learning Roadmap
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Generate structured 30, 60, or 90-day study plans with daily tasks, mini-projects, and
            verified learning resources.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            aria-label="Target role for roadmap"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {TARGET_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1">
            {([30, 60, 90] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDurationDays(d)}
                className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  durationDays === d
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {d} Days
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={generating}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {generating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            <span>{generating ? 'Building Plan...' : 'Generate Plan'}</span>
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
      ) : roadmaps.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Map className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            No learning roadmap generated yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
            Choose a target role and 30, 60, or 90-day duration above to create an actionable
            week-by-week plan.
          </p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {roadmaps.map((rm) => (
              <div
                key={rm.id}
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                  rm.id === activeId
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-950'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveId(rm.id);
                    setEditing(false);
                  }}
                  className="cursor-pointer"
                >
                  {rm.targetRole} · {rm.durationDays} Days
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(rm.id)}
                  aria-label="Delete roadmap"
                  className="text-slate-400 hover:text-red-600 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          {displayed && (
            <div className="space-y-6">
              <AnalysisModeNotice meta={displayed.analysisMeta} />

              {/* Progress & Edit Bar */}
              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <h2 className="text-lg font-bold text-slate-950">
                      {displayed.durationDays}-Day {displayed.targetRole} Plan
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {displayed.overview}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {!editing ? (
                      <button
                        type="button"
                        onClick={() => {
                          setDraftRoadmap(structuredClone(displayed));
                          setEditing(true);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Edit Plan</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleSaveEdits}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800 cursor-pointer"
                        >
                          <Save className="h-3.5 w-3.5" />
                          <span>Save Edits</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(false);
                            setDraftRoadmap(null);
                          }}
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-5">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                    <span>
                      Completion: {completedCount} of {allTasks.length} tasks
                    </span>
                    <span className="font-mono tabular-nums">{progressPct}%</span>
                  </div>
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full bg-indigo-700 transition-all"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Weeks & Tasks */}
              <div className="space-y-5">
                {displayed.weeks.map((week, wi) => (
                  <section
                    key={week.weekNumber}
                    className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
                  >
                    <div className="border-b border-slate-100 pb-4">
                      <div className="text-xs font-medium text-indigo-700">
                        Week {week.weekNumber}
                      </div>
                      {editing ? (
                        <input
                          value={week.title}
                          onChange={(e) => {
                            if (!draftRoadmap) return;
                            const next = structuredClone(draftRoadmap);
                            next.weeks[wi].title = e.target.value;
                            setDraftRoadmap(next);
                          }}
                          className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1 text-base font-bold text-slate-950"
                        />
                      ) : (
                        <h3 className="mt-1 text-base font-bold text-slate-950">{week.title}</h3>
                      )}
                      <p className="mt-1 text-xs text-slate-600">
                        Objective: {week.objective}
                      </p>
                    </div>

                    <div className="divide-y divide-slate-100">
                      {week.tasks.map((task, ti) => (
                        <div key={task.id} className="flex items-start gap-3 py-3 first:pt-0">
                          <button
                            type="button"
                            disabled={editing}
                            onClick={() => handleToggleTask(task.id, !task.completed)}
                            aria-label={`Mark ${task.title} as ${task.completed ? 'incomplete' : 'completed'}`}
                            className="mt-0.5 text-indigo-700 disabled:opacity-40 cursor-pointer"
                          >
                            {task.completed ? (
                              <CheckSquare className="h-4 w-4" />
                            ) : (
                              <Square className="h-4 w-4 text-slate-400" />
                            )}
                          </button>

                          <div className="flex-1 text-xs">
                            {editing ? (
                              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                <input
                                  value={task.title}
                                  onChange={(e) => {
                                    if (!draftRoadmap) return;
                                    const next = structuredClone(draftRoadmap);
                                    next.weeks[wi].tasks[ti].title = e.target.value;
                                    setDraftRoadmap(next);
                                  }}
                                  className="rounded border border-slate-300 px-2 py-1 text-xs font-semibold"
                                />
                                <input
                                  value={task.practiceProblem}
                                  onChange={(e) => {
                                    if (!draftRoadmap) return;
                                    const next = structuredClone(draftRoadmap);
                                    next.weeks[wi].tasks[ti].practiceProblem = e.target.value;
                                    setDraftRoadmap(next);
                                  }}
                                  className="rounded border border-slate-300 px-2 py-1 text-xs"
                                />
                              </div>
                            ) : (
                              <>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-slate-500">{task.dayLabel}</span>
                                  <span aria-hidden="true">·</span>
                                  <span
                                    className={`font-semibold ${
                                      task.completed ? 'text-slate-400 line-through' : 'text-slate-900'
                                    }`}
                                  >
                                    {task.title}
                                  </span>
                                </div>
                                <p className="mt-1 text-slate-600">
                                  Topic: {task.topic} · Practice: {task.practiceProblem}
                                </p>
                                <a
                                  href={task.resourceUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="mt-1 inline-flex items-center gap-1 font-medium text-indigo-700 hover:underline"
                                >
                                  <span>{task.resourceTitle}</span>
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 gap-4 rounded-lg bg-slate-50 p-4 text-xs sm:grid-cols-2">
                      <div>
                        <span className="font-semibold text-slate-900">Mini-Project: </span>
                        <span className="text-slate-700">{week.miniProject}</span>
                      </div>
                      <div>
                        <span className="font-semibold text-slate-900">Milestone Assessment: </span>
                        <span className="text-slate-700">{week.milestoneAssessment}</span>
                      </div>
                    </div>
                  </section>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
