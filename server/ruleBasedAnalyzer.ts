import crypto from 'node:crypto';
import type {
  AnalysisMeta,
  CareerRoleRecommendation,
  CategorizedSkills,
  CategoryScore,
  ExtractedResumeData,
  InterviewQuestion,
  JobMatchResult,
  LearningRoadmap,
  ResumeEducationItem,
  ResumeEvaluation,
  ResumeExperienceItem,
  ResumeProjectItem,
  ResumeSkillGapSummary,
  SkillGapAnalysis,
  SkillGapItem,
  UserProfile,
} from '../shared/types.ts';

// ============================================================================
// Maintainable Technical & Soft Skills Dictionary (NLP Token/Phrase Matching)
// ============================================================================
interface SkillEntry {
  canonical: string;
  aliases: string[];
  category: 'language' | 'frontend' | 'backend' | 'data_ai' | 'cloud_devops' | 'security' | 'database' | 'tooling';
}

export const TECHNICAL_SKILLS_DICTIONARY: SkillEntry[] = [
  // Languages
  { canonical: 'Python', aliases: ['python', 'python3'], category: 'language' },
  { canonical: 'TypeScript', aliases: ['typescript', 'ts'], category: 'language' },
  { canonical: 'JavaScript', aliases: ['javascript', 'es6', 'ecmascript'], category: 'language' },
  { canonical: 'Java', aliases: ['java', 'java 17', 'java 21', 'jdk'], category: 'language' },
  { canonical: 'C++', aliases: ['c++', 'cpp'], category: 'language' },
  { canonical: 'C#', aliases: ['c#', 'csharp'], category: 'language' },
  { canonical: 'C', aliases: ['c programming', 'ansi c'], category: 'language' },
  { canonical: 'Go', aliases: ['golang', 'go language'], category: 'language' },
  { canonical: 'Rust', aliases: ['rust', 'rustlang'], category: 'language' },
  { canonical: 'SQL', aliases: ['sql', 't-sql', 'pl/sql'], category: 'language' },
  { canonical: 'Bash', aliases: ['bash', 'shell scripting', 'zsh'], category: 'language' },
  { canonical: 'R', aliases: ['r programming', 'rstudio'], category: 'language' },
  { canonical: 'Kotlin', aliases: ['kotlin'], category: 'language' },
  { canonical: 'Swift', aliases: ['swift'], category: 'language' },

  // Frontend
  { canonical: 'React', aliases: ['react', 'react.js', 'reactjs'], category: 'frontend' },
  { canonical: 'Next.js', aliases: ['next.js', 'nextjs'], category: 'frontend' },
  { canonical: 'Angular', aliases: ['angular', 'angularjs'], category: 'frontend' },
  { canonical: 'Vue.js', aliases: ['vue', 'vue.js', 'vuejs'], category: 'frontend' },
  { canonical: 'HTML5', aliases: ['html', 'html5'], category: 'frontend' },
  { canonical: 'CSS3', aliases: ['css', 'css3', 'scss', 'sass'], category: 'frontend' },
  { canonical: 'Tailwind CSS', aliases: ['tailwind', 'tailwind css', 'tailwindcss'], category: 'frontend' },
  { canonical: 'Redux', aliases: ['redux', 'redux toolkit'], category: 'frontend' },
  { canonical: 'Vite', aliases: ['vite'], category: 'frontend' },

  // Backend & APIs
  { canonical: 'Node.js', aliases: ['node.js', 'nodejs', 'node'], category: 'backend' },
  { canonical: 'Express.js', aliases: ['express', 'express.js', 'expressjs'], category: 'backend' },
  { canonical: 'FastAPI', aliases: ['fastapi'], category: 'backend' },
  { canonical: 'Django', aliases: ['django', 'django rest framework'], category: 'backend' },
  { canonical: 'Flask', aliases: ['flask'], category: 'backend' },
  { canonical: 'Spring Boot', aliases: ['spring boot', 'spring framework', 'spring mvc'], category: 'backend' },
  { canonical: '.NET', aliases: ['.net', 'asp.net', 'dotnet'], category: 'backend' },
  { canonical: 'REST APIs', aliases: ['rest api', 'rest apis', 'restful', 'rest'], category: 'backend' },
  { canonical: 'GraphQL', aliases: ['graphql'], category: 'backend' },
  { canonical: 'Microservices', aliases: ['microservices', 'microservice'], category: 'backend' },
  { canonical: 'WebSockets', aliases: ['websocket', 'websockets', 'socket.io'], category: 'backend' },
  { canonical: 'gRPC', aliases: ['grpc'], category: 'backend' },

  // Databases
  { canonical: 'PostgreSQL', aliases: ['postgresql', 'postgres'], category: 'database' },
  { canonical: 'MySQL', aliases: ['mysql'], category: 'database' },
  { canonical: 'MongoDB', aliases: ['mongodb', 'mongo'], category: 'database' },
  { canonical: 'Redis', aliases: ['redis'], category: 'database' },
  { canonical: 'SQLite', aliases: ['sqlite'], category: 'database' },
  { canonical: 'Firebase', aliases: ['firebase', 'firestore'], category: 'database' },
  { canonical: 'Supabase', aliases: ['supabase'], category: 'database' },
  { canonical: 'Vector Databases', aliases: ['vector database', 'pinecone', 'weaviate', 'chromadb', 'pgvector', 'faiss'], category: 'database' },

  // Data & AI / ML
  { canonical: 'Machine Learning', aliases: ['machine learning', 'supervised learning', 'unsupervised learning'], category: 'data_ai' },
  { canonical: 'Deep Learning', aliases: ['deep learning', 'neural networks', 'cnn', 'rnn', 'transformers'], category: 'data_ai' },
  { canonical: 'PyTorch', aliases: ['pytorch', 'torch'], category: 'data_ai' },
  { canonical: 'TensorFlow', aliases: ['tensorflow', 'keras'], category: 'data_ai' },
  { canonical: 'Scikit-Learn', aliases: ['scikit-learn', 'sklearn'], category: 'data_ai' },
  { canonical: 'Pandas', aliases: ['pandas'], category: 'data_ai' },
  { canonical: 'NumPy', aliases: ['numpy'], category: 'data_ai' },
  { canonical: 'NLP', aliases: ['nlp', 'natural language processing', 'spacy', 'nltk'], category: 'data_ai' },
  { canonical: 'LLMs', aliases: ['llm', 'llms', 'large language models', 'langchain', 'rag', 'gemini', 'openai'], category: 'data_ai' },
  { canonical: 'Prompt Engineering', aliases: ['prompt engineering', 'structured outputs'], category: 'data_ai' },
  { canonical: 'Data Analysis', aliases: ['data analysis', 'exploratory data analysis', 'eda'], category: 'data_ai' },
  { canonical: 'Statistics', aliases: ['statistics', 'hypothesis testing', 'probability', 'regression'], category: 'data_ai' },
  { canonical: 'Tableau', aliases: ['tableau'], category: 'data_ai' },
  { canonical: 'Power BI', aliases: ['power bi', 'powerbi'], category: 'data_ai' },
  { canonical: 'Excel', aliases: ['excel', 'pivot tables'], category: 'data_ai' },
  { canonical: 'Apache Spark', aliases: ['spark', 'pyspark', 'apache spark'], category: 'data_ai' },
  { canonical: 'MLOps', aliases: ['mlops', 'mlflow', 'model deployment'], category: 'data_ai' },
  { canonical: 'Jupyter', aliases: ['jupyter', 'jupyter notebook'], category: 'data_ai' },
  { canonical: 'Matplotlib', aliases: ['matplotlib', 'seaborn'], category: 'data_ai' },

  // Cloud & DevOps
  { canonical: 'AWS', aliases: ['aws', 'amazon web services', 'ec2', 's3', 'lambda'], category: 'cloud_devops' },
  { canonical: 'GCP', aliases: ['gcp', 'google cloud', 'cloud run'], category: 'cloud_devops' },
  { canonical: 'Azure', aliases: ['azure', 'microsoft azure'], category: 'cloud_devops' },
  { canonical: 'Docker', aliases: ['docker', 'containerization'], category: 'cloud_devops' },
  { canonical: 'Kubernetes', aliases: ['kubernetes', 'k8s'], category: 'cloud_devops' },
  { canonical: 'Terraform', aliases: ['terraform', 'infrastructure as code', 'iac'], category: 'cloud_devops' },
  { canonical: 'CI/CD', aliases: ['ci/cd', 'github actions', 'jenkins', 'gitlab ci'], category: 'cloud_devops' },
  { canonical: 'Linux', aliases: ['linux', 'ubuntu', 'centos'], category: 'cloud_devops' },
  { canonical: 'Nginx', aliases: ['nginx'], category: 'cloud_devops' },

  // Security
  { canonical: 'Network Security', aliases: ['network security', 'firewalls', 'tcp/ip', 'wireshark'], category: 'security' },
  { canonical: 'OWASP', aliases: ['owasp', 'owasp top 10', 'appsec'], category: 'security' },
  { canonical: 'SIEM', aliases: ['siem', 'splunk', 'wazuh', 'qradar'], category: 'security' },
  { canonical: 'Vulnerability Assessment', aliases: ['vulnerability assessment', 'nessus', 'nmap', 'burp suite', 'penetration testing'], category: 'security' },
  { canonical: 'Incident Response', aliases: ['incident response', 'soc', 'threat hunting'], category: 'security' },
  { canonical: 'IAM', aliases: ['iam', 'oauth', 'jwt', 'rbac'], category: 'security' },

  // Engineering & Tooling
  { canonical: 'Git', aliases: ['git', 'github', 'gitlab'], category: 'tooling' },
  { canonical: 'Postman', aliases: ['postman'], category: 'tooling' },
  { canonical: 'VS Code', aliases: ['vs code', 'vscode', 'visual studio code'], category: 'tooling' },
  { canonical: 'Unit Testing', aliases: ['jest', 'pytest', 'junit', 'vitest', 'unit testing'], category: 'tooling' },
  { canonical: 'Data Structures & Algorithms', aliases: ['data structures', 'algorithms', 'dsa'], category: 'tooling' },
  { canonical: 'System Design', aliases: ['system design', 'distributed systems', 'caching'], category: 'tooling' },
];

