export interface UserAccount {
  id: string;
  email: string;
  fullName: string;
  createdAt: string;
}

export interface UserProfile {
  userId: string;
  fullName: string;
  education: string;
  degree: string;
  specialization: string;
  graduationYear: string;
  experienceLevel: 'Student' | 'Fresher' | '0-2 Years' | '2-5 Years' | '5+ Years' | string;
  technicalSkills: string[];
  preferredDomain: string;
  preferredLocation: string;
  careerInterests: string[];
  targetRole: string;
  updatedAt: string;
}

export interface ResumeContactInfo {
  fullName: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  github: string;
  portfolio: string;
}

export interface ResumeEducationItem {
  institution: string;
  degree: string;
  fieldOfStudy: string;
  startDate: string;
  endDate: string;
  graduationYear?: string;
  gpaOrScore: string;
}

export interface ResumeExperienceItem {
  title: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string;
  highlights: string[];
}

export interface ResumeProjectItem {
  name: string;
  role: string;
  technologies: string[];
  description: string;
  impact: string;
}

export interface ExtractedResumeData {
  personalContact: ResumeContactInfo;
  professionalSummary: string;
  education: ResumeEducationItem[];
  technicalSkills: string[];
  softSkills: string[];
  workExperience: ResumeExperienceItem[];
  internships: ResumeExperienceItem[];
  projects: ResumeProjectItem[];
  certifications: string[];
  achievements: string[];
}

export interface CategoryScore {
  key: string;
  label: string;
  score: number;
  maxScore: number;
  rationale: string;
}

export type AnalysisEngine = 'gemini-ai' | 'rule-based-fallback';

export interface AnalysisMeta {
  engine: AnalysisEngine;
  engineLabel: string;
  aiErrorReason?: string;
}

export interface ResumeEvaluation {
  overallScore: number;
  disclaimer: string;
  categories: CategoryScore[];
  strengths: string[];
  weaknesses: string[];
  missingInformation: string[];
  suggestions: string[];
  analysisMeta?: AnalysisMeta;
}

export interface CategorizedSkills {
  programmingLanguages: string[];
  frameworks: string[];
  databases: string[];
  cloudTechnologies: string[];
  aiMlTechnologies: string[];
  developmentTools: string[];
}

export interface ResumeSkillGapSummary {
  targetRole: string;
  readinessScore: number;
  existingSkills: SkillGapItem[];
  improvingSkills: SkillGapItem[];
  missingSkills: SkillGapItem[];
  learningPriorities: string[];
  nextSteps: string[];
}

export interface ResumeRecord {
  id: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  createdAt: string;
  extracted: ExtractedResumeData;
  evaluation: ResumeEvaluation;
  analysisMeta?: AnalysisMeta;
  updatedAt: string;
  analysisMode?: 'gemini' | 'rule_based';
  analysisStatus?: 'success';
  resumeScore?: number;
  extractedInformation?: ExtractedResumeData;
  skills?: string[];
  categorizedSkills?: CategorizedSkills;
  strengths?: string[];
  weaknesses?: string[];
  improvements?: string[];
  careerRecommendations?: CareerRoleRecommendation[];
  skillGaps?: ResumeSkillGapSummary;
}

export interface JobMatchResult {
  id: string;
  resumeId: string;
  jobTitle: string;
  company: string;
  jdText: string;
  matchPercentage: number;
  weightedBreakdown: {
    skillOverlapScore: number;
    keywordAlignmentScore: number;
    experienceFitScore: number;
    overallExplanation: string;
  };
  matchingSkills: string[];
  missingSkills: string[];
  relevantExperience: string[];
  missingKeywords: string[];
  recommendations: string[];
  analysisMeta?: AnalysisMeta;
  createdAt: string;
}

export interface CareerRoleRecommendation {
  roleName: string;
  fitScore: number;
  description: string;
  whySuitable: string;
  matchingSkills: string[];
  missingSkills: string[];
  requiredTechnologies: string[];
  entryLevelExpectations: string;
  suggestedProjects: string[];
  learningResources: { title: string; provider: string; url: string }[];
  nextSteps: string[];
}

export interface SkillGapItem {
  skill: string;
  currentLevel: number;
  targetLevel: number;
  priority: 'High' | 'Medium' | 'Low';
  rationale: string;
}

export interface SkillGapAnalysis {
  targetRole: string;
  readinessScore: number;
  summary: string;
  strongSkills: SkillGapItem[];
  improvingSkills: SkillGapItem[];
  missingSkills: SkillGapItem[];
  analysisMeta?: AnalysisMeta;
  updatedAt: string;
}

export interface RoadmapTask {
  id: string;
  dayLabel: string;
  title: string;
  topic: string;
  practiceProblem: string;
  resourceTitle: string;
  resourceUrl: string;
  completed: boolean;
}

export interface RoadmapWeek {
  weekNumber: number;
  title: string;
  objective: string;
  miniProject: string;
  milestoneAssessment: string;
  tasks: RoadmapTask[];
}

export interface LearningRoadmap {
  id: string;
  targetRole: string;
  durationDays: 30 | 60 | 90;
  overview: string;
  weeks: RoadmapWeek[];
  analysisMeta?: AnalysisMeta;
  updatedAt: string;
}

export interface JobListing {
  id: string;
  title: string;
  company: string;
  requiredSkills: string[];
  experienceLevel: string;
  location: string;
  jobType: 'Internship' | 'Full-time' | 'Remote' | 'Contract' | string;
  isFresherFriendly: boolean;
  salary: string | null;
  applicationDeadline: string | null;
  applicationUrl: string;
  description: string;
  sourceLabel: string;
  isDemoData: boolean;
  matchScore?: number;
  matchingSkills?: string[];
  missingSkills?: string[];
}

export interface InterviewQuestion {
  id: string;
  category: 'Technical' | 'HR' | 'Project' | 'Coding' | 'Scenario';
  difficulty: 'Entry' | 'Intermediate' | 'Advanced';
  question: string;
  focusTopic: string;
  userAnswer?: string;
  evaluation?: {
    score: number;
    feedback: string;
    strengths: string[];
    weaknesses: string[];
    improvements: string[];
    exampleAnswer: string;
  };
}

export interface InterviewSession {
  id: string;
  targetRole: string;
  focusArea: string;
  questions: InterviewQuestion[];
  analysisMeta?: AnalysisMeta;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  analysisMeta?: AnalysisMeta;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  action: string;
  detail: string;
  createdAt: string;
}
