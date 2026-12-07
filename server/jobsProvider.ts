import type { JobListing, UserProfile } from '../shared/types.ts';

export interface JobQueryFilters {
  search?: string;
  jobType?: string;
  location?: string;
  fresherOnly?: boolean;
  skill?: string;
}

export interface JobProviderResult {
  providerName: string;
  isLiveApi: boolean;
  notice: string;
  jobs: JobListing[];
}

export interface JobProvider {
  name: string;
  fetchJobs(filters: JobQueryFilters): Promise<JobProviderResult>;
}

// Clearly labeled demonstration catalog used when live job board API keys are not configured.
// Never presents sample jobs as live vacancies or fabricates real company openings.
const DEMO_JOB_CATALOG: JobListing[] = [
  {
    id: 'demo-job-1',
    title: 'Junior Full Stack Software Engineer',
    company: 'Sample Tech Co. (Demo Employer)',
    requiredSkills: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'REST APIs', 'Git'],
    experienceLevel: 'Fresher / 0-1 Years',
    location: 'Remote / Bengaluru',
    jobType: 'Full-time',
    isFresherFriendly: true,
    salary: null,
    applicationDeadline: null,
    applicationUrl: 'https://www.linkedin.com/jobs/search/?keywords=Junior%20Full%20Stack%20Developer',
    description:
      'Sample demonstration listing for matching and ranking practice: build web applications with React, TypeScript, and Node.js services, write unit tests, and collaborate on API endpoints.',
    sourceLabel: 'DEMO DATA',
    isDemoData: true,
  },
  {
    id: 'demo-job-2',
    title: 'Machine Learning Engineering Intern',
    company: 'Sample AI Labs (Demo Employer)',
    requiredSkills: ['Python', 'PyTorch', 'Scikit-Learn', 'SQL', 'Pandas', 'Machine Learning'],
    experienceLevel: 'Student / Internship',
    location: 'Hyderabad / Hybrid',
    jobType: 'Internship',
    isFresherFriendly: true,
    salary: null,
    applicationDeadline: null,
    applicationUrl: 'https://www.linkedin.com/jobs/search/?keywords=Machine%20Learning%20Intern',
    description:
      'Sample demonstration internship listing: assist with data preprocessing pipelines, baseline model evaluation, and experiment tracking using Python and PyTorch.',
    sourceLabel: 'DEMO DATA',
    isDemoData: true,
  },
  {
    id: 'demo-job-3',
    title: 'Associate Data Analyst',
    company: 'Sample Analytics Corp (Demo Employer)',
    requiredSkills: ['SQL', 'Python', 'Excel', 'Tableau', 'Power BI', 'Statistics'],
    experienceLevel: 'Fresher / 0-2 Years',
    location: 'Remote',
    jobType: 'Remote',
    isFresherFriendly: true,
    salary: null,
    applicationDeadline: null,
    applicationUrl: 'https://www.linkedin.com/jobs/search/?keywords=Associate%20Data%20Analyst',
    description:
      'Sample demonstration role: query relational datasets, build KPI dashboards, and present weekly cohort metrics to product teams.',
    sourceLabel: 'DEMO DATA',
    isDemoData: true,
  },
  {
    id: 'demo-job-4',
    title: 'Backend Python Developer',
    company: 'Sample Cloud Systems (Demo Employer)',
    requiredSkills: ['Python', 'FastAPI', 'Django', 'PostgreSQL', 'Docker', 'Redis'],
    experienceLevel: '1-3 Years',
    location: 'Pune / Hybrid',
    jobType: 'Full-time',
    isFresherFriendly: false,
    salary: null,
    applicationDeadline: null,
    applicationUrl: 'https://www.linkedin.com/jobs/search/?keywords=Backend%20Python%20Developer',
    description:
      'Sample demonstration role: design resilient RESTful services in FastAPI, optimize SQL queries, and containerize microservices with Docker.',
    sourceLabel: 'DEMO DATA',
    isDemoData: true,
  },
  {
    id: 'demo-job-5',
    title: 'Cloud & DevOps Associate Engineer',
    company: 'Sample Infrastructure Group (Demo Employer)',
    requiredSkills: ['AWS', 'Docker', 'Kubernetes', 'Linux', 'Terraform', 'CI/CD'],
    experienceLevel: '0-2 Years',
    location: 'Remote / Austin',
    jobType: 'Remote',
    isFresherFriendly: true,
    salary: null,
    applicationDeadline: null,
    applicationUrl: 'https://www.linkedin.com/jobs/search/?keywords=Cloud%20DevOps%20Engineer',
    description:
      'Sample demonstration role: maintain CI/CD build pipelines, infrastructure-as-code templates, and container orchestration clusters.',
    sourceLabel: 'DEMO DATA',
    isDemoData: true,
  },
  {
    id: 'demo-job-6',
    title: 'Cybersecurity Analyst (Entry Level)',
    company: 'Sample Security Operations (Demo Employer)',
    requiredSkills: ['Network Security', 'SIEM', 'Linux', 'Python', 'OWASP', 'Incident Response'],
    experienceLevel: 'Fresher / 0-2 Years',
    location: 'Bengaluru / On-site',
    jobType: 'Full-time',
    isFresherFriendly: true,
    salary: null,
    applicationDeadline: null,
    applicationUrl: 'https://www.linkedin.com/jobs/search/?keywords=Junior%20Cybersecurity%20Analyst',
    description:
      'Sample demonstration role: monitor security alerts, triage vulnerability scans, and document incident response playbooks.',
    sourceLabel: 'DEMO DATA',
    isDemoData: true,
  },
  {
    id: 'demo-job-7',
    title: 'Java Backend Software Intern',
    company: 'Sample FinTech Solutions (Demo Employer)',
    requiredSkills: ['Java', 'Spring Boot', 'SQL', 'Git', 'REST APIs', 'Maven'],
    experienceLevel: 'Student / Internship',
    location: 'Chennai / Hybrid',
    jobType: 'Internship',
    isFresherFriendly: true,
    salary: null,
    applicationDeadline: null,
    applicationUrl: 'https://www.linkedin.com/jobs/search/?keywords=Java%20Spring%20Boot%20Intern',
    description:
      'Sample demonstration internship: build Spring Boot microservices, write integration tests, and integrate relational database schemas.',
    sourceLabel: 'DEMO DATA',
    isDemoData: true,
  },
  {
    id: 'demo-job-8',
    title: 'Applied AI Engineer',
    company: 'Sample Cognitive Systems (Demo Employer)',
    requiredSkills: ['Python', 'LLM', 'TypeScript', 'Vector Databases', 'FastAPI', 'Prompt Engineering'],
    experienceLevel: '1-3 Years',
    location: 'Remote',
    jobType: 'Remote',
    isFresherFriendly: false,
    salary: null,
    applicationDeadline: null,
    applicationUrl: 'https://www.linkedin.com/jobs/search/?keywords=Applied%20AI%20Engineer',
    description:
      'Sample demonstration listing: build structured-output LLM workflows, retrieval pipelines, and backend evaluation harnesses.',
    sourceLabel: 'DEMO DATA',
    isDemoData: true,
  },
];

