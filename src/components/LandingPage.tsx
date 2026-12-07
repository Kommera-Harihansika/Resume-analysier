import {
  ArrowRight,
  BarChart3,
  Briefcase,
  Compass,
  FileSearch,
  Layers,
  Map,
  MessageSquareText,
  Target,
} from 'lucide-react';
import { useState } from 'react';

interface LandingPageProps {
  onOpenAuth: (mode: 'login' | 'register') => void;
}

export function LandingPage({ onOpenAuth }: LandingPageProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [studentImgFailed, setStudentImgFailed] = useState(false);
  const [proImgFailed, setProImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <a
            href="#top"
            className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-950 whitespace-nowrap shrink-0"
          >
            <Compass className="h-5 w-5 text-indigo-700" aria-hidden="true" />
            <span>CareerCompass AI</span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a
              href="#features"
              className="hover:text-slate-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Features
            </a>
            <a
              href="#workflow"
              className="hover:text-slate-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#audiences"
              className="hover:text-slate-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Students &amp; Pros
            </a>
            <a
              href="#transparency"
              className="hover:text-slate-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Methodology
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Get Started</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-white via-slate-50 to-indigo-50/40">
          <div className="mx-auto max-w-7xl px-6 py-16 lg:py-24">
            <div className="grid grid-cols-1 items-stretch gap-12 lg:grid-cols-12">
              <div className="flex flex-col justify-center lg:col-span-6">
                <p className="text-xs font-medium tracking-wide text-indigo-700">
                  Resume Intelligence · Career Architecture · Interview Coaching
                </p>
                <h1
                  className="mt-4 text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl lg:text-[3.25rem] lg:leading-[1.12]"
                  style={{ textWrap: 'balance' }}
                >
                  Turn your resume into a concrete career roadmap.
                </h1>
                <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600">
                  CareerCompass AI parses PDF and DOCX resumes, delivers transparent quality
                  scoring, compares your profile against real job descriptions, maps missing skills,
                  and builds structured 30, 60, and 90-day preparation plans.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register')}
                    className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Create Free Account</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('login')}
                    className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Sign In to Dashboard
                  </button>
                </div>

                <div className="mt-10 grid grid-cols-3 gap-6 border-t border-slate-200 pt-6">
                  <div>
                    <div className="font-mono text-2xl font-semibold text-slate-950 tabular-nums">
                      8-Point
                    </div>
                    <div className="mt-1 text-xs text-slate-600">
                      Explainable resume rubric
                    </div>
                  </div>
                  <div>
                    <div className="font-mono text-2xl font-semibold text-slate-950 tabular-nums">
                      30 / 60 / 90
                    </div>
                    <div className="mt-1 text-xs text-slate-600">
                      Day milestone study plans
                    </div>
                  </div>
                  <div>
                    <div className="font-mono text-2xl font-semibold text-slate-950 tabular-nums">
                      PDF &amp; DOCX
                    </div>
                    <div className="mt-1 text-xs text-slate-600">
                      Editable structured extraction
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="h-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                  {!heroImgFailed ? (
                    <img
                      src="/src/assets/images/hero_career_workspace_1796632828378.jpg"
                      alt="Bright modern desk workspace displaying CareerCompass AI analytics and career growth tracking"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="h-full min-h-[300px] w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full min-h-[320px] flex-col items-center justify-center bg-gradient-to-br from-slate-900 to-indigo-950 p-8 text-white">
                      <Compass className="h-12 w-12 text-indigo-300" />
                      <p className="mt-4 text-sm font-medium">CareerCompass AI Workspace</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Product Introduction & Key Features */}
        <section id="features" className="mx-auto max-w-7xl px-6 py-20">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              Built for evidence-based career decisions
            </h2>
            <p className="mt-3 text-base leading-relaxed text-slate-600">
              Every module works off your actual uploaded resume and profile—never fabricating
              experience or inflating scores. Edit extracted details anytime before matching jobs or
              generating study plans.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            <article className="rounded-xl border border-slate-200 bg-white p-6">
              <FileSearch className="h-5 w-5 text-indigo-700" aria-hidden="true" />
              <h3 className="mt-4 text-lg font-semibold text-slate-950">
                Smart Resume Parser &amp; Scoring
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Extracts contact info, skills, internships, projects, and certifications into
                editable sections, paired with an 8-category quality rubric and honest feedback.
              </p>
            </article>

            <article className="rounded-xl border border-slate-200 bg-white p-6">
              <Target className="h-5 w-5 text-indigo-700" aria-hidden="true" />
              <h3 className="mt-4 text-lg font-semibold text-slate-950">
                Weighted Job Description Matcher
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Paste any target job posting to see skill overlap, missing keywords, relevant
                projects, and concrete resume edits tailored to that role.
              </p>
            </article>

            <article className="rounded-xl border border-slate-200 bg-white p-6">
              <Layers className="h-5 w-5 text-indigo-700" aria-hidden="true" />
              <h3 className="mt-4 text-lg font-semibold text-slate-950">
                Career Recommendation Engine
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Evaluates fit across AI, Data Science, Full Stack, Backend, Cloud, and Cybersecurity
                tracks with entry-level expectations and project ideas.
              </p>
            </article>

            <article className="rounded-xl border border-slate-200 bg-white p-6">
              <BarChart3 className="h-5 w-5 text-indigo-700" aria-hidden="true" />
              <h3 className="mt-4 text-lg font-semibold text-slate-950">
                Visual Skill Gap Analysis
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Compares your current capabilities against target role requirements across Strong,
                Improving, and Missing skills prioritized by hiring impact.
              </p>
            </article>

            <article className="rounded-xl border border-slate-200 bg-white p-6">
              <Map className="h-5 w-5 text-indigo-700" aria-hidden="true" />
              <h3 className="mt-4 text-lg font-semibold text-slate-950">
                30 / 60 / 90-Day Learning Roadmaps
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Trackable weekly objectives, daily tasks, coding practice, mini-projects, and
                verified official documentation links you can check off and customize.
              </p>
            </article>

            <article className="rounded-xl border border-slate-200 bg-white p-6">
              <MessageSquareText className="h-5 w-5 text-indigo-700" aria-hidden="true" />
              <h3 className="mt-4 text-lg font-semibold text-slate-950">
                AI Interview Prep &amp; Career Mentor
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Practice Technical, Project, Coding, Scenario, and HR questions derived from your
                resume, get scored answer critiques, and consult Career Mentor anytime.
              </p>
            </article>
          </div>
        </section>

        {/* How It Works */}
        <section id="workflow" className="border-y border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-6 py-20">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                How CareerCompass AI works
              </h2>
              <p className="mt-3 text-base text-slate-600">
                Four structured steps from raw resume upload to interview readiness.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-4">
              {[
                {
                  step: '01. Create Profile & Upload',
                  desc: 'Set your academic background, skills, and target domain, then upload a PDF or DOCX resume.',
                },
                {
                  step: '02. Inspect & Refine Extraction',
                  desc: 'Review AI-extracted skills, projects, and experience. Edit or correct any detail directly.',
                },
                {
                  step: '03. Map Roles & Skill Gaps',
                  desc: 'Compare job descriptions, pick a primary career track, and identify prioritized skill gaps.',
                },
                {
                  step: '04. Execute & Practice',
                  desc: 'Follow your 30/60/90-day roadmap tasks, discover ranked openings, and rehearse mock interviews.',
                },
              ].map((item) => (
                <div key={item.step} className="border-t border-slate-200 pt-5">
                  <h3 className="text-base font-semibold text-slate-950">{item.step}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Benefits for Students & Professionals */}
        <section id="audiences" className="mx-auto max-w-7xl px-6 py-20">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
            <div className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                {!studentImgFailed ? (
                  <img
                    src="/src/assets/images/showcase_student_growth_1796632828620.jpg"
                    alt="University student analyzing technical project portfolio on laptop"
                    referrerPolicy="no-referrer"
                    onError={() => setStudentImgFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center bg-slate-100 text-slate-500">
                    Students &amp; Fresh Graduates
                  </div>
                )}
              </div>
              <div className="p-8">
                <p className="text-xs font-medium text-indigo-700">
                  For College Students &amp; Fresh Graduates
                </p>
                <h3 className="mt-2 text-xl font-bold text-slate-950">
                  Bridge academic coursework to entry-level readiness
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">
                  Designed to support candidates without prior full-time work experience. Highlights
                  academic projects, internships, certifications, and foundational coursework while
                  recommending portfolio mini-projects employers actually test for.
                </p>
              </div>
            </div>

            <div className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                {!proImgFailed ? (
                  <img
                    src="/src/assets/images/showcase_career_transition_1796632828981.jpg"
                    alt="Software engineer planning cloud system architecture transition"
                    referrerPolicy="no-referrer"
                    onError={() => setProImgFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center bg-slate-100 text-slate-500">
                    Experienced Professionals
                  </div>
                )}
              </div>
              <div className="p-8">
                <p className="text-xs font-medium text-violet-700">
                  For Job Seekers &amp; Career Switchers
                </p>
                <h3 className="mt-2 text-xl font-bold text-slate-950">
                  Tailor your narrative for specialized engineering roles
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">
                  Transitioning from QA to Cloud Engineering or Backend to Applied AI? Pinpoint
                  exact keyword gaps against real job descriptions, isolate missing technologies,
                  and drill targeted system and scenario interview questions.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Transparency & Final CTA */}
        <section
          id="transparency"
          className="border-t border-slate-200 bg-slate-950 text-white"
        >
          <div className="mx-auto max-w-7xl px-6 py-20">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <div className="flex items-center gap-2 text-xs font-medium text-indigo-300">
                  <Briefcase className="h-4 w-4" aria-hidden="true" />
                  <span>Transparent AI Principles</span>
                </div>
                <h2 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
                  Explainable scoring. Real skill evidence. Zero fabricated claims.
                </h2>
                <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-300">
                  Resume quality scores are advisory estimates designed to improve clarity and
                  completeness—never a guarantee of ATS passage or hiring outcomes. Sample job
                  profiles are clearly labeled as demo records unless connected to a live job board
                  API.
                </p>
              </div>
              <div className="flex flex-wrap gap-4 lg:col-span-5 lg:justify-end">
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Start Analyzing Now</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="inline-flex items-center rounded-lg border border-slate-700 bg-slate-900 px-6 py-3 text-sm font-semibold text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Sign In
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-6 py-8 text-xs text-slate-500 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2 font-medium text-slate-800">
            <Compass className="h-4 w-4 text-indigo-700" aria-hidden="true" />
            <span>CareerCompass AI</span>
          </div>
          <p>
            Smart Resume Analyzer &amp; Career Recommendation System · Advisory career analytics
          </p>
        </div>
      </footer>
    </div>
  );
}