const SOFT_SKILLS_DICTIONARY = [
  'Communication',
  'Teamwork',
  'Leadership',
  'Problem Solving',
  'Analytical Thinking',
  'Time Management',
  'Adaptability',
  'Collaboration',
  'Mentoring',
  'Presentation',
  'Critical Thinking',
  'Agile',
  'Project Management',
];

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function extractSkillsFromText(text: string): {
  technicalSkills: string[];
  softSkills: string[];
} {
  const lower = text.toLowerCase();
  const technicalSkills: string[] = [];

  for (const entry of TECHNICAL_SKILLS_DICTIONARY) {
    const matched = entry.aliases.some((alias) => {
      const escaped = escapeRegex(alias);
      // Use non-alphanumeric boundaries so C++, C#, .NET, Node.js match cleanly while avoiding partial word hits
      const regex = new RegExp(`(^|[^a-z0-9_+#.])${escaped}([^a-z0-9_+#]|$)`, 'i');
      return regex.test(lower);
    });
    if (matched) {
      technicalSkills.push(entry.canonical);
    }
  }

  const softSkills = SOFT_SKILLS_DICTIONARY.filter((s) =>
    new RegExp(`(^|[^a-z])${escapeRegex(s.toLowerCase())}([^a-z]|$)`, 'i').test(lower)
  );

  return { technicalSkills, softSkills };
}

export function categorizeTechnicalSkills(skills: string[]): CategorizedSkills {
  const result: CategorizedSkills = {
    programmingLanguages: [],
    frameworks: [],
    databases: [],
    cloudTechnologies: [],
    aiMlTechnologies: [],
    developmentTools: [],
  };

  const seen = new Set<string>();
  for (const rawSkill of skills) {
    const skill = rawSkill.trim();
    if (!skill) continue;
    const lower = skill.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);

    const entry = TECHNICAL_SKILLS_DICTIONARY.find(
      (e) =>
        e.canonical.toLowerCase() === lower ||
        e.aliases.some((a) => a.toLowerCase() === lower)
    );

    const category = entry?.category;
    if (category === 'language') {
      result.programmingLanguages.push(skill);
    } else if (category === 'frontend' || category === 'backend') {
      result.frameworks.push(skill);
    } else if (category === 'database') {
      result.databases.push(skill);
    } else if (category === 'cloud_devops' || category === 'security') {
      result.cloudTechnologies.push(skill);
    } else if (category === 'data_ai') {
      result.aiMlTechnologies.push(skill);
    } else {
      result.developmentTools.push(skill);
    }
  }

  return result;
}

// ============================================================================
// Maintainable Career-Role Requirements Database
// ============================================================================
interface RoleRequirementSpec {
  roleName: string;
  description: string;
  coreSkills: string[]; // High priority
  supportingSkills: string[]; // Medium priority
  bonusSkills: string[]; // Low priority
  entryLevelExpectations: string;
  suggestedProjects: string[];
  learningResources: { title: string; provider: string; url: string }[];
  nextSteps: string[];
}