class DemoJobProvider implements JobProvider {
  name = 'Demo Job Catalog';

  async fetchJobs(filters: JobQueryFilters): Promise<JobProviderResult> {
    const filtered = applyFilters(DEMO_JOB_CATALOG, filters);
    return {
      providerName: this.name,
      isLiveApi: false,
      notice:
        'DEMO DATA: Showing clearly labeled sample job profiles for skill-matching practice. Configure ADZUNA_APP_ID and ADZUNA_APP_KEY in server environment secrets to fetch live job board vacancies.',
      jobs: filtered,
    };
  }
}

class AdzunaJobProvider implements JobProvider {
  name = 'Adzuna Live Jobs API';
  private appId: string;
  private appKey: string;
  private country: string;

  constructor(appId: string, appKey: string, country = 'in') {
    this.appId = appId;
    this.appKey = appKey;
    this.country = country;
  }

  async fetchJobs(filters: JobQueryFilters): Promise<JobProviderResult> {
    const what = [filters.search, filters.skill].filter(Boolean).join(' ') || 'software developer';
    const params = new URLSearchParams({
      app_id: this.appId,
      app_key: this.appKey,
      results_per_page: '15',
      what,
    });
    if (filters.location) {
      params.set('where', filters.location);
    }

    const url = `https://api.adzuna.com/v1/api/jobs/${encodeURIComponent(this.country)}/search/1?${params.toString()}`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!resp.ok) {
      throw new Error(`Adzuna API returned ${resp.status}`);
    }
    const data = (await resp.json()) as {
      results?: Array<{
        id?: string | number;
        title?: string;
        company?: { display_name?: string };
        location?: { display_name?: string };
        contract_time?: string;
        contract_type?: string;
        salary_min?: number;
        salary_max?: number;
        redirect_url?: string;
        description?: string;
      }>;
    };

