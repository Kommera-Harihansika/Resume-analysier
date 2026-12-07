import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Info,
  Loader2,
  Plus,
  Save,
  Trash2,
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
  CareerRoleRecommendation,
  CategorizedSkills,
  ExtractedResumeData,
  ResumeRecord,
  ResumeSkillGapSummary,
} from '../../shared/types';
import { apiRequest, uploadFormDataWithProgress } from '../lib/api';
import { AnalysisModeNotice } from './AnalysisModeNotice';

export function ResumeAnalyzerView() {
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftExtracted, setDraftExtracted] = useState<ExtractedResumeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadStage, setUploadStage] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [newTechSkill, setNewTechSkill] = useState('');
  const [newSoftSkill, setNewSoftSkill] = useState('');

  useEffect(() => {
    loadResumes();
  }, []);

  async function loadResumes() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ resumes: ResumeRecord[] }>('/api/resumes');
      setResumes(res.resumes);
      if (res.resumes.length > 0) {
        setSelectedId(res.resumes[0].id);
        setDraftExtracted(structuredClone(res.resumes[0].extracted));
      } else {
        setSelectedId(null);
        setDraftExtracted(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load resumes.');
    } finally {
      setLoading(false);
    }
  }

  const activeResume = resumes.find((r) => r.id === selectedId) || null;

  function selectResume(rec: ResumeRecord) {
    setSelectedId(rec.id);
    setDraftExtracted(structuredClone(rec.extracted));
    setSuccessMsg(null);
    setError(null);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const ext = file.name.toLowerCase();
    if (!ext.endsWith('.pdf') && !ext.endsWith('.docx')) {
      setError('Unsupported file format. Please upload a .pdf or .docx resume.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('File exceeds 5 MB maximum size.');
      return;
    }

    setUploading(true);
    setUploadProgress(5);
    setUploadStage('Uploading resume file...');
    setError(null);
    setSuccessMsg(null);

    try {
      const formData = new FormData();
      formData.append('resume', file);
      const res = await uploadFormDataWithProgress<{ resume: ResumeRecord }>(
        '/api/resumes/upload',
        formData,
        (pct) => {
          setUploadProgress(pct);
          if (pct >= 100) {
            setUploadStage('Extracting text and running resume analysis...');
          } else {
            setUploadStage(`Uploading "${file.name}" (${pct}%)...`);
          }
        }
      );
      setResumes((prev) => [res.resume, ...prev]);
      setSelectedId(res.resume.id);
      setDraftExtracted(structuredClone(res.resume.extracted));
      if (res.resume.analysisMeta?.engine === 'rule-based-fallback') {
        setSuccessMsg(
          `Uploaded "${res.resume.fileName}". Your resume was analyzed using our rule-based engine because AI analysis is temporarily unavailable.`
        );
      } else {
        setSuccessMsg(`Analyzed "${res.resume.fileName}" with Gemini AI successfully.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Resume analysis failed.');
    } finally {
      setUploading(false);
      setUploadProgress(0);
      setUploadStage('');
    }
  }

  async function handleSaveEdits() {
    if (!activeResume || !draftExtracted) return;
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await apiRequest<{
        updatedAt: string;
        extracted: ExtractedResumeData;
        skills?: string[];
        categorizedSkills?: CategorizedSkills;
        careerRecommendations?: CareerRoleRecommendation[];
        skillGaps?: ResumeSkillGapSummary;
      }>(`/api/resumes/${activeResume.id}/extracted`, {
        method: 'PUT',
        body: JSON.stringify({ extracted: draftExtracted }),
      });
      setResumes((prev) =>
        prev.map((r) =>
          r.id === activeResume.id
            ? {
                ...r,
                extracted: res.extracted,
                extractedInformation: res.extracted,
                skills: res.skills ?? res.extracted.technicalSkills,
                categorizedSkills: res.categorizedSkills ?? r.categorizedSkills,
                careerRecommendations: res.careerRecommendations ?? r.careerRecommendations,
                skillGaps: res.skillGaps ?? r.skillGaps,
                updatedAt: res.updatedAt,
              }
            : r
        )
      );
      setSuccessMsg('Extracted resume details and skill recommendations saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save edits.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteResume(id: string) {
    setError(null);
    setSuccessMsg(null);
    try {
      await apiRequest(`/api/resumes/${id}`, { method: 'DELETE' });
      const remaining = resumes.filter((r) => r.id !== id);
      setResumes(remaining);
      if (remaining.length > 0) {
        setSelectedId(remaining[0].id);
        setDraftExtracted(structuredClone(remaining[0].extracted));
      } else {
        setSelectedId(null);
        setDraftExtracted(null);
      }
      setSuccessMsg('Resume deleted permanently.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete resume.');
    }
  }

  function addSkill(kind: 'technicalSkills' | 'softSkills', value: string) {
    const trimmed = value.trim();
    if (!trimmed || !draftExtracted) return;
    if (!draftExtracted[kind].includes(trimmed)) {
      setDraftExtracted({
        ...draftExtracted,
        [kind]: [...draftExtracted[kind], trimmed],
      });
    }
    if (kind === 'technicalSkills') setNewTechSkill('');
    else setNewSoftSkill('');
  }

  function removeSkill(kind: 'technicalSkills' | 'softSkills', skill: string) {
    if (!draftExtracted) return;
    setDraftExtracted({
      ...draftExtracted,
      [kind]: draftExtracted[kind].filter((s) => s !== skill),
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Smart Resume Analyzer &amp; Scoring
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Upload a PDF or DOCX resume (max 5 MB) for structured extraction and quality evaluation.
          </p>
        </div>
        <label className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer">
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          <span>{uploading ? 'Analyzing Resume...' : 'Upload PDF / DOCX'}</span>
          <input
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={handleFileUpload}
            disabled={uploading}
            className="sr-only"
          />
        </label>
      </div>

      {uploading && (
        <div
          role="status"
          className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 text-xs text-indigo-950"
        >
          <div className="flex items-center justify-between font-medium">
            <span>{uploadStage || 'Processing resume...'}</span>
            <span className="font-mono tabular-nums">{uploadProgress}%</span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-indigo-100">
            <div
              className="h-full bg-indigo-700 transition-all duration-150"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
          {error}
        </div>
      )}

      {successMsg && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
          <span>{successMsg}</span>
        </div>
      )}

      {loading ? (
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
      ) : resumes.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <FileText className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-4 text-lg font-semibold text-slate-900">No resumes uploaded yet</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
            Upload your resume in PDF or DOCX format. CareerCompass AI extracts your real
            qualifications without inventing missing experience and provides an 8-category quality
            assessment.
          </p>
        </div>
      ) : (
        <>
          {/* Resume Selector Bar */}
          <div className="flex flex-wrap items-center gap-2">
            {resumes.map((rec) => (
              <div
                key={rec.id}
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  rec.id === selectedId
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-950'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => selectResume(rec)}
                  className="cursor-pointer whitespace-nowrap"
                >
                  {rec.fileName} · {rec.evaluation.overallScore}/100
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteResume(rec.id)}
                  aria-label={`Delete ${rec.fileName}`}
                  className="text-slate-400 hover:text-red-600 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          {activeResume && draftExtracted && (
            <div className="space-y-6">
              <AnalysisModeNotice
                meta={activeResume.analysisMeta || activeResume.evaluation.analysisMeta}
                isResume
              />

              {/* Disclaimer */}
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-950">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <div>
                  <span className="font-semibold">Advisory Assessment Notice: </span>
                  {activeResume.evaluation.disclaimer}
                </div>
              </div>

              {/* Score Overview + Category Chart */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-4">
                  <div className="text-xs font-medium text-slate-500">
                    Estimated Resume Quality Score
                  </div>
                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="font-mono text-5xl font-bold text-slate-950 tabular-nums">
                      {activeResume.evaluation.overallScore}
                    </span>
                    <span className="font-mono text-lg text-slate-500">/ 100</span>
                  </div>
                  <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full bg-indigo-700 transition-all"
                      style={{ width: `${activeResume.evaluation.overallScore}%` }}
                    />
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-slate-600">
                    File: {activeResume.fileName} ({activeResume.fileType},{' '}
                    {Math.round(activeResume.fileSize / 1024)} KB)
                  </p>

                  <div className="mt-5 space-y-2 border-t border-slate-100 pt-4">
                    <h3 className="text-xs font-semibold text-slate-900">Key Strengths</h3>
                    <ul className="space-y-1 text-xs text-slate-600">
                      {activeResume.evaluation.strengths.map((s, idx) => (
                        <li key={idx}>• {s}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-8">
                  <h2 className="text-base font-semibold text-slate-950">
                    Category Quality Breakdown
                  </h2>
                  <div className="mt-4 h-60 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={activeResume.evaluation.categories.map((c) => ({
                          name: c.label.split(' ')[0],
                          full: c.label,
                          score: c.score,
                        }))}
                        margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#475569' }} />
                        <Tooltip
                          formatter={(val) => [`${val}/100`, 'Score']}
                          labelFormatter={(_, p) => p?.[0]?.payload?.full || ''}
                        />
                        <Bar dataKey="score" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {activeResume.evaluation.categories.map((cat) => (
                      <div key={cat.key} className="border-t border-slate-100 pt-2.5 text-xs">
                        <div className="flex items-center justify-between font-medium text-slate-900">
                          <span>{cat.label}</span>
                          <span className="font-mono tabular-nums text-indigo-700">
                            {cat.score}/100
                          </span>
                        </div>
                        <p className="mt-0.5 text-slate-600">{cat.rationale}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Feedback: Weaknesses, Missing Info, Suggestions */}
              <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-950">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    <span>Weaknesses</span>
                  </h3>
                  <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-600">
                    {activeResume.evaluation.weaknesses.length > 0 ? (
                      activeResume.evaluation.weaknesses.map((w, i) => <li key={i}>• {w}</li>)
                    ) : (
                      <li>No major weaknesses flagged.</li>
                    )}
                  </ul>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <h3 className="text-sm font-semibold text-slate-950">Missing Information</h3>
                  <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-600">
                    {activeResume.evaluation.missingInformation.length > 0 ? (
                      activeResume.evaluation.missingInformation.map((m, i) => (
                        <li key={i}>• {m}</li>
                      ))
                    ) : (
                      <li>All standard resume sections are present.</li>
                    )}
                  </ul>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <h3 className="text-sm font-semibold text-slate-950">Improvement Suggestions</h3>
                  <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-600">
                    {activeResume.evaluation.suggestions.map((s, i) => (
                      <li key={i}>• {s}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Technical Skill Categories & Skill Gap Priorities */}
              {(activeResume.categorizedSkills || activeResume.skillGaps) && (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  {activeResume.categorizedSkills && (
                    <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6 space-y-4">
                      <div>
                        <h2 className="text-base font-semibold text-slate-950">
                          Identified Technical Skills by Category
                        </h2>
                        <p className="text-xs text-slate-500">
                          Grouped across languages, frameworks, databases, cloud, AI/ML, and tooling.
                        </p>
                      </div>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                        {(
                          [
                            ['Programming Languages', activeResume.categorizedSkills.programmingLanguages],
                            ['Frameworks & APIs', activeResume.categorizedSkills.frameworks],
                            ['Databases', activeResume.categorizedSkills.databases],
                            ['Cloud & Security', activeResume.categorizedSkills.cloudTechnologies],
                            ['AI / ML & Data', activeResume.categorizedSkills.aiMlTechnologies],
                            ['Development Tools', activeResume.categorizedSkills.developmentTools],
                          ] as const
                        ).map(([title, list]) => (
                          <div key={title} className="border-t border-slate-100 pt-2.5">
                            <div className="font-semibold text-slate-900">{title}</div>
                            <p className="mt-1 text-slate-600">
                              {list.length > 0 ? list.join(' · ') : 'None detected'}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeResume.skillGaps && (
                    <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6 space-y-4">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <h2 className="text-base font-semibold text-slate-950">
                            Missing Skills &amp; Suggested Next Steps
                          </h2>
                          <p className="text-xs text-slate-500">
                            Evaluated against {activeResume.skillGaps.targetRole} expectations
                          </p>
                        </div>
                        <span className="font-mono text-sm font-bold text-indigo-700 tabular-nums shrink-0">
                          {activeResume.skillGaps.readinessScore}% readiness
                        </span>
                      </div>

                      <div className="space-y-3 text-xs">
                        <div className="border-t border-slate-100 pt-2.5">
                          <div className="font-semibold text-red-800">
                            Missing Skills ({activeResume.skillGaps.missingSkills.length})
                          </div>
                          <p className="mt-1 leading-relaxed text-slate-700">
                            {activeResume.skillGaps.missingSkills.length > 0
                              ? activeResume.skillGaps.missingSkills
                                  .slice(0, 8)
                                  .map((s) => `${s.skill} (${s.priority})`)
                                  .join(' · ')
                              : 'All core requirements matched.'}
                          </p>
                        </div>

                        {activeResume.skillGaps.improvingSkills.length > 0 && (
                          <div className="border-t border-slate-100 pt-2.5">
                            <div className="font-semibold text-amber-800">
                              Needs Deeper Project Evidence ({activeResume.skillGaps.improvingSkills.length})
                            </div>
                            <p className="mt-1 leading-relaxed text-slate-700">
                              {activeResume.skillGaps.improvingSkills.map((s) => s.skill).join(' · ')}
                            </p>
                          </div>
                        )}

                        <div className="border-t border-slate-100 pt-2.5">
                          <div className="font-semibold text-slate-900">Suggested Next Steps</div>
                          <ul className="mt-1.5 space-y-1 text-slate-700">
                            {activeResume.skillGaps.nextSteps.slice(0, 4).map((step, i) => (
                              <li key={i}>• {step}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Recommended Career Paths */}
              {activeResume.careerRecommendations && activeResume.careerRecommendations.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                  <div>
                    <h2 className="text-base font-semibold text-slate-950">
                      Recommended Career Paths
                    </h2>
                    <p className="text-xs text-slate-500">
                      Roles ranked by transparent overlap with your extracted skills and projects.
                    </p>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {activeResume.careerRecommendations.slice(0, 4).map((rec) => (
                      <div key={rec.roleName} className="py-3.5 first:pt-0 last:pb-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-950">{rec.roleName}</span>
                          <span className="font-mono text-xs font-semibold text-indigo-700 tabular-nums">
                            {rec.fitScore}% fit
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">{rec.whySuitable}</p>
                        <div className="mt-2 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                          <div>
                            <span className="font-medium text-emerald-800">Matching: </span>
                            <span className="text-slate-600">
                              {rec.matchingSkills.join(', ') || 'Foundational overlap'}
                            </span>
                          </div>
                          <div>
                            <span className="font-medium text-amber-800">To build: </span>
                            <span className="text-slate-600">
                              {rec.missingSkills.slice(0, 5).join(', ') || 'Core criteria met'}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Editable Extracted Resume Information */}
              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-950">
                      Extracted Resume Data (Editable)
                    </h2>
                    <p className="text-xs text-slate-500">
                      Verify or correct any AI-extracted field. Changes are saved to your account
                      and used for job matching and recommendations.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveEdits}
                    disabled={saving}
                    className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                    <span>Save Corrections</span>
                  </button>
                </div>

                <div className="mt-6 space-y-6">
                  {/* Personal Contact */}
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">Personal Contact</h3>
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {(
                        [
                          ['fullName', 'Full Name'],
                          ['email', 'Email'],
                          ['phone', 'Phone'],
                          ['location', 'Location'],
                          ['linkedin', 'LinkedIn'],
                          ['github', 'GitHub'],
                          ['portfolio', 'Portfolio'],
                        ] as const
                      ).map(([field, label]) => (
                        <div key={field}>
                          <label className="block text-xs font-medium text-slate-600">{label}</label>
                          <input
                            type="text"
                            value={draftExtracted.personalContact[field]}
                            onChange={(e) =>
                              setDraftExtracted({
                                ...draftExtracted,
                                personalContact: {
                                  ...draftExtracted.personalContact,
                                  [field]: e.target.value,
                                },
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Professional Summary */}
                  <div>
                    <label className="block text-sm font-semibold text-slate-900">
                      Professional Summary
                    </label>
                    <textarea
                      rows={3}
                      value={draftExtracted.professionalSummary}
                      onChange={(e) =>
                        setDraftExtracted({
                          ...draftExtracted,
                          professionalSummary: e.target.value,
                        })
                      }
                      className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
                    />
                  </div>

                  {/* Technical & Soft Skills */}
                  <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">Technical Skills</h3>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {draftExtracted.technicalSkills.map((skill) => (
                          <button
                            key={skill}
                            type="button"
                            onClick={() => removeSkill('technicalSkills', skill)}
                            title="Click to remove"
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800 hover:border-red-300 hover:bg-red-50 hover:text-red-800 cursor-pointer"
                          >
                            <span>{skill}</span>
                            <span aria-hidden="true">×</span>
                          </button>
                        ))}
                      </div>
                      <div className="mt-2.5 flex gap-2">
                        <input
                          type="text"
                          value={newTechSkill}
                          onChange={(e) => setNewTechSkill(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addSkill('technicalSkills', newTechSkill);
                            }
                          }}
                          placeholder="Add technical skill..."
                          className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-indigo-600 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => addSkill('technicalSkills', newTechSkill)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Add</span>
                        </button>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">Soft Skills</h3>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {draftExtracted.softSkills.map((skill) => (
                          <button
                            key={skill}
                            type="button"
                            onClick={() => removeSkill('softSkills', skill)}
                            title="Click to remove"
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800 hover:border-red-300 hover:bg-red-50 hover:text-red-800 cursor-pointer"
                          >
                            <span>{skill}</span>
                            <span aria-hidden="true">×</span>
                          </button>
                        ))}
                      </div>
                      <div className="mt-2.5 flex gap-2">
                        <input
                          type="text"
                          value={newSoftSkill}
                          onChange={(e) => setNewSoftSkill(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addSkill('softSkills', newSoftSkill);
                            }
                          }}
                          placeholder="Add soft skill..."
                          className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-indigo-600 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => addSkill('softSkills', newSoftSkill)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Add</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Education */}
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">Education</h3>
                    {draftExtracted.education.length === 0 ? (
                      <p className="mt-2 text-xs text-slate-500">No education entries extracted.</p>
                    ) : (
                      <div className="mt-2 space-y-3">
                        {draftExtracted.education.map((edu, idx) => (
                          <div key={idx} className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-4">
                            <input
                              value={edu.institution}
                              onChange={(e) => {
                                const next = [...draftExtracted.education];
                                next[idx] = { ...edu, institution: e.target.value };
                                setDraftExtracted({ ...draftExtracted, education: next });
                              }}
                              placeholder="Institution"
                              className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                            />
                            <input
                              value={edu.degree}
                              onChange={(e) => {
                                const next = [...draftExtracted.education];
                                next[idx] = { ...edu, degree: e.target.value };
                                setDraftExtracted({ ...draftExtracted, education: next });
                              }}
                              placeholder="Degree"
                              className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                            />
                            <input
                              value={edu.fieldOfStudy}
                              onChange={(e) => {
                                const next = [...draftExtracted.education];
                                next[idx] = { ...edu, fieldOfStudy: e.target.value };
                                setDraftExtracted({ ...draftExtracted, education: next });
                              }}
                              placeholder="Specialization"
                              className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                            />
                            <input
                              value={edu.graduationYear || edu.endDate}
                              onChange={(e) => {
                                const next = [...draftExtracted.education];
                                next[idx] = {
                                  ...edu,
                                  endDate: e.target.value,
                                  graduationYear: e.target.value,
                                };
                                setDraftExtracted({ ...draftExtracted, education: next });
                              }}
                              placeholder="Graduation Year / End Date"
                              className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Work Experience & Internships */}
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">Work Experience</h3>
                      {draftExtracted.workExperience.length === 0 ? (
                        <p className="mt-2 text-xs text-slate-500">
                          No full-time work experience found (fresher-friendly evaluation applied).
                        </p>
                      ) : (
                        <div className="mt-2 space-y-3">
                          {draftExtracted.workExperience.map((exp, idx) => (
                            <div key={idx} className="rounded-lg border border-slate-200 p-3 text-xs">
                              <div className="font-semibold text-slate-900">
                                {exp.title} · {exp.company}
                              </div>
                              <div className="text-slate-500">
                                {exp.startDate} – {exp.endDate}
                              </div>
                              <ul className="mt-2 space-y-1 text-slate-600">
                                {exp.highlights.map((h, hi) => (
                                  <li key={hi}>• {h}</li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">Internships</h3>
                      {draftExtracted.internships.length === 0 ? (
                        <p className="mt-2 text-xs text-slate-500">No internships extracted.</p>
                      ) : (
                        <div className="mt-2 space-y-3">
                          {draftExtracted.internships.map((intern, idx) => (
                            <div key={idx} className="rounded-lg border border-slate-200 p-3 text-xs">
                              <div className="font-semibold text-slate-900">
                                {intern.title} · {intern.company}
                              </div>
                              <div className="text-slate-500">
                                {intern.startDate} – {intern.endDate}
                              </div>
                              <ul className="mt-2 space-y-1 text-slate-600">
                                {intern.highlights.map((h, hi) => (
                                  <li key={hi}>• {h}</li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Projects */}
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">Projects</h3>
                    {draftExtracted.projects.length === 0 ? (
                      <p className="mt-2 text-xs text-slate-500">No projects extracted.</p>
                    ) : (
                      <div className="mt-2 grid grid-cols-1 gap-3 md:grid-cols-2">
                        {draftExtracted.projects.map((proj, idx) => (
                          <div key={idx} className="rounded-lg border border-slate-200 p-4 text-xs">
                            <input
                              value={proj.name}
                              onChange={(e) => {
                                const next = [...draftExtracted.projects];
                                next[idx] = { ...proj, name: e.target.value };
                                setDraftExtracted({ ...draftExtracted, projects: next });
                              }}
                              className="w-full font-semibold text-slate-900 focus:outline-none"
                            />
                            <div className="mt-1 text-slate-500">
                              {proj.technologies.join(' · ')}
                            </div>
                            <textarea
                              rows={2}
                              value={proj.description}
                              onChange={(e) => {
                                const next = [...draftExtracted.projects];
                                next[idx] = { ...proj, description: e.target.value };
                                setDraftExtracted({ ...draftExtracted, projects: next });
                              }}
                              className="mt-2 w-full rounded border border-slate-200 p-2 text-xs text-slate-700"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Certifications & Achievements */}
                  <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                    <div>
                      <label className="block text-sm font-semibold text-slate-900">
                        Certifications (one per line)
                      </label>
                      <textarea
                        rows={3}
                        value={draftExtracted.certifications.join('\n')}
                        onChange={(e) =>
                          setDraftExtracted({
                            ...draftExtracted,
                            certifications: e.target.value.split('\n').filter(Boolean),
                          })
                        }
                        className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-900">
                        Achievements (one per line)
                      </label>
                      <textarea
                        rows={3}
                        value={draftExtracted.achievements.join('\n')}
                        onChange={(e) =>
                          setDraftExtracted({
                            ...draftExtracted,
                            achievements: e.target.value.split('\n').filter(Boolean),
                          })
                        }
                        className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-800"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