export const CAREER_ROLES_DATABASE: RoleRequirementSpec[] = [
  {
    roleName: 'AI Engineer',
    description:
      'Designs, evaluates, and deploys production LLM workflows, retrieval pipelines, and intelligent API services.',
    coreSkills: ['Python', 'LLMs', 'REST APIs', 'Prompt Engineering', 'Vector Databases', 'Git'],
    supportingSkills: ['FastAPI', 'TypeScript', 'Docker', 'SQL', 'NLP', 'Unit Testing'],
    bonusSkills: ['PyTorch', 'Kubernetes', 'GCP', 'AWS'],
    entryLevelExpectations:
      'Build reliable API-backed AI applications with structured outputs, evaluation tests, retrieval grounding, and clean error handling.',
    suggestedProjects: [
      'Document Q&A service using embeddings, vector search, and citation verification',
      'Automated evaluation harness comparing prompt templates against a labeled test suite',
    ],
    learningResources: [
      { title: 'Python Official Docs', provider: 'Python.org', url: 'https://docs.python.org/3/' },
      { title: 'AI Engineer Roadmap', provider: 'roadmap.sh', url: 'https://roadmap.sh/ai-engineer' },
      { title: 'FastAPI User Guide', provider: 'FastAPI', url: 'https://fastapi.tiangolo.com/tutorial/' },
    ],
    nextSteps: [
      'Build an end-to-end RAG or structured-output backend service',
      'Write automated evaluation checks for latency, schema validity, and accuracy',
      'Containerize the service with Docker and document API contracts',
    ],
  },
  {
    roleName: 'Machine Learning Engineer',
    description:
      'Trains, validates, optimizes, and serves predictive machine learning and deep learning models at scale.',
    coreSkills: ['Python', 'Machine Learning', 'Scikit-Learn', 'PyTorch', 'Pandas', 'NumPy'],
    supportingSkills: ['SQL', 'Statistics', 'Deep Learning', 'Docker', 'MLOps', 'Git'],
    bonusSkills: ['TensorFlow', 'Apache Spark', 'Kubernetes', 'AWS'],
    entryLevelExpectations:
      'Solid grasp of data preprocessing, cross-validation, feature engineering, baseline modeling, and reproducible training scripts.',
    suggestedProjects: [
      'End-to-end churn prediction pipeline with cross-validation and FastAPI serving',
      'Image or text classifier fine-tuned in PyTorch with precision/recall error analysis',
    ],
    learningResources: [
      { title: 'Scikit-Learn User Guide', provider: 'Scikit-Learn', url: 'https://scikit-learn.org/stable/user_guide.html' },
      { title: 'PyTorch Tutorials', provider: 'PyTorch', url: 'https://pytorch.org/tutorials/' },
      { title: 'Machine Learning Course', provider: 'freeCodeCamp', url: 'https://www.freecodecamp.org/learn/machine-learning-with-python/' },
    ],
    nextSteps: [
      'Practice feature engineering and evaluation metrics on tabular datasets',
      'Implement a clean training + inference pipeline in PyTorch or Scikit-Learn',
      'Package a trained model behind a FastAPI endpoint with Docker',
    ],
  },
  {
    roleName: 'Data Scientist',
    description:
      'Translates complex datasets into statistical insights, experimentation frameworks, and predictive models.',
    coreSkills: ['Python', 'SQL', 'Statistics', 'Data Analysis', 'Pandas', 'Machine Learning'],
    supportingSkills: ['Scikit-Learn', 'NumPy', 'Tableau', 'Power BI', 'Git'],
    bonusSkills: ['R', 'Apache Spark', 'NLP', 'Deep Learning'],
    entryLevelExpectations:
      'Strong SQL querying, exploratory data analysis, statistical hypothesis testing, A/B test reasoning, and clear storytelling.',
    suggestedProjects: [
      'A/B test analysis notebook evaluating conversion uplift and statistical significance',
      'Customer segmentation study combining SQL cohorts, clustering, and interactive visuals',
    ],
    learningResources: [
      { title: 'Data Analysis with Python', provider: 'freeCodeCamp', url: 'https://www.freecodecamp.org/learn/data-analysis-with-python/' },
      { title: 'SQL Practice & Concepts', provider: 'GeeksforGeeks', url: 'https://www.geeksforgeeks.org/sql-tutorial/' },
    ],
    nextSteps: [
      'Master window functions, CTEs, and cohort queries in SQL',
      'Publish 2 reproducible EDA + statistical modeling notebooks with clear business takeaways',
    ],
  },
  {
    roleName: 'Data Analyst',
    description:
      'Queries operational databases, cleans datasets, and builds executive dashboards to guide product and business decisions.',
    coreSkills: ['SQL', 'Excel', 'Data Analysis', 'Tableau', 'Power BI', 'Statistics'],
    supportingSkills: ['Python', 'Pandas', 'PostgreSQL', 'Git'],
    bonusSkills: ['MySQL', 'NumPy', 'R'],
    entryLevelExpectations:
      'Fluency in SQL joins/aggregations, spreadsheet modeling, KPI definition, and clean dashboard design.',
    suggestedProjects: [
      'E-commerce funnel & retention dashboard built with SQL and Power BI / Tableau',
      'Automated Python + Pandas cleaning script turning raw CSV exports into weekly KPI reports',
    ],
    learningResources: [
      { title: 'Data Analyst Roadmap', provider: 'roadmap.sh', url: 'https://roadmap.sh/data-analyst' },
      { title: 'SQL Interview Questions', provider: 'LeetCode', url: 'https://leetcode.com/problemset/database/' },
    ],
    nextSteps: [
      'Solve 40+ SQL database problems covering joins, grouping, and window functions',
      'Create an interactive KPI dashboard using real public datasets',
    ],
  },
  {
    roleName: 'Python Developer',
    description:
      'Builds backend services, automation scripts, data pipelines, and maintainable server applications in Python.',
    coreSkills: ['Python', 'REST APIs', 'SQL', 'Git', 'Unit Testing', 'PostgreSQL'],
    supportingSkills: ['FastAPI', 'Django', 'Flask', 'Docker', 'Linux'],
    bonusSkills: ['Redis', 'AWS', 'CI/CD', 'Bash'],
    entryLevelExpectations:
      'Clean OOP and functional Python, virtual environments, pytest testing, ORM usage, and REST API design.',
    suggestedProjects: [
      'RESTful task & inventory API in FastAPI with PostgreSQL and pytest coverage',
      'CLI log parser and automated report generator with clean packaging',
    ],
    learningResources: [
      { title: 'Python Official Tutorial', provider: 'Python.org', url: 'https://docs.python.org/3/tutorial/' },
      { title: 'Python Roadmap', provider: 'roadmap.sh', url: 'https://roadmap.sh/python' },
    ],
    nextSteps: [
      'Write unit and integration tests with pytest for your Python projects',
      'Build an authenticated FastAPI or Django REST service backed by SQL',
    ],
  },
  {
    roleName: 'Java Developer',
    description:
      'Develops enterprise-grade backend services, microservices, and concurrent applications using Java and Spring.',
    coreSkills: ['Java', 'Spring Boot', 'SQL', 'REST APIs', 'Git', 'Data Structures & Algorithms'],
    supportingSkills: ['PostgreSQL', 'MySQL', 'Unit Testing', 'Docker', 'Microservices'],
    bonusSkills: ['Redis', 'Kubernetes', 'AWS', 'CI/CD'],
    entryLevelExpectations:
      'Solid OOP, Java Collections, exception handling, Spring Boot dependency injection, JPA/SQL, and JUnit testing.',
    suggestedProjects: [
      'Spring Boot order-management microservice with JWT auth and PostgreSQL',
      'Library or banking ledger REST API with JUnit 5 integration tests',
    ],
    learningResources: [
      { title: 'Java Developer Roadmap', provider: 'roadmap.sh', url: 'https://roadmap.sh/java' },
      { title: 'Spring Boot Guides', provider: 'Spring.io', url: 'https://spring.io/guides' },
    ],
    nextSteps: [
      'Build a multi-endpoint Spring Boot service with validation and JUnit tests',
      'Practice core DSA problems in Java on LeetCode',
    ],
  },
  {
    roleName: 'Backend Developer',
    description:
      'Architects APIs, database schemas, authentication, caching, and reliable server-side business logic.',
    coreSkills: ['REST APIs', 'SQL', 'PostgreSQL', 'Git', 'Docker', 'System Design'],
    supportingSkills: ['Node.js', 'Python', 'Java', 'Express.js', 'FastAPI', 'Redis', 'Unit Testing'],
    bonusSkills: ['GraphQL', 'Kubernetes', 'CI/CD', 'AWS'],
    entryLevelExpectations:
      'Understanding of HTTP, relational schema design, indexing, auth security, error handling, and automated API testing.',
    suggestedProjects: [
      'Multi-tenant URL shortener or rate-limited API gateway with Redis caching',
      'Role-based booking backend with normalized SQL tables and migration scripts',
    ],
    learningResources: [
      { title: 'Backend Roadmap', provider: 'roadmap.sh', url: 'https://roadmap.sh/backend' },
      { title: 'MDN HTTP & Web Security', provider: 'MDN', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP' },
    ],
    nextSteps: [
      'Design normalized relational schemas and practice query indexing',
      'Containerize a backend API with Docker Compose + PostgreSQL + Redis',
    ],
  },
  {
    roleName: 'Full Stack Developer',
    description:
      'Delivers complete web applications spanning accessible UI components, state management, APIs, and databases.',
    coreSkills: ['TypeScript', 'JavaScript', 'React', 'Node.js', 'HTML5', 'CSS3', 'SQL', 'Git'],
    supportingSkills: ['Next.js', 'Express.js', 'PostgreSQL', 'Tailwind CSS', 'REST APIs', 'Unit Testing'],
    bonusSkills: ['Docker', 'CI/CD', 'Redis', 'GraphQL'],
    entryLevelExpectations:
      'Ability to build responsive React/TypeScript interfaces, connect authenticated REST endpoints, and persist data cleanly.',
    suggestedProjects: [
      'Full-stack SaaS tracker with React, TypeScript, Express/Next.js, and PostgreSQL',
      'Accessible collaborative workspace app with form validation and end-to-end tests',
    ],
    learningResources: [
      { title: 'React Official Learn', provider: 'React.dev', url: 'https://react.dev/learn' },
      { title: 'Full Stack Roadmap', provider: 'roadmap.sh', url: 'https://roadmap.sh/full-stack' },
      { title: 'MDN Web Docs', provider: 'MDN', url: 'https://developer.mozilla.org/en-US/docs/Web' },
    ],
    nextSteps: [
      'Build and deploy a full-stack TypeScript app with real database persistence',
      'Add input validation, error states, and responsive mobile layouts',
    ],
  },
  {
    roleName: 'Cloud Engineer',
    description:
      'Automates cloud infrastructure, CI/CD delivery pipelines, container orchestration, and observability.',
    coreSkills: ['Linux', 'Docker', 'AWS', 'CI/CD', 'Terraform', 'Git'],
    supportingSkills: ['Kubernetes', 'Bash', 'Python', 'GCP', 'Azure', 'Nginx'],
    bonusSkills: ['Network Security', 'IAM', 'SQL'],
    entryLevelExpectations:
      'Comfort with Linux shell administration, container builds, cloud networking basics (VPC/IAM), and automated CI workflows.',
    suggestedProjects: [
      'Terraform-provisioned containerized web service with GitHub Actions CI/CD',
      'Multi-service local Kubernetes (kind/minikube) deployment with health probes',
    ],
    learningResources: [
      { title: 'DevOps & Cloud Roadmap', provider: 'roadmap.sh', url: 'https://roadmap.sh/devops' },
      { title: 'Google Cloud Skills & Docs', provider: 'Google Cloud', url: 'https://cloud.google.com/docs' },
      { title: 'AWS Documentation', provider: 'AWS', url: 'https://docs.aws.amazon.com/' },
    ],
    nextSteps: [
      'Write clean multi-stage Dockerfiles and GitHub Actions test/build pipelines',
      'Practice provisioning basic cloud networking and compute via Terraform',
    ],
  },
  {
    roleName: 'Cybersecurity Analyst',
    description:
      'Monitors security telemetry, investigates alerts, assesses vulnerabilities, and hardens applications and networks.',
    coreSkills: ['Network Security', 'Linux', 'OWASP', 'SIEM', 'Incident Response', 'Vulnerability Assessment'],
    supportingSkills: ['Python', 'Bash', 'IAM', 'Git'],
    bonusSkills: ['Docker', 'AWS', 'SQL'],
    entryLevelExpectations:
      'Understanding of TCP/IP, HTTP security headers, OWASP Top 10 flaws, log triage, and basic scripting for automation.',
    suggestedProjects: [
      'Home SOC lab ingesting Linux/web logs into a SIEM with custom detection alerts',
      'Automated Python log analyzer identifying brute-force or anomalous traffic patterns',
    ],
    learningResources: [
      { title: 'Cyber Security Roadmap', provider: 'roadmap.sh', url: 'https://roadmap.sh/cyber-security' },
      { title: 'OWASP Top Ten', provider: 'OWASP', url: 'https://owasp.org/www-project-top-ten/' },
    ],
    nextSteps: [
      'Document 3 OWASP Top 10 vulnerabilities and how to remediate them in code',
      'Practice log analysis and packet inspection workflows using Wireshark/SIEM tools',
    ],
  },
];

function findRoleSpec(targetRole: string): RoleRequirementSpec {
  const lower = targetRole.trim().toLowerCase();
  return (
    CAREER_ROLES_DATABASE.find((r) => r.roleName.toLowerCase() === lower) ||
    CAREER_ROLES_DATABASE.find((r) => lower.includes(r.roleName.toLowerCase())) ||
    CAREER_ROLES_DATABASE[7] // Full Stack Developer default
  );
}

// ============================================================================
// 1. Local Rule-Based Resume Extractor
// ============================================================================
const SECTION_PATTERNS: Array<{ key: string; regex: RegExp }> = [
  { key: 'summary', regex: /^(professional\s+summary|summary|profile|objective|about(\s+me)?)\b/i },
  { key: 'education', regex: /^(education|academic(\s+background)?|qualifications)\b/i },
  { key: 'skills', regex: /^(technical\s+skills|skills|core\s+competencies|technologies|tech\s+stack)\b/i },
  { key: 'internships', regex: /^(internships?|internship\s+experience)\b/i },
  { key: 'experience', regex: /^(work\s+experience|experience|employment(\s+history)?|professional\s+experience)\b/i },
  { key: 'projects', regex: /^(projects?|academic\s+projects|personal\s+projects|key\s+projects)\b/i },
  { key: 'certifications', regex: /^(certifications?|certificates|licenses)\b/i },
  { key: 'achievements', regex: /^(achievements?|awards|honors|accomplishments)\b/i },
];

export function extractResumeRuleBased(rawText: string): ExtractedResumeData {
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const emailMatch = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = rawText.match(/(\+?\d{1,3}[\s.-]?)?(\(?\d{3}\)?[\s.-]?)?\d{3}[\s.-]?\d{4}/);
  const linkedinMatch = rawText.match(/https?:\/\/(?:www\.)?linkedin\.com\/in\/[^\s|,;)]+|linkedin\.com\/in\/[^\s|,;)]+/i);
  const githubMatch = rawText.match(/https?:\/\/(?:www\.)?github\.com\/[^\s|,;)]+|github\.com\/[^\s|,;)]+/i);
  const portfolioMatch = rawText.match(/https?:\/\/(?!(?:www\.)?(?:linkedin|github)\.com)[^\s|,;)]+/i);

  // Candidate name heuristic: first clean header line without contact symbols or section keywords
  let fullName = '';
  for (const line of lines.slice(0, 6)) {
    const isContact = /@|http|linkedin|github|\d{4,}/i.test(line);
    const isHeader = SECTION_PATTERNS.some((p) => p.regex.test(line));
    if (!isContact && !isHeader && line.length >= 3 && line.length <= 60 && line.split(/\s+/).length <= 5) {
      fullName = line.replace(/[^a-zA-Z\s.'-]/g, '').trim();
      if (fullName) break;
    }
  }

  // Split into sections
  const sections: Record<string, string[]> = {
    header: [],
    summary: [],
    education: [],
    skills: [],
    internships: [],
    experience: [],
    projects: [],
    certifications: [],
    achievements: [],
  };

  let currentSection = 'header';
  for (const line of lines) {
    const cleanHeading = line.replace(/[:|\-–—]+$/g, '').trim();
    const matched = cleanHeading.length <= 45
      ? SECTION_PATTERNS.find((p) => p.regex.test(cleanHeading))
      : undefined;
    if (matched) {
      currentSection = matched.key;
      continue;
    }
    sections[currentSection].push(line);
  }

  const { technicalSkills, softSkills } = extractSkillsFromText(rawText);

  const professionalSummary =
    sections.summary.length > 0 ? sections.summary.join(' ').slice(0, 800) : '';

  const education = parseEducationLines(sections.education);
  const workExperience = parseExperienceLines(sections.experience);
  const internships = parseExperienceLines(sections.internships);
  const projects = parseProjectLines(sections.projects);
  const certifications = cleanBulletLines(sections.certifications).slice(0, 12);
  const achievements = cleanBulletLines(sections.achievements).slice(0, 12);

  return {
    personalContact: {
      fullName,
      email: emailMatch?.[0] || '',
      phone: phoneMatch?.[0] || '',
      location: '',
      linkedin: linkedinMatch?.[0] || '',
      github: githubMatch?.[0] || '',
      portfolio: portfolioMatch?.[0] || '',
    },
    professionalSummary,
    education,
    technicalSkills,
    softSkills,
    workExperience,
    internships,
    projects,
    certifications,
    achievements,
  };
}

function cleanBulletLines(lines: string[]): string[] {
  return lines
    .map((l) => l.replace(/^[•\-–—*●▪]+\s*/, '').trim())
    .filter((l) => l.length > 2);
}

function parseEducationLines(lines: string[]): ResumeEducationItem[] {
  if (lines.length === 0) return [];
  const degreeRegex = /(b\.?tech|b\.?e\.?|b\.?s\.?|b\.?sc|m\.?tech|m\.?s\.?|m\.?sc|mba|bca|mca|bachelor|master|ph\.?d|diploma)/i;
  const yearRegex = /(20\d{2}|19\d{2})\s*[-–—to]*\s*(20\d{2}|present|expected)?/i;
  const gpaRegex = /(cgpa|gpa|percentage|%)\s*[:\-]?\s*[\d.]+(\/[\d.]+)?/i;

  const items: ResumeEducationItem[] = [];
  let current: ResumeEducationItem | null = null;

  for (const raw of lines) {
    const line = raw.replace(/^[•\-–—*]+\s*/, '').trim();
    const hasDegree = degreeRegex.test(line);
    const hasYear = yearRegex.test(line);
    const isInstitution = /(university|institute|college|school|academy)/i.test(line);

    if (hasDegree || isInstitution || (!current && line.length > 4)) {
      if (current && (hasDegree || isInstitution)) {
        items.push(current);
        current = null;
      }
      if (!current) {
        const yearMatch = line.match(yearRegex);
        const gpaMatch = line.match(gpaRegex);
        current = {
          institution: isInstitution ? line : '',
          degree: hasDegree ? line : '',
          fieldOfStudy: '',
          startDate: yearMatch?.[1] || '',
          endDate: yearMatch?.[2] || yearMatch?.[1] || '',
          graduationYear: yearMatch?.[2] || yearMatch?.[1] || '',
          gpaOrScore: gpaMatch?.[0] || '',
        };
      } else {
        if (hasDegree && !current.degree) current.degree = line;
        if (isInstitution && !current.institution) current.institution = line;
        const gpaMatch = line.match(gpaRegex);
        if (gpaMatch && !current.gpaOrScore) current.gpaOrScore = gpaMatch[0];
        const yearMatch = line.match(yearRegex);
        if (yearMatch && !current.endDate) {
          current.endDate = yearMatch[2] || yearMatch[1] || '';
          current.graduationYear = current.endDate;
        }
      }
    } else if (current) {
      const gpaMatch = line.match(gpaRegex);
      if (gpaMatch) current.gpaOrScore = gpaMatch[0];
      if (!current.degree && hasYear) {
        current.endDate = line;
        current.graduationYear = line;
      }
    }
  }
  if (current) items.push(current);
  return items.slice(0, 5);
}

function parseExperienceLines(lines: string[]): ResumeExperienceItem[] {
  if (lines.length === 0) return [];
  const items: ResumeExperienceItem[] = [];
  let current: ResumeExperienceItem | null = null;
  const dateRangeRegex =
    /((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*\d{4}|\d{4})\s*[-–—to]+\s*((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*\d{4}|\d{4}|present|current)/i;

  for (const raw of lines) {
    const isBullet = /^[•\-–—*●▪]/.test(raw);
    const line = raw.replace(/^[•\-–—*●▪]+\s*/, '').trim();
    const dateMatch = line.match(dateRangeRegex);

    if (!isBullet && (dateMatch || line.includes('|') || line.includes(' at ') || !current)) {
      if (current) items.push(current);
      const cleanTitle = dateMatch ? line.replace(dateMatch[0], '').replace(/[|\-,]+$/g, '').trim() : line;
      const parts = cleanTitle.split(/\s*[|@]\s*|\s+at\s+/i);
      current = {
        title: parts[0]?.trim() || line,
        company: parts[1]?.trim() || '',
        location: '',
        startDate: dateMatch?.[1] || '',
        endDate: dateMatch?.[2] || '',
        highlights: [],
      };
    } else if (current && line.length > 3) {
      current.highlights.push(line);
    }
  }
  if (current) items.push(current);
  return items.slice(0, 6);
}

function parseProjectLines(lines: string[]): ResumeProjectItem[] {
  if (lines.length === 0) return [];
  const projects: ResumeProjectItem[] = [];
  let current: ResumeProjectItem | null = null;

  for (const raw of lines) {
    const isBullet = /^[•\-–—*●▪]/.test(raw);
    const line = raw.replace(/^[•\-–—*●▪]+\s*/, '').trim();

    if (!isBullet && (line.length < 95 || line.includes('|') || line.includes(':') || !current)) {
      if (current) projects.push(current);
      const [titlePart, ...rest] = line.split(/\s*[|–—]\s*/);
      const tech = extractSkillsFromText(line).technicalSkills;
      current = {
        name: titlePart.replace(/:$/, '').trim(),
        role: '',
        technologies: tech,
        description: rest.join(' · '),
        impact: '',
      };
    } else if (current && line.length > 3) {
      const moreTech = extractSkillsFromText(line).technicalSkills;
      current.technologies = Array.from(new Set([...current.technologies, ...moreTech]));
      current.description = current.description ? `${current.description} ${line}` : line;
    }
  }
  if (current) projects.push(current);
  return projects.slice(0, 8);
}

// ============================================================================
// 2. Rule-Based Resume Completeness, Formatting & Quality Evaluation
// ============================================================================
export function evaluateResumeRuleBased(
  rawText: string,
  extracted: ExtractedResumeData,
  aiErrorReason?: string
): { extracted: ExtractedResumeData; evaluation: ResumeEvaluation; analysisMeta: AnalysisMeta } {
  const words = rawText.trim().split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const lower = rawText.toLowerCase();

  const actionVerbs = [
    'built', 'developed', 'designed', 'implemented', 'created', 'engineered',
    'optimized', 'improved', 'automated', 'deployed', 'analyzed', 'led',
    'architected', 'integrated', 'tested', 'reduced', 'increased', 'managed',
  ];
  const matchedVerbs = actionVerbs.filter((v) => new RegExp(`\\b${v}\\b`, 'i').test(lower));
  const hasMetrics = /(\d+%|\$\d+|\d+x|\d+\+?\s*(users|requests|ms|seconds|records|projects))/i.test(rawText);

  const contentQuality = Math.min(
    100,
    35 + Math.min(35, matchedVerbs.length * 6) + (hasMetrics ? 20 : 0) + (extracted.professionalSummary ? 10 : 0)
  );

  const skillCount = extracted.technicalSkills.length;
  const skillsRelevance = Math.min(
    100,
    skillCount === 0 ? 15 : 30 + Math.min(55, skillCount * 5) + (extracted.softSkills.length > 0 ? 15 : 0)
  );

  const projectCount = extracted.projects.length;
  const projectsWithTech = extracted.projects.filter((p) => p.technologies.length > 0).length;
  const projectDescriptions = Math.min(
    100,
    projectCount === 0 ? 20 : 40 + Math.min(40, projectCount * 15) + (projectsWithTech > 0 ? 20 : 0)
  );

  const expCount = extracted.workExperience.length + extracted.internships.length;
  const experienceDescriptions =
    expCount > 0
      ? Math.min(100, 55 + Math.min(35, expCount * 15) + (hasMetrics ? 10 : 0))
      : projectCount >= 2
        ? 60 // Fresher-friendly baseline when strong projects exist
        : 35;

  const detectedSections = [
    extracted.personalContact.email || extracted.personalContact.phone,
    extracted.education.length > 0,
    extracted.technicalSkills.length > 0,
    extracted.projects.length > 0 || expCount > 0,
    Boolean(extracted.professionalSummary),
  ].filter(Boolean).length;
  const organization = Math.min(100, 25 + detectedSections * 15);

  const readability =
    wordCount >= 220 && wordCount <= 950
      ? 85
      : wordCount >= 120 && wordCount < 220
        ? 65
        : wordCount > 950
          ? 70
          : 40;

  const keywordRelevance = Math.min(100, 25 + Math.min(60, skillCount * 6) + (extracted.certifications.length > 0 ? 15 : 0));

  const contactChecks = [
    Boolean(extracted.personalContact.fullName),
    Boolean(extracted.personalContact.email),
    Boolean(extracted.personalContact.phone),
    Boolean(extracted.personalContact.linkedin || extracted.personalContact.github),
  ].filter(Boolean).length;
  const completeness = Math.min(100, contactChecks * 12 + (extracted.education.length > 0 ? 22 : 0) + (skillCount > 0 ? 20 : 0) + (projectCount > 0 || expCount > 0 ? 10 : 0));

  const categories: CategoryScore[] = [
    {
      key: 'contentQuality',
      label: 'Content Quality',
      score: contentQuality,
      maxScore: 100,
      rationale: `Detected ${matchedVerbs.length} engineering action verbs${hasMetrics ? ' and quantified impact metrics' : '; adding measurable metrics (%) will strengthen bullet points'}.`,
    },
    {
      key: 'skillsRelevance',
      label: 'Skills Relevance',
      score: skillsRelevance,
      maxScore: 100,
      rationale: `Matched ${skillCount} technical skills and ${extracted.softSkills.length} soft skills via local dictionary matching.`,
    },
    {
      key: 'projectDescriptions',
      label: 'Project Descriptions',
      score: projectDescriptions,
      maxScore: 100,
      rationale:
        projectCount > 0
          ? `Identified ${projectCount} project section(s) (${projectsWithTech} with tagged technologies).`
          : 'No dedicated Projects section detected via section headers.',
    },
    {
      key: 'experienceDescriptions',
      label: 'Experience Descriptions',
      score: experienceDescriptions,
      maxScore: 100,
      rationale:
        expCount > 0
          ? `Found ${extracted.workExperience.length} work role(s) and ${extracted.internships.length} internship(s).`
          : 'No formal work experience or internship entries detected (fresher baseline applied).',
    },
    {
      key: 'organization',
      label: 'Resume Organization',
      score: organization,
      maxScore: 100,
      rationale: `Recognized ${detectedSections} of 5 standard resume structure blocks.`,
    },
    {
      key: 'readability',
      label: 'Readability & Length',
      score: readability,
      maxScore: 100,
      rationale: `Document contains approximately ${wordCount} words (recommended range: 250–900 words).`,
    },
    {
      key: 'keywordRelevance',
      label: 'Keyword Relevance',
      score: keywordRelevance,
      maxScore: 100,
      rationale: `Evaluated density of recognized industry technologies and certification keywords.`,
    },
    {
      key: 'completeness',
      label: 'Completeness',
      score: completeness,
      maxScore: 100,
      rationale: `Checked contact details (${contactChecks}/4 fields), education, skills, and practical evidence.`,
    },
  ];

  const overallScore = Math.round(
    categories.reduce((sum, c) => sum + c.score, 0) / categories.length
  );

  const strengths: string[] = [];
  const weaknesses: string[] = [];
  const missingInformation: string[] = [];
  const suggestions: string[] = [];

  if (skillCount >= 6) strengths.push(`Clear technical stack detected (${extracted.technicalSkills.slice(0, 6).join(', ')}).`);
  if (matchedVerbs.length >= 4) strengths.push(`Uses concrete action verbs (${matchedVerbs.slice(0, 5).join(', ')}).`);
  if (hasMetrics) strengths.push('Includes quantified numbers or performance metrics.');
  if (projectCount > 0) strengths.push(`Includes ${projectCount} project entry/entries demonstrating applied skills.`);
  if (strengths.length === 0) strengths.push('Document text was parsed cleanly and is ready for structured editing.');

  if (!hasMetrics) weaknesses.push('Few or no quantified outcomes (e.g., latency reduction, users served, accuracy %).');
  if (wordCount < 200) weaknesses.push(`Resume text is brief (${wordCount} words); consider expanding project and coursework impact.`);
  if (skillCount < 4) weaknesses.push('Limited recognized technical skills detected—ensure skills are listed clearly under a Skills heading.');
  if (weaknesses.length === 0) weaknesses.push('Review extracted sections below to verify formatting nuances missed by rule-based parsing.');

  if (!extracted.personalContact.email) missingInformation.push('Email address not detected');
  if (!extracted.personalContact.linkedin && !extracted.personalContact.github) {
    missingInformation.push('GitHub or LinkedIn profile link not detected');
  }
  if (!extracted.professionalSummary) missingInformation.push('Professional Summary / Objective section');
  if (extracted.education.length === 0) missingInformation.push('Structured Education section');
  if (projectCount === 0) missingInformation.push('Projects section');

  suggestions.push('Use standard headings (Summary, Education, Skills, Experience, Projects) so automated parsers classify sections reliably.');
  if (!hasMetrics) suggestions.push('Add measurable results to each project or role bullet (e.g., "Reduced query time by 35%").');
  if (!extracted.personalContact.github) suggestions.push('Include a clickable GitHub or portfolio link showcasing source code.');
  suggestions.push('Verify and edit any extracted fields below, as rule-based parsing relies on standard heading formatting.');

  const analysisMeta: AnalysisMeta = {
    engine: 'rule-based-fallback',
    engineLabel: 'Rule-Based Local Analysis (Gemini AI Unavailable)',
    aiErrorReason,
  };

  return {
    extracted,
    evaluation: {
      overallScore,
      disclaimer:
        'Rule-Based Local Analysis: Estimated quality rubric computed deterministically from extracted text—not a Gemini AI review, employer ATS result, or hiring guarantee.',
      categories,
      strengths,
      weaknesses,
      missingInformation,
      suggestions,
      analysisMeta,
    },
    analysisMeta,
  };
}

// ============================================================================
// 3. Rule-Based Job Description Matcher
// ============================================================================
export function matchJobDescriptionRuleBased(
  resume: ExtractedResumeData,
  jdText: string,
  jobTitle: string,
  company: string,
  aiErrorReason?: string
): Omit<JobMatchResult, 'id' | 'resumeId' | 'jobTitle' | 'company' | 'jdText' | 'createdAt'> {
  const jdSkills = extractSkillsFromText(jdText).technicalSkills;
  const resumeSkillSet = new Set(
    [
      ...resume.technicalSkills,
      ...resume.projects.flatMap((p) => p.technologies),
    ].map((s) => s.toLowerCase())
  );

  const matchingSkills = jdSkills.filter((s) => resumeSkillSet.has(s.toLowerCase()));
  const missingSkills = jdSkills.filter((s) => !resumeSkillSet.has(s.toLowerCase()));

  const skillOverlapScore =
    jdSkills.length > 0 ? Math.round((matchingSkills.length / jdSkills.length) * 100) : 50;

  // Keyword alignment from non-trivial JD words
  const stopWords = new Set([
    'with', 'that', 'this', 'from', 'have', 'will', 'your', 'about', 'work', 'team',
    'experience', 'skills', 'required', 'preferred', 'strong', 'ability', 'using',
    'including', 'looking', 'role', 'position', 'company', 'years', 'knowledge',
  ]);
  const jdKeywords = Array.from(
    new Set(
      (jdText.toLowerCase().match(/\b[a-z][a-z0-9+#.-]{3,20}\b/g) || []).filter(
        (w) => !stopWords.has(w)
      )
    )
  ).slice(0, 35);

  const resumeCorpus = JSON.stringify(resume).toLowerCase();
  const matchedKeywords = jdKeywords.filter((k) => resumeCorpus.includes(k));
  const missingKeywords = jdKeywords.filter((k) => !resumeCorpus.includes(k)).slice(0, 12);

  const keywordAlignmentScore =
    jdKeywords.length > 0 ? Math.round((matchedKeywords.length / jdKeywords.length) * 100) : 50;

  const hasExp = resume.workExperience.length > 0 || resume.internships.length > 0;
  const hasProjects = resume.projects.length > 0;
  const experienceFitScore = hasExp ? 75 : hasProjects ? 60 : 35;

  const matchPercentage = Math.round(
    skillOverlapScore * 0.5 + keywordAlignmentScore * 0.25 + experienceFitScore * 0.25
  );

  const relevantExperience = [
    ...resume.workExperience.map((e) => `${e.title} at ${e.company}`),
    ...resume.internships.map((i) => `${i.title} Intern at ${i.company}`),
    ...resume.projects.map((p) => `Project: ${p.name} (${p.technologies.join(', ') || 'General'})`),
  ].slice(0, 5);

  const recommendations: string[] = [];
  if (missingSkills.length > 0) {
    recommendations.push(
      `Highlight any coursework or project experience with: ${missingSkills.slice(0, 5).join(', ')}.`
    );
  }
  if (missingKeywords.length > 0) {
    recommendations.push(
      `Incorporate relevant domain terms present in the JD where truthful: ${missingKeywords.slice(0, 5).join(', ')}.`
    );
  }
  recommendations.push(
    `Tailor your summary and top project bullets to address "${jobTitle || 'this role'}" at ${company || 'the organization'}.`
  );

  return {
    matchPercentage,
    weightedBreakdown: {
      skillOverlapScore,
      keywordAlignmentScore,
      experienceFitScore,
      overallExplanation: `Rule-Based Local Match: ${matchingSkills.length} of ${jdSkills.length} recognized technical skills from the job description matched your resume (${skillOverlapScore}% skill overlap, ${keywordAlignmentScore}% keyword alignment).`,
    },
    matchingSkills,
    missingSkills,
    relevantExperience,
    missingKeywords,
    recommendations,
    analysisMeta: {
      engine: 'rule-based-fallback',
      engineLabel: 'Rule-Based Local Matching (Gemini AI Unavailable)',
      aiErrorReason,
    },
  };
}

// ============================================================================
// 4. Rule-Based Career Recommendations & Skill Gap Analysis
// ============================================================================
function gatherCandidateSkills(profile: UserProfile | null, resume: ExtractedResumeData | null): Set<string> {
  return new Set(
    [
      ...(profile?.technicalSkills || []),
      ...(resume?.technicalSkills || []),
      ...(resume?.projects.flatMap((p) => p.technologies) || []),
    ]
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
}

export function recommendCareersRuleBased(
  profile: UserProfile | null,
  resume: ExtractedResumeData | null,
  targetRole?: string
): CareerRoleRecommendation[] {
  const userSkills = gatherCandidateSkills(profile, resume);
  const interestsText = [
    profile?.preferredDomain || '',
    ...(profile?.careerInterests || []),
    targetRole || profile?.targetRole || '',
  ]
    .join(' ')
    .toLowerCase();

  const scored = CAREER_ROLES_DATABASE.map((role) => {
    const allReq = [...role.coreSkills, ...role.supportingSkills];
    const matchingSkills = allReq.filter((req) => userSkills.has(req.toLowerCase()));
    const missingSkills = allReq.filter((req) => !userSkills.has(req.toLowerCase()));

    const coreMatched = role.coreSkills.filter((req) => userSkills.has(req.toLowerCase())).length;
    const suppMatched = role.supportingSkills.filter((req) => userSkills.has(req.toLowerCase())).length;

    const coreScore = role.coreSkills.length > 0 ? (coreMatched / role.coreSkills.length) * 65 : 0;
    const suppScore =
      role.supportingSkills.length > 0 ? (suppMatched / role.supportingSkills.length) * 25 : 0;
    const interestBoost =
      interestsText.includes(role.roleName.toLowerCase().split(' ')[0]) ? 10 : 0;

    const fitScore = Math.max(15, Math.min(98, Math.round(coreScore + suppScore + interestBoost)));

    return {
      roleName: role.roleName,
      fitScore,
      description: role.description,
      whySuitable:
        matchingSkills.length > 0
          ? `Rule-Based Match: You already demonstrate ${matchingSkills.length} of ${allReq.length} core/supporting technologies (${matchingSkills.join(', ')}).`
          : `Rule-Based Evaluation: Starter alignment with ${role.roleName}; building core skills (${role.coreSkills.slice(0, 3).join(', ')}) will raise readiness.`,
      matchingSkills,
      missingSkills,
      requiredTechnologies: allReq,
      entryLevelExpectations: role.entryLevelExpectations,
      suggestedProjects: role.suggestedProjects,
      learningResources: role.learningResources,
      nextSteps: role.nextSteps,
    };
  });

  return scored
    .sort((a, b) => {
      if (targetRole && a.roleName.toLowerCase() === targetRole.toLowerCase()) return -1;
      if (targetRole && b.roleName.toLowerCase() === targetRole.toLowerCase()) return 1;
      return b.fitScore - a.fitScore;
    })
    .slice(0, 5);
}

export function analyzeSkillGapRuleBased(
  profile: UserProfile | null,
  resume: ExtractedResumeData | null,
  targetRole: string,
  aiErrorReason?: string
): Omit<SkillGapAnalysis, 'updatedAt'> {
  const spec = findRoleSpec(targetRole);
  const userSkills = gatherCandidateSkills(profile, resume);
  const projectTech = new Set(
    (resume?.projects.flatMap((p) => p.technologies) || []).map((t) => t.toLowerCase())
  );

  const strongSkills: SkillGapItem[] = [];
  const improvingSkills: SkillGapItem[] = [];
  const missingSkills: SkillGapItem[] = [];

  const evaluateBucket = (skills: string[], priority: 'High' | 'Medium' | 'Low') => {
    for (const sk of skills) {
      const lower = sk.toLowerCase();
      const hasSkill = userSkills.has(lower);
      const usedInProject = projectTech.has(lower);

      if (hasSkill && (usedInProject || priority !== 'High')) {
        strongSkills.push({
          skill: sk,
          currentLevel: usedInProject ? 85 : 75,
          targetLevel: 85,
          priority,
          rationale: usedInProject
            ? 'Evidenced in both skills list and project implementations.'
            : 'Listed in your profile/resume skills.',
        });
      } else if (hasSkill) {
        improvingSkills.push({
          skill: sk,
          currentLevel: 55,
          targetLevel: 85,
          priority,
          rationale:
            'Present in skills list, but not yet explicitly paired with a documented project or work bullet.',
        });
      } else {
        missingSkills.push({
          skill: sk,
          currentLevel: 10,
          targetLevel: priority === 'High' ? 85 : 70,
          priority,
          rationale: `Listed as a ${priority.toLowerCase()}-priority requirement for ${spec.roleName}.`,
        });
      }
    }
  };

  evaluateBucket(spec.coreSkills, 'High');
  evaluateBucket(spec.supportingSkills, 'Medium');
  evaluateBucket(spec.bonusSkills, 'Low');

  const totalChecked = strongSkills.length + improvingSkills.length + missingSkills.length;
  const readinessScore =
    totalChecked > 0
      ? Math.round(
          ((strongSkills.length * 1 + improvingSkills.length * 0.55) / totalChecked) * 100
        )
      : 0;

  return {
    targetRole: spec.roleName,
    readinessScore,
    summary: `Rule-Based Skill Comparison against ${spec.roleName} requirements: ${strongSkills.length} strong, ${improvingSkills.length} needing deeper project proof, and ${missingSkills.length} missing skills.`,
    strongSkills,
    improvingSkills,
    missingSkills,
    analysisMeta: {
      engine: 'rule-based-fallback',
      engineLabel: 'Rule-Based Requirements Comparison (Gemini AI Unavailable)',
      aiErrorReason,
    },
  };
}

export function buildResumeSkillGapSummary(
  profile: UserProfile | null,
  resume: ExtractedResumeData | null,
  targetRole: string,
  gapInput?: Omit<SkillGapAnalysis, 'updatedAt'>,
  careerRecommendations?: CareerRoleRecommendation[]
): ResumeSkillGapSummary {
  const gap = gapInput || analyzeSkillGapRuleBased(profile, resume, targetRole);
  const topCareer = careerRecommendations?.[0];

  const highMissing = gap.missingSkills
    .filter((s) => s.priority === 'High')
    .map((s) => `${s.skill} (High priority core requirement)`);
  const medMissing = gap.missingSkills
    .filter((s) => s.priority !== 'High')
    .map((s) => `${s.skill} (${s.priority} priority)`);
  const improvingPriorities = gap.improvingSkills
    .slice(0, 3)
    .map((s) => `Build a measurable project using ${s.skill}`);

  const learningPriorities = [...highMissing, ...improvingPriorities, ...medMissing].slice(0, 6);

  const nextSteps = Array.from(
    new Set([
      ...(topCareer?.nextSteps || []),
      ...gap.missingSkills.slice(0, 2).map((s) => `Learn ${s.skill} fundamentals and apply it in a mini-project for ${gap.targetRole}.`),
      ...gap.improvingSkills.slice(0, 2).map((s) => `Add project impact bullets evidencing your work with ${s.skill}.`),
    ])
  ).slice(0, 6);

  return {
    targetRole: gap.targetRole,
    readinessScore: gap.readinessScore,
    existingSkills: gap.strongSkills,
    improvingSkills: gap.improvingSkills,
    missingSkills: gap.missingSkills,
    learningPriorities,
    nextSteps,
  };
}

// ============================================================================
// 5. Rule-Based Learning Roadmap, Interview Prep, & Mentor Fallback
// ============================================================================
export function generateRoadmapRuleBased(
  profile: UserProfile | null,
  resume: ExtractedResumeData | null,
  targetRole: string,
  durationDays: 30 | 60 | 90,
  aiErrorReason?: string
): Omit<LearningRoadmap, 'id' | 'updatedAt'> {
  const spec = findRoleSpec(targetRole);
  const gap = analyzeSkillGapRuleBased(profile, resume, spec.roleName);
  const focusSkills = [
    ...gap.missingSkills.map((s) => s.skill),
    ...gap.improvingSkills.map((s) => s.skill),
    ...spec.coreSkills,
  ];
  const uniqueSkills = Array.from(new Set(focusSkills));
  const weekCount = durationDays === 30 ? 4 : durationDays === 60 ? 6 : 8;
  const primaryResource = spec.learningResources[0] || {
    title: 'Developer Roadmaps',
    url: 'https://roadmap.sh',
  };

  const weeks = Array.from({ length: weekCount }, (_, wi) => {
    const skillA = uniqueSkills[(wi * 2) % uniqueSkills.length] || spec.coreSkills[0];
    const skillB = uniqueSkills[(wi * 2 + 1) % uniqueSkills.length] || spec.supportingSkills[0];
    const daysPerWeek = Math.round(durationDays / weekCount);
    const startDay = wi * daysPerWeek + 1;

    return {
      weekNumber: wi + 1,
      title: `Phase ${wi + 1}: ${skillA} & ${skillB}`,
      objective: `Build practical fluency in ${skillA} and ${skillB} aligned with ${spec.roleName} expectations.`,
      miniProject:
        spec.suggestedProjects[wi % spec.suggestedProjects.length] ||
        `Build a focused ${skillA} module with automated tests`,
      milestoneAssessment: `Complete 3 practice exercises and push a documented ${skillA} repository with README.`,
      tasks: [
        {
          id: `rb-w${wi + 1}-t1-${crypto.randomUUID().slice(0, 6)}`,
          dayLabel: `Days ${startDay}-${startDay + 1}`,
          title: `Core concepts & setup for ${skillA}`,
          topic: skillA,
          practiceProblem: `Implement a foundational ${skillA} exercise from official documentation.`,
          resourceTitle: primaryResource.title,
          resourceUrl: primaryResource.url,
          completed: false,
        },
        {
          id: `rb-w${wi + 1}-t2-${crypto.randomUUID().slice(0, 6)}`,
          dayLabel: `Days ${startDay + 2}-${startDay + 4}`,
          title: `Hands-on integration with ${skillB}`,
          topic: skillB,
          practiceProblem: `Combine ${skillA} and ${skillB} in a small testable feature.`,
          resourceTitle: spec.learningResources[1]?.title || 'GeeksforGeeks Tutorials',
          resourceUrl: spec.learningResources[1]?.url || 'https://www.geeksforgeeks.org',
          completed: false,
        },
        {
          id: `rb-w${wi + 1}-t3-${crypto.randomUUID().slice(0, 6)}`,
          dayLabel: `Days ${startDay + 5}-${startDay + daysPerWeek - 1}`,
          title: `Problem solving & milestone review`,
          topic: `${skillA} Interview Prep`,
          practiceProblem: `Solve 3 targeted coding or design problems related to ${skillA}.`,
          resourceTitle: 'LeetCode Problemset',
          resourceUrl: 'https://leetcode.com/problemset/',
          completed: false,
        },
      ],
    };
  });

  return {
    targetRole: spec.roleName,
    durationDays,
    overview: `Rule-Based ${durationDays}-Day Study Plan for ${spec.roleName}, prioritized around your missing and improving skills (${uniqueSkills.slice(0, 5).join(', ')}).`,
    weeks,
    analysisMeta: {
      engine: 'rule-based-fallback',
      engineLabel: 'Rule-Based Study Plan (Gemini AI Unavailable)',
      aiErrorReason,
    },
  };
}

export function generateInterviewQuestionsRuleBased(
  _profile: UserProfile | null,
  resume: ExtractedResumeData | null,
  targetRole: string,
  _focusArea: string
): InterviewQuestion[] {
  const spec = findRoleSpec(targetRole);
  const topProject = resume?.projects[0]?.name;
  const coreA = spec.coreSkills[0] || 'Core Programming';
  const coreB = spec.coreSkills[1] || 'Databases';

  return [
    {
      id: `rb-q1-${Date.now().toString(36)}`,
      category: 'Technical',
      difficulty: 'Intermediate',
      question: `Explain the core trade-offs and best practices when working with ${coreA} and ${coreB} in a production ${spec.roleName} workflow.`,
      focusTopic: `${coreA} & ${coreB}`,
    },
    {
      id: `rb-q2-${Date.now().toString(36)}`,
      category: 'Project',
      difficulty: 'Intermediate',
      question: topProject
        ? `Walk through your "${topProject}" project: what architecture choices did you make, what bottleneck did you encounter, and how did you verify correctness?`
        : `Describe a technical project you built for ${spec.roleName}: explain the architecture, data flow, and one challenging bug you resolved.`,
      focusTopic: topProject || 'Project Architecture',
    },
    {
      id: `rb-q3-${Date.now().toString(36)}`,
      category: 'Coding',
      difficulty: 'Entry',
      question: `How would you design and test an efficient function or API endpoint in ${coreA} that handles invalid inputs, edge cases, and large payloads gracefully?`,
      focusTopic: 'Input Validation & Complexity',
    },
    {
      id: `rb-q4-${Date.now().toString(36)}`,
      category: 'Scenario',
      difficulty: 'Intermediate',
      question: `Suppose a service you own experiences sudden latency spikes or failing requests in production. What diagnostic steps would you take in the first 15 minutes?`,
      focusTopic: 'Debugging & Reliability',
    },
    {
      id: `rb-q5-${Date.now().toString(36)}`,
      category: 'HR',
      difficulty: 'Entry',
      question: `Tell me about a time you had to learn an unfamiliar technology under a deadline. How did you structure your learning and deliver the outcome?`,
      focusTopic: 'Adaptability & Ownership',
    },
  ];
}

export function evaluateInterviewAnswerRuleBased(
  question: InterviewQuestion,
  userAnswer: string,
  targetRole: string
): NonNullable<InterviewQuestion['evaluation']> {
  const words = userAnswer.trim().split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const matchedSkills = extractSkillsFromText(userAnswer).technicalSkills;
  const hasMetrics = /(\d+%|\d+ms|\d+x|second|latency|throughput|users)/i.test(userAnswer);
  const hasStructure = /(first|second|because|therefore|trade-off|result|impact|tested)/i.test(userAnswer);

  let score = 40;
  if (wordCount >= 40) score += 18;
  else if (wordCount >= 20) score += 10;
  if (matchedSkills.length >= 2) score += 18;
  else if (matchedSkills.length === 1) score += 10;
  if (hasStructure) score += 12;
  if (hasMetrics) score += 12;
  score = Math.min(95, score);

  const strengths: string[] = [];
  const weaknesses: string[] = [];
  const improvements: string[] = [];

  if (wordCount >= 40) strengths.push('Provided a detailed explanation with sufficient context.');
  if (matchedSkills.length > 0) strengths.push(`Referenced concrete technologies (${matchedSkills.join(', ')}).`);
  if (hasStructure) strengths.push('Used clear reasoning and cause-and-effect structure.');
  if (strengths.length === 0) strengths.push('Addressed the prompt directly.');

  if (wordCount < 35) weaknesses.push('Response is relatively brief—interviewers look for concrete examples and depth.');
  if (!hasMetrics) weaknesses.push('Did not include measurable outcomes, constraints, or latency/scale numbers.');
  if (!hasStructure) weaknesses.push('Could better structure the answer (Context → Action/Design → Trade-off → Result).');

  improvements.push('State the problem constraints clearly before jumping into your solution.');
  improvements.push('Mention at least one trade-off or edge case you handled and how you tested it.');

  return {
    score,
    feedback: `Rule-Based Evaluation (Gemini AI Unavailable): Scored ${score}/100 based on response depth (${wordCount} words), technical specificity, structured reasoning, and measurable impact.`,
    strengths,
    weaknesses,
    improvements,
    exampleAnswer: `For a ${targetRole} ${question.category} question on ${question.focusTopic}: start with the core requirement, explain the concrete implementation or debugging steps taken, compare at least one alternative trade-off, and conclude with a verified metric or test outcome.`,
  };
}

export function chatWithCareerMentorRuleBased(
  message: string,
  profile: UserProfile | null,
  resume: { evaluation: ResumeEvaluation; extracted: ExtractedResumeData } | null,
  aiErrorReason: string
): string {
  const lower = message.toLowerCase();
  const targetRole = profile?.targetRole || 'your target role';
  const resumeScore = resume ? `${resume.evaluation.overallScore}/100` : 'not yet uploaded';
  const skills = resume?.extracted.technicalSkills || profile?.technicalSkills || [];

  const tips: string[] = [];
  if (lower.includes('resume') || lower.includes('project') || lower.includes('cv')) {
    tips.push(
      `Your latest saved resume score is ${resumeScore}. Focus on adding quantified outcomes (%) to project bullets and verifying every extracted skill in the Resume Analyzer tab.`
    );
  }
  if (lower.includes('skill') || lower.includes('learn') || lower.includes('roadmap')) {
    const rec = recommendCareersRuleBased(profile, resume?.extracted || null, targetRole)[0];
    tips.push(
      `For ${targetRole}, your current matched skills include ${skills.slice(0, 5).join(', ') || 'none listed yet'}. Top missing requirements to prioritize next: ${rec?.missingSkills.slice(0, 4).join(', ') || 'check Skill Gap Analysis'}.`
    );
  }
  if (lower.includes('interview')) {
    tips.push(
      `Use the Interview Prep tab to practice Technical, Project, Coding, Scenario, and HR prompts tailored to ${targetRole} using STAR and trade-off reasoning.`
    );
  }
  if (tips.length === 0) {
    tips.push(
      `Based on your saved profile (Target Role: ${targetRole}, Resume Score: ${resumeScore}), you can use the Resume Analyzer, Skill Gap Analysis, JD Matcher, and 30/60/90-Day Roadmap modules locally right now.`
    );
  }

  return `[Rule-Based Career Guidance — Gemini AI Temporarily Unavailable]\n${aiErrorReason}\n\n${tips.join('\n\n')}`;
}