    const jobs: JobListing[] = (data.results || []).map((item, idx) => {
      const text = `${item.title || ''} ${item.description || ''}`.toLowerCase();
      const inferredSkills = extractKnownSkills(text);
      const isRemote = text.includes('remote');
      const isIntern = text.includes('intern');
      const jobType: JobListing['jobType'] = isIntern
        ? 'Internship'
        : isRemote
          ? 'Remote'
          : item.contract_type === 'contract'
            ? 'Contract'
            : 'Full-time';

      return {
        id: `adzuna-${item.id ?? idx}`,
        title: (item.title || 'Software Role').replace(/<\/?[^>]+(>|$)/g, ''),
        company: item.company?.display_name || 'Verified Employer',
        requiredSkills: inferredSkills,
        experienceLevel: isIntern || text.includes('junior') || text.includes('fresher') ? 'Entry / Junior' : 'Mid-Level',
        location: item.location?.display_name || 'Location specified in listing',
        jobType,
        isFresherFriendly: isIntern || text.includes('fresher') || text.includes('junior') || text.includes('graduate'),
        salary:
          item.salary_min && item.salary_max
            ? `${Math.round(item.salary_min).toLocaleString()} - ${Math.round(item.salary_max).toLocaleString()}`
            : null,
        applicationDeadline: null,
        applicationUrl: item.redirect_url || 'https://www.adzuna.com',
        description: (item.description || '').replace(/<\/?[^>]+(>|$)/g, ''),
        sourceLabel: 'Adzuna Live API',
        isDemoData: false,
      };
    });

    return {
      providerName: this.name,
      isLiveApi: true,
      notice: 'Live job listings retrieved via configured Adzuna API integration.',
      jobs: applyFilters(jobs, filters),
    };
  }
}

const KNOWN_SKILLS_DICT = [
  'Python', 'TypeScript', 'JavaScript', 'Java', 'C++', 'Go', 'SQL', 'React', 'Node.js',
  'FastAPI', 'Django', 'Spring Boot', 'PostgreSQL', 'MongoDB', 'Docker', 'Kubernetes',
  'AWS', 'GCP', 'Azure', 'PyTorch', 'TensorFlow', 'Scikit-Learn', 'Machine Learning',
  'Pandas', 'NumPy', 'Tableau', 'Power BI', 'Linux', 'Terraform', 'CI/CD', 'Git',
  'REST APIs', 'GraphQL', 'Redis', 'OWASP', 'SIEM', 'Network Security',
];

function extractKnownSkills(lowerText: string): string[] {
  const matched = KNOWN_SKILLS_DICT.filter((s) => lowerText.includes(s.toLowerCase()));
  return matched.length > 0 ? matched.slice(0, 8) : ['Software Engineering', 'Problem Solving'];
}

