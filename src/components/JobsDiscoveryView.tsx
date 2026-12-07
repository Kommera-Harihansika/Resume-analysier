import { Bookmark, Briefcase, ExternalLink, Info, Loader2, Search } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { JobListing } from '../../shared/types';
import { apiRequest } from '../lib/api';

const JOB_TYPES = ['All', 'Internship', 'Full-time', 'Remote'];

export function JobsDiscoveryView() {
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [savedJobsList, setSavedJobsList] = useState<JobListing[]>([]);
  const [viewTab, setViewTab] = useState<'discover' | 'saved'>('discover');
  const [notice, setNotice] = useState('');
  const [isLiveApi, setIsLiveApi] = useState(false);

  const [search, setSearch] = useState('');
  const [jobType, setJobType] = useState('All');
  const [location, setLocation] = useState('');
  const [skill, setSkill] = useState('');
  const [fresherOnly, setFresherOnly] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchJobs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (jobType !== 'All') params.set('jobType', jobType);
      if (location) params.set('location', location);
      if (skill) params.set('skill', skill);
      if (fresherOnly) params.set('fresherOnly', 'true');

      const [jobsRes, savedRes] = await Promise.all([
        apiRequest<{
          providerName: string;
          isLiveApi: boolean;
          notice: string;
          jobs: JobListing[];
        }>(`/api/jobs?${params.toString()}`),
        apiRequest<{ savedJobs: JobListing[] }>('/api/saved-jobs'),
      ]);

      setJobs(jobsRes.jobs);
      setNotice(jobsRes.notice);
      setIsLiveApi(jobsRes.isLiveApi);
      setSavedJobsList(savedRes.savedJobs);
      setSavedIds(new Set(savedRes.savedJobs.map((j) => j.id)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load job listings.');
    } finally {
      setLoading(false);
    }
  }, [search, jobType, location, skill, fresherOnly]);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  async function toggleBookmark(job: JobListing) {
    const isSaved = savedIds.has(job.id);
    try {
      if (isSaved) {
        await apiRequest(`/api/saved-jobs/${encodeURIComponent(job.id)}`, { method: 'DELETE' });
        setSavedIds((prev) => {
          const next = new Set(prev);
          next.delete(job.id);
          return next;
        });
        setSavedJobsList((prev) => prev.filter((j) => j.id !== job.id));
      } else {
        await apiRequest('/api/saved-jobs', {
          method: 'POST',
          body: JSON.stringify({ job }),
        });
        setSavedIds((prev) => new Set(prev).add(job.id));
        setSavedJobsList((prev) => [job, ...prev]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update bookmark.');
    }
  }

  const displayList = viewTab === 'discover' ? jobs : savedJobsList;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Job &amp; Internship Discovery
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Ranked by overlap with your profile skills, resume, and preferred location.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setViewTab('discover')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
              viewTab === 'discover' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600'
            }`}
          >
            Discover ({jobs.length})
          </button>
          <button
            type="button"
            onClick={() => setViewTab('saved')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
              viewTab === 'saved' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600'
            }`}
          >
            Bookmarked ({savedJobsList.length})
          </button>
        </div>
      </div>

      {/* Clear Provider Transparency Notice */}
      <div
        className={`flex items-start gap-2.5 rounded-xl border p-4 text-xs ${
          isLiveApi
            ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
            : 'border-amber-200 bg-amber-50 text-amber-950'
        }`}
      >
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          <span className="font-semibold">
            {isLiveApi ? 'Live Job Provider Active: ' : 'DEMO DATA Notice: '}
          </span>
          <span>{notice}</span>
        </div>
      </div>

      {/* Filter Bar */}
      {viewTab === 'discover' && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title or keyword..."
                className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm"
              />
            </div>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Filter location (e.g. Remote)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={skill}
              onChange={(e) => setSkill(e.target.value)}
              placeholder="Filter skill (e.g. Python)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <label className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={fresherOnly}
                onChange={(e) => setFresherOnly(e.target.checked)}
                className="h-4 w-4 accent-indigo-700"
              />
              <span>Fresher / Intern Only</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {JOB_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setJobType(t)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  jobType === t
                    ? 'bg-slate-950 text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex h-48 items-center justify-center rounded-xl border border-slate-200 bg-white">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-700" />
        </div>
      ) : displayList.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Briefcase className="mx-auto h-9 w-9 text-slate-400" />
          <p className="mt-3 text-sm font-medium text-slate-700">
            {viewTab === 'saved'
              ? 'No bookmarked jobs yet.'
              : 'No listings match your current filters.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {displayList.map((job) => {
            const isBookmarked = savedIds.has(job.id);
            return (
              <article
                key={job.id}
                className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div>
                    <div className="text-xs font-semibold text-amber-800">
                      {job.isDemoData ? 'DEMO DATA · Sample Job Profile' : job.sourceLabel}
                    </div>
                    <h2 className="mt-1 text-lg font-bold text-slate-950">{job.title}</h2>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {job.company} · {job.location} · {job.jobType} · {job.experienceLevel}
                      {job.salary ? ` · Salary: ${job.salary}` : ''}
                      {job.applicationDeadline ? ` · Deadline: ${job.applicationDeadline}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {typeof job.matchScore === 'number' && (
                      <div className="text-right">
                        <div className="font-mono text-xl font-bold text-indigo-700 tabular-nums">
                          {job.matchScore}%
                        </div>
                        <div className="text-[11px] text-slate-500">Profile Match</div>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleBookmark(job)}
                      aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark job'}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
                        isBookmarked
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                      <span>{isBookmarked ? 'Saved' : 'Save'}</span>
                    </button>
                  </div>
                </div>

                <p className="text-sm leading-relaxed text-slate-700">{job.description}</p>

                <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 text-xs sm:grid-cols-2">
                  <div>
                    <span className="font-semibold text-slate-900">Required Skills: </span>
                    <span className="text-slate-700">{job.requiredSkills.join(' · ')}</span>
                  </div>
                  {(job.matchingSkills?.length || job.missingSkills?.length) ? (
                    <div>
                      <span className="font-semibold text-emerald-800">
                        Matched: {job.matchingSkills?.join(', ') || 'None'}
                      </span>
                      {job.missingSkills && job.missingSkills.length > 0 && (
                        <span className="text-slate-500">
                          {' '}
                          · To build: {job.missingSkills.join(', ')}
                        </span>
                      )}
                    </div>
                  ) : null}
                </div>

                <div>
                  <a
                    href={job.applicationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 hover:underline"
                  >
                    <span>
                      {job.isDemoData ? 'Search Similar Live Openings' : 'Open Official Application'}
                    </span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