function applyFilters(jobs: JobListing[], filters: JobQueryFilters): JobListing[] {
  return jobs.filter((job) => {
    if (filters.jobType && filters.jobType !== 'All') {
      if (filters.jobType === 'Remote' && !job.location.toLowerCase().includes('remote') && job.jobType !== 'Remote') {
        return false;
      } else if (filters.jobType !== 'Remote' && job.jobType !== filters.jobType) {
        return false;
      }
    }
    if (filters.fresherOnly && !job.isFresherFriendly) {
      return false;
    }
    if (filters.location && filters.location.trim()) {
      const loc = filters.location.trim().toLowerCase();
      if (!job.location.toLowerCase().includes(loc)) return false;
    }
    if (filters.skill && filters.skill.trim()) {
      const sk = filters.skill.trim().toLowerCase();
      const hasSkill =
        job.requiredSkills.some((r) => r.toLowerCase().includes(sk)) ||
        job.description.toLowerCase().includes(sk);
      if (!hasSkill) return false;
    }
    if (filters.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      const hay = `${job.title} ${job.company} ${job.description} ${job.requiredSkills.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function rankJobsForUser(
  jobs: JobListing[],
  profile: UserProfile | null,
  resumeSkills: string[]
): JobListing[] {
  const userSkillSet = new Set(
    [...(profile?.technicalSkills || []), ...resumeSkills]
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
  const preferredLoc = (profile?.preferredLocation || '').trim().toLowerCase();
  const targetRole = (profile?.targetRole || '').trim().toLowerCase();
  const domain = (profile?.preferredDomain || '').trim().toLowerCase();

  return jobs
    .map((job) => {
      const matchingSkills: string[] = [];
      const missingSkills: string[] = [];

      for (const reqSkill of job.requiredSkills) {
        const lower = reqSkill.toLowerCase();
        const found = Array.from(userSkillSet).some(
          (us) => us === lower || us.includes(lower) || lower.includes(us)
        );
        if (found) {
          matchingSkills.push(reqSkill);
        } else {
          missingSkills.push(reqSkill);
        }
      }

      const skillRatio = job.requiredSkills.length > 0 ? matchingSkills.length / job.requiredSkills.length : 0;
      let score = skillRatio * 70;

      if (targetRole && job.title.toLowerCase().includes(targetRole.split(' ')[0])) {
        score += 15;
      } else if (domain && `${job.title} ${job.description}`.toLowerCase().includes(domain)) {
        score += 10;
      }

      if (preferredLoc && job.location.toLowerCase().includes(preferredLoc)) {
        score += 10;
      } else if (job.location.toLowerCase().includes('remote')) {
        score += 5;
      }

      if (
        (profile?.experienceLevel === 'Student' || profile?.experienceLevel === 'Fresher') &&
        job.isFresherFriendly
      ) {
        score += 5;
      }

      return {
        ...job,
        matchScore: Math.min(100, Math.round(score)),
        matchingSkills,
        missingSkills,
      };
    })
    .sort((a, b) => (b.matchScore || 0) - (a.matchScore || 0));
}

export async function discoverJobs(
  filters: JobQueryFilters,
  profile: UserProfile | null,
  resumeSkills: string[]
): Promise<JobProviderResult> {
  const appId = process.env.ADZUNA_APP_ID;
  const appKey = process.env.ADZUNA_APP_KEY;
  const country = process.env.ADZUNA_COUNTRY || 'in';

  let result: JobProviderResult;
  if (appId && appKey) {
    try {
      const liveProvider = new AdzunaJobProvider(appId, appKey, country);
      result = await liveProvider.fetchJobs(filters);
    } catch (err) {
      const fallback = new DemoJobProvider();
      result = await fallback.fetchJobs(filters);
      result.notice = `Live job provider unavailable (${err instanceof Error ? err.message : 'network error'}). Showing clearly labeled DEMO DATA fallback.`;
    }
  } else {
    const demoProvider = new DemoJobProvider();
    result = await demoProvider.fetchJobs(filters);
  }

  return {
    ...result,
    jobs: rankJobsForUser(result.jobs, profile, resumeSkills),
  };
}
