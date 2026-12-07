import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import type {
  CareerRoleRecommendation,
  ChatMessage,
  ExtractedResumeData,
  InterviewQuestion,
  JobMatchResult,
  LearningRoadmap,
  ResumeEvaluation,
  SkillGapAnalysis,
  UserProfile,
} from '../shared/types.ts';

export const GEMINI_MODEL = process.env.GEMINI_MODEL?.trim() || 'gemini-4-hydrogen';
const GEMINI_TIMEOUT_MS = Math.max(5000, Number(process.env.GEMINI_TIMEOUT_MS) || 25000);

export function isGeminiConfigured(): boolean {
  const apiKey = process.env.GEMINI_API_KEY;
  return Boolean(apiKey && apiKey.trim() && apiKey !== 'MY_GEMINI_API_KEY');
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim() || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractStatus(err: unknown): number | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const anyErr = err as { status?: unknown; code?: unknown; response?: { status?: unknown } };
  if (typeof anyErr.status === 'number') return anyErr.status;
  if (typeof anyErr.code === 'number') return anyErr.code;
  if (typeof anyErr.response?.status === 'number') return anyErr.response.status;
  return undefined;
}

export function classifyGeminiError(err: unknown): {
  code: string;
  status?: number;
  friendlyMessage: string;
} {
  const rawMsg = err instanceof Error ? err.message : String(err);
  const upperMsg = rawMsg.toUpperCase();
  const status = extractStatus(err);

  if (
    status === 403 ||
    upperMsg.includes('PERMISSION_DENIED') ||
    upperMsg.includes('ACCESS_TOKEN_SCOPE_INSUFFICIENT') ||
    upperMsg.includes('FREE TIER') ||
    /\b403\b/.test(rawMsg)
  ) {
    return {
      code: 'PERMISSION_DENIED',
      status: 403,
      friendlyMessage:
        'Your resume was analyzed using our rule-based engine because AI analysis is temporarily unavailable (Gemini API returned 403 Permission Denied / tier unavailable).',
    };
  }

  if (
    status === 400 ||
    status === 401 ||
    upperMsg.includes('API_KEY_INVALID') ||
    upperMsg.includes('UNAUTHENTICATED') ||
    rawMsg.includes('not configured')
  ) {
    return {
      code: 'API_KEY_INVALID',
      status: status || 400,
      friendlyMessage:
        'Your resume was analyzed using our rule-based engine because AI analysis is unavailable (Gemini API key missing or invalid in Settings > Secrets).',
    };
  }

  if (status === 404 || upperMsg.includes('NOT_FOUND')) {
    return {
      code: 'MODEL_NOT_FOUND',
      status: 404,
      friendlyMessage:
        'Your resume was analyzed using our rule-based engine because the configured AI model was unavailable.',
    };
  }

  if (status === 429 || upperMsg.includes('RESOURCE_EXHAUSTED') || /\b429\b/.test(rawMsg)) {
    return {
      code: 'RESOURCE_EXHAUSTED',
      status: 429,
      friendlyMessage:
        'Your resume was analyzed using our rule-based engine because AI analysis reached its rate limit (429).',
    };
  }

  if (
    upperMsg.includes('TIMEOUT') ||
    upperMsg.includes('TIMED OUT') ||
    upperMsg.includes('ETIMEDOUT') ||
    upperMsg.includes('ABORT')
  ) {
    return {
      code: 'NETWORK_TIMEOUT',
      status: 504,
      friendlyMessage:
        'Your resume was analyzed using our rule-based engine because the AI service request timed out.',
    };
  }

  if (status === 500 || status === 503 || /\b(500|503)\b/.test(rawMsg) || upperMsg.includes('UNAVAILABLE')) {
    return {
      code: status === 500 ? 'SERVER_ERROR' : 'SERVICE_UNAVAILABLE',
      status: status || 503,
      friendlyMessage:
        'Your resume was analyzed using our rule-based engine because the upstream AI service returned a temporary server error.',
    };
  }

  return {
    code: 'AI_UNAVAILABLE',
    status,
    friendlyMessage:
      'Your resume was analyzed using our rule-based engine because AI analysis is temporarily unavailable.',
  };
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs = GEMINI_TIMEOUT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`GEMINI_REQUEST_TIMEOUT after ${timeoutMs}ms`));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 1): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await withTimeout(fn());
    } catch (err) {
      lastError = err;
      const classified = classifyGeminiError(err);
      const rawMsg = err instanceof Error ? err.message : String(err);

      // Never retry permanent auth, billing, tier, missing-key, or invalid-model errors
      if (
        classified.code === 'PERMISSION_DENIED' ||
        classified.code === 'API_KEY_INVALID' ||
        classified.code === 'MODEL_NOT_FOUND'
      ) {
        throw err;
      }

      // Also avoid retrying quota/billing 429s that state limit 0 or free-tier restriction
      const isPermanentQuota =
        classified.code === 'RESOURCE_EXHAUSTED' &&
        /billing|free tier|quota.*0/i.test(rawMsg);
      if (isPermanentQuota) {
        throw err;
      }

      const isTransient =
        classified.code === 'SERVER_ERROR' ||
        classified.code === 'SERVICE_UNAVAILABLE' ||
        classified.code === 'RESOURCE_EXHAUSTED' ||
        classified.code === 'NETWORK_TIMEOUT';

      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 700 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

function safeJsonParse<T>(raw: string | undefined, fallbackMsg: string): T {
  if (!raw || !raw.trim()) {
    throw new Error(`${fallbackMsg}: empty response from AI model.`);
  }
  try {
    return JSON.parse(raw.trim()) as T;
  } catch {
    throw new Error(`${fallbackMsg}: invalid JSON structure returned by AI model.`);
  }
}

function asStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((item): item is string => typeof item === 'string')
    .map((s) => s.trim())
    .filter(Boolean);
}

export async function analyzeResumeWithGemini(
  extractedText: string,
  pdfBase64?: string
): Promise<{ extracted: ExtractedResumeData; evaluation: ResumeEvaluation }> {
  const ai = getAiClient();

  const promptText = `You are a meticulous, unbiased resume parser and career quality evaluator.
Analyze the provided resume strictly based on evidence present in the document.

CRITICAL INTEGRITY RULES:
1. NEVER invent, assume, or fabricate missing qualifications, companies, job titles, dates, projects, certifications, or achievements. If a section is absent, return an empty string "" or empty array [].
2. Avoid any bias or assumptions related to gender, age, ethnicity, religion, or protected attributes.
3. Evaluate the resume across 8 explicit categories, each scored out of 100, and compute a realistic overallScore out of 100 based on weighted evidence.
4. Be honest and constructive—do not inflate scores for sparse or vague resumes.

Resume plain text extracted:
"""
${extractedText.slice(0, 28000)}
"""`;

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  if (pdfBase64) {
    parts.push({
      inlineData: {
        mimeType: 'application/pdf',
        data: pdfBase64,
      },
    });
  }
  parts.push({ text: promptText });

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: { parts },
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            extracted: {
              type: Type.OBJECT,
              properties: {
                personalContact: {
                  type: Type.OBJECT,
                  properties: {
                    fullName: { type: Type.STRING },
                    email: { type: Type.STRING },
                    phone: { type: Type.STRING },
                    location: { type: Type.STRING },
                    linkedin: { type: Type.STRING },
                    github: { type: Type.STRING },
                    portfolio: { type: Type.STRING },
                  },
                },
                professionalSummary: { type: Type.STRING },
                education: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      institution: { type: Type.STRING },
                      degree: { type: Type.STRING },
                      fieldOfStudy: { type: Type.STRING },
                      startDate: { type: Type.STRING },
                      endDate: { type: Type.STRING },
                      gpaOrScore: { type: Type.STRING },
                    },
                  },
                },
                technicalSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                softSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                workExperience: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      company: { type: Type.STRING },
                      location: { type: Type.STRING },
                      startDate: { type: Type.STRING },
                      endDate: { type: Type.STRING },
                      highlights: { type: Type.ARRAY, items: { type: Type.STRING } },
                    },
                  },
                },
                internships: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      company: { type: Type.STRING },
                      location: { type: Type.STRING },
                      startDate: { type: Type.STRING },
                      endDate: { type: Type.STRING },
                      highlights: { type: Type.ARRAY, items: { type: Type.STRING } },
                    },
                  },
                },
                projects: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      role: { type: Type.STRING },
                      technologies: { type: Type.ARRAY, items: { type: Type.STRING } },
                      description: { type: Type.STRING },
                      impact: { type: Type.STRING },
                    },
                  },
                },
                certifications: { type: Type.ARRAY, items: { type: Type.STRING } },
                achievements: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
            },
            evaluation: {
              type: Type.OBJECT,
              properties: {
                overallScore: { type: Type.INTEGER },
                categories: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      key: { type: Type.STRING },
                      label: { type: Type.STRING },
                      score: { type: Type.INTEGER },
                      rationale: { type: Type.STRING },
                    },
                  },
                },
                strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
                weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
                missingInformation: { type: Type.ARRAY, items: { type: Type.STRING } },
                suggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
            },
          },
        },
      },
    })
  );

  const parsed = safeJsonParse<{
    extracted?: Partial<ExtractedResumeData>;
    evaluation?: Partial<Omit<ResumeEvaluation, 'disclaimer'>> & {
      categories?: Array<{ key?: string; label?: string; score?: number; rationale?: string }>;
    };
  }>(response.text, 'Resume analysis failed');

  if (!parsed || typeof parsed !== 'object' || !parsed.extracted || !parsed.evaluation) {
    throw new Error('Resume analysis validation failed: missing extracted or evaluation blocks.');
  }

  const normalizedCategories = Array.isArray(parsed.evaluation.categories)
    ? parsed.evaluation.categories.slice(0, 8).map((c, idx) => ({
        key: typeof c?.key === 'string' && c.key ? c.key : `category_${idx + 1}`,
        label: typeof c?.label === 'string' && c.label ? c.label : `Category ${idx + 1}`,
        score: Math.max(0, Math.min(100, Math.round(Number(c?.score) || 0))),
        maxScore: 100,
        rationale: typeof c?.rationale === 'string' ? c.rationale : '',
      }))
    : [];

  if (normalizedCategories.length === 0 && typeof parsed.evaluation.overallScore !== 'number') {
    throw new Error('Resume analysis validation failed: missing quality score breakdown.');
  }

  const computedOverall =
    normalizedCategories.length > 0
      ? Math.round(
          normalizedCategories.reduce((sum, c) => sum + c.score, 0) / normalizedCategories.length
        )
      : Math.max(0, Math.min(100, Math.round(Number(parsed.evaluation.overallScore) || 0)));

  const normalizedEducation = Array.isArray(parsed.extracted.education)
    ? parsed.extracted.education.map((edu) => ({
        institution: typeof edu?.institution === 'string' ? edu.institution : '',
        degree: typeof edu?.degree === 'string' ? edu.degree : '',
        fieldOfStudy: typeof edu?.fieldOfStudy === 'string' ? edu.fieldOfStudy : '',
        startDate: typeof edu?.startDate === 'string' ? edu.startDate : '',
        endDate: typeof edu?.endDate === 'string' ? edu.endDate : '',
        graduationYear: typeof edu?.endDate === 'string' ? edu.endDate : '',
        gpaOrScore: typeof edu?.gpaOrScore === 'string' ? edu.gpaOrScore : '',
      }))
    : [];

  return {
    extracted: {
      personalContact: {
        fullName: typeof parsed.extracted.personalContact?.fullName === 'string' ? parsed.extracted.personalContact.fullName : '',
        email: typeof parsed.extracted.personalContact?.email === 'string' ? parsed.extracted.personalContact.email : '',
        phone: typeof parsed.extracted.personalContact?.phone === 'string' ? parsed.extracted.personalContact.phone : '',
        location: typeof parsed.extracted.personalContact?.location === 'string' ? parsed.extracted.personalContact.location : '',
        linkedin: typeof parsed.extracted.personalContact?.linkedin === 'string' ? parsed.extracted.personalContact.linkedin : '',
        github: typeof parsed.extracted.personalContact?.github === 'string' ? parsed.extracted.personalContact.github : '',
        portfolio: typeof parsed.extracted.personalContact?.portfolio === 'string' ? parsed.extracted.personalContact.portfolio : '',
      },
      professionalSummary:
        typeof parsed.extracted.professionalSummary === 'string'
          ? parsed.extracted.professionalSummary
          : '',
      education: normalizedEducation,
      technicalSkills: asStringArray(parsed.extracted.technicalSkills),
      softSkills: asStringArray(parsed.extracted.softSkills),
      workExperience: Array.isArray(parsed.extracted.workExperience)
        ? parsed.extracted.workExperience.map((w) => ({
            title: typeof w?.title === 'string' ? w.title : '',
            company: typeof w?.company === 'string' ? w.company : '',
            location: typeof w?.location === 'string' ? w.location : '',
            startDate: typeof w?.startDate === 'string' ? w.startDate : '',
            endDate: typeof w?.endDate === 'string' ? w.endDate : '',
            highlights: asStringArray(w?.highlights),
          }))
        : [],
      internships: Array.isArray(parsed.extracted.internships)
        ? parsed.extracted.internships.map((w) => ({
            title: typeof w?.title === 'string' ? w.title : '',
            company: typeof w?.company === 'string' ? w.company : '',
            location: typeof w?.location === 'string' ? w.location : '',
            startDate: typeof w?.startDate === 'string' ? w.startDate : '',
            endDate: typeof w?.endDate === 'string' ? w.endDate : '',
            highlights: asStringArray(w?.highlights),
          }))
        : [],
      projects: Array.isArray(parsed.extracted.projects)
        ? parsed.extracted.projects.map((p) => ({
            name: typeof p?.name === 'string' ? p.name : '',
            role: typeof p?.role === 'string' ? p.role : '',
            technologies: asStringArray(p?.technologies),
            description: typeof p?.description === 'string' ? p.description : '',
            impact: typeof p?.impact === 'string' ? p.impact : '',
          }))
        : [],
      certifications: asStringArray(parsed.extracted.certifications),
      achievements: asStringArray(parsed.extracted.achievements),
    },
    evaluation: {
      overallScore: computedOverall,
      disclaimer:
        'This is an estimated resume quality assessment based on structure, clarity, and completeness—not an actual employer ATS verdict or a guarantee of interview selection.',
      categories: normalizedCategories,
      strengths: asStringArray(parsed.evaluation.strengths),
      weaknesses: asStringArray(parsed.evaluation.weaknesses),
      missingInformation: asStringArray(parsed.evaluation.missingInformation),
      suggestions: asStringArray(parsed.evaluation.suggestions),
      analysisMeta: {
        engine: 'gemini-ai',
        engineLabel: 'Gemini AI Analysis',
      },
    },
  };
}

export async function matchJobDescriptionWithGemini(
  resume: ExtractedResumeData,
  jdText: string,
  jobTitle: string,
  company: string
): Promise<Omit<JobMatchResult, 'id' | 'resumeId' | 'jobTitle' | 'company' | 'jdText' | 'createdAt'>> {
  const ai = getAiClient();

  const prompt = `Compare the candidate's structured resume data against the target job description.
Perform an objective, transparent evaluation. Do NOT artificially inflate match percentages.
Only list skills as "matchingSkills" if they are genuinely evidenced in the resume data.

Candidate Resume Data:
${JSON.stringify(resume).slice(0, 14000)}

Target Role: ${jobTitle || 'Unspecified Role'} at ${company || 'Target Company'}
Job Description:
"""
${jdText.slice(0, 12000)}
"""

Return weighted scores out of 100 for:
- skillOverlapScore (weight 50%)
- keywordAlignmentScore (weight 25%)
- experienceFitScore (weight 25%)
And calculate matchPercentage honestly from these weights.`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            skillOverlapScore: { type: Type.INTEGER },
            keywordAlignmentScore: { type: Type.INTEGER },
            experienceFitScore: { type: Type.INTEGER },
            overallExplanation: { type: Type.STRING },
            matchingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            missingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            relevantExperience: { type: Type.ARRAY, items: { type: Type.STRING } },
            missingKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
            recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
        },
      },
    })
  );

  const parsed = safeJsonParse<{
    skillOverlapScore: number;
    keywordAlignmentScore: number;
    experienceFitScore: number;
    overallExplanation: string;
    matchingSkills: string[];
    missingSkills: string[];
    relevantExperience: string[];
    missingKeywords: string[];
    recommendations: string[];
  }>(response.text, 'Job description matching failed');

  const skillScore = Math.max(0, Math.min(100, Math.round(parsed.skillOverlapScore || 0)));
  const kwScore = Math.max(0, Math.min(100, Math.round(parsed.keywordAlignmentScore || 0)));
  const expScore = Math.max(0, Math.min(100, Math.round(parsed.experienceFitScore || 0)));
  const weightedMatch = Math.round(skillScore * 0.5 + kwScore * 0.25 + expScore * 0.25);

  return {
    matchPercentage: weightedMatch,
    weightedBreakdown: {
      skillOverlapScore: skillScore,
      keywordAlignmentScore: kwScore,
      experienceFitScore: expScore,
      overallExplanation: parsed.overallExplanation || '',
    },
    matchingSkills: parsed.matchingSkills || [],
    missingSkills: parsed.missingSkills || [],
    relevantExperience: parsed.relevantExperience || [],
    missingKeywords: parsed.missingKeywords || [],
    recommendations: parsed.recommendations || [],
  };
}

export async function generateCareerRecommendationsWithGemini(
  profile: UserProfile | null,
  resume: ExtractedResumeData | null,
  targetRole?: string
): Promise<CareerRoleRecommendation[]> {
  const ai = getAiClient();

  const prompt = `Recommend 5 realistic, well-reasoned technology career paths for this candidate based strictly on their profile and resume evidence.
Consider roles such as: AI Engineer, Machine Learning Engineer, Data Scientist, Data Analyst, Python Developer, Java Developer, Backend Developer, Full Stack Developer, Cloud Engineer, Cybersecurity Analyst, or closely aligned specializations.
If the user specified a target role ("${targetRole || profile?.targetRole || ''}"), include and evaluate it alongside strong alternatives.

RULES:
- Never claim or imply any guarantee of hiring or job placement.
- Only cite real, canonical top-level educational platforms or official documentation URLs (e.g., https://docs.python.org, https://react.dev, https://www.freecodecamp.org, https://www.geeksforgeeks.org, https://leetcode.com, https://roadmap.sh, https://scikit-learn.org, https://pytorch.org, https://learn.microsoft.com, https://cloud.google.com/docs). NEVER invent deep fake URLs.
- Be accurate about matchingSkills vs missingSkills based on actual candidate evidence.

User Profile:
${JSON.stringify(profile || {})}

Resume Summary & Skills:
${JSON.stringify(
  resume
    ? {
        education: resume.education,
        technicalSkills: resume.technicalSkills,
        projects: resume.projects,
        workExperience: resume.workExperience,
        internships: resume.internships,
      }
    : { note: 'No resume uploaded yet; base recommendations on profile data.' }
)}`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              roleName: { type: Type.STRING },
              fitScore: { type: Type.INTEGER },
              description: { type: Type.STRING },
              whySuitable: { type: Type.STRING },
              matchingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
              missingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
              requiredTechnologies: { type: Type.ARRAY, items: { type: Type.STRING } },
              entryLevelExpectations: { type: Type.STRING },
              suggestedProjects: { type: Type.ARRAY, items: { type: Type.STRING } },
              learningResources: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    provider: { type: Type.STRING },
                    url: { type: Type.STRING },
                  },
                },
              },
              nextSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
          },
        },
      },
    })
  );

  const parsed = safeJsonParse<CareerRoleRecommendation[]>(
    response.text,
    'Career recommendation generation failed'
  );
  return (parsed || []).slice(0, 6).map((r) => ({
    ...r,
    fitScore: Math.max(0, Math.min(100, Math.round(r.fitScore || 0))),
  }));
}

export async function analyzeSkillGapWithGemini(
  profile: UserProfile | null,
  resume: ExtractedResumeData | null,
  targetRole: string
): Promise<Omit<SkillGapAnalysis, 'updatedAt'>> {
  const ai = getAiClient();

  const prompt = `Conduct a structured Skill Gap Analysis comparing this candidate's current evidenced skills against industry expectations for: "${targetRole}".

Categorize skills into three distinct groups:
1. strongSkills (skills clearly evidenced in profile/resume that meet target role needs; currentLevel 70-95, targetLevel 80-95)
2. improvingSkills (foundational or adjacent skills needing deeper practice; currentLevel 35-65, targetLevel 80-90)
3. missingSkills (required skills not yet evidenced; currentLevel 0-20, targetLevel 70-90, prioritized as High, Medium, or Low importance)

Candidate Profile:
${JSON.stringify(profile || {})}

Candidate Resume:
${JSON.stringify(
  resume
    ? {
        technicalSkills: resume.technicalSkills,
        projects: resume.projects,
        workExperience: resume.workExperience,
        internships: resume.internships,
        certifications: resume.certifications,
      }
    : {}
)}`;

  const skillItemSchema = {
    type: Type.OBJECT,
    properties: {
      skill: { type: Type.STRING },
      currentLevel: { type: Type.INTEGER },
      targetLevel: { type: Type.INTEGER },
      priority: { type: Type.STRING },
      rationale: { type: Type.STRING },
    },
  };

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            targetRole: { type: Type.STRING },
            readinessScore: { type: Type.INTEGER },
            summary: { type: Type.STRING },
            strongSkills: { type: Type.ARRAY, items: skillItemSchema },
            improvingSkills: { type: Type.ARRAY, items: skillItemSchema },
            missingSkills: { type: Type.ARRAY, items: skillItemSchema },
          },
        },
      },
    })
  );

  const parsed = safeJsonParse<Omit<SkillGapAnalysis, 'updatedAt'>>(
    response.text,
    'Skill gap analysis failed'
  );

  const normalizePriority = (p: string): 'High' | 'Medium' | 'Low' =>
    p === 'High' || p === 'Medium' || p === 'Low' ? p : 'Medium';

  return {
    targetRole: parsed.targetRole || targetRole,
    readinessScore: Math.max(0, Math.min(100, Math.round(parsed.readinessScore || 0))),
    summary: parsed.summary || '',
    strongSkills: (parsed.strongSkills || []).map((s) => ({
      ...s,
      priority: normalizePriority(s.priority),
      currentLevel: Math.max(0, Math.min(100, Math.round(s.currentLevel || 75))),
      targetLevel: Math.max(0, Math.min(100, Math.round(s.targetLevel || 85))),
    })),
    improvingSkills: (parsed.improvingSkills || []).map((s) => ({
      ...s,
      priority: normalizePriority(s.priority),
      currentLevel: Math.max(0, Math.min(100, Math.round(s.currentLevel || 45))),
      targetLevel: Math.max(0, Math.min(100, Math.round(s.targetLevel || 85))),
    })),
    missingSkills: (parsed.missingSkills || []).map((s) => ({
      ...s,
      priority: normalizePriority(s.priority),
      currentLevel: Math.max(0, Math.min(100, Math.round(s.currentLevel || 10))),
      targetLevel: Math.max(0, Math.min(100, Math.round(s.targetLevel || 80))),
    })),
  };
}

export async function generateLearningRoadmapWithGemini(
  profile: UserProfile | null,
  resume: ExtractedResumeData | null,
  targetRole: string,
  durationDays: 30 | 60 | 90
): Promise<Omit<LearningRoadmap, 'id' | 'updatedAt'>> {
  const ai = getAiClient();

  const weekCount = durationDays === 30 ? 4 : durationDays === 60 ? 6 : 8;

  const prompt = `Create a practical, personalized ${durationDays}-day learning roadmap for a candidate aiming for the role: "${targetRole}".
Organize the plan into ${weekCount} structured milestone weeks/phases covering the ${durationDays} days.
Each week must include:
- weekNumber, title, objective, miniProject, milestoneAssessment
- 3 to 4 actionable daily/module tasks with dayLabel (e.g. "Days 1-2"), title, topic, practiceProblem, resourceTitle, and resourceUrl.

CRITICAL RESOURCE URL RULE:
Only use real, stable, legitimate top-level or canonical learning URLs such as:
- https://roadmap.sh
- https://www.freecodecamp.org
- https://www.geeksforgeeks.org
- https://leetcode.com/problemset/
- https://docs.python.org/3/
- https://react.dev/learn
- https://developer.mozilla.org/en-US/docs/Web
- https://scikit-learn.org/stable/user_guide.html
- https://pytorch.org/tutorials/
- https://learn.microsoft.com/en-us/training/
- https://cloud.google.com/learn
NEVER invent unverified blog URLs or fake deep paths.

Candidate context:
Experience: ${profile?.experienceLevel || 'Student / Fresher'}
Current skills: ${[...(profile?.technicalSkills || []), ...(resume?.technicalSkills || [])].join(', ') || 'Foundational programming'}`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            overview: { type: Type.STRING },
            weeks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  weekNumber: { type: Type.INTEGER },
                  title: { type: Type.STRING },
                  objective: { type: Type.STRING },
                  miniProject: { type: Type.STRING },
                  milestoneAssessment: { type: Type.STRING },
                  tasks: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        dayLabel: { type: Type.STRING },
                        title: { type: Type.STRING },
                        topic: { type: Type.STRING },
                        practiceProblem: { type: Type.STRING },
                        resourceTitle: { type: Type.STRING },
                        resourceUrl: { type: Type.STRING },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    })
  );

  const parsed = safeJsonParse<{
    overview: string;
    weeks: Array<{
      weekNumber: number;
      title: string;
      objective: string;
      miniProject: string;
      milestoneAssessment: string;
      tasks: Array<{
        dayLabel: string;
        title: string;
        topic: string;
        practiceProblem: string;
        resourceTitle: string;
        resourceUrl: string;
      }>;
    }>;
  }>(response.text, 'Learning roadmap generation failed');

  return {
    targetRole,
    durationDays,
    overview: parsed.overview || '',
    weeks: (parsed.weeks || []).map((w, wi) => ({
      weekNumber: w.weekNumber || wi + 1,
      title: w.title || `Phase ${wi + 1}`,
      objective: w.objective || '',
      miniProject: w.miniProject || '',
      milestoneAssessment: w.milestoneAssessment || '',
      tasks: (w.tasks || []).map((t, ti) => ({
        id: `w${wi + 1}-t${ti + 1}-${crypto.randomUUID().slice(0, 6)}`,
        dayLabel: t.dayLabel || `Day ${ti + 1}`,
        title: t.title || 'Learning Task',
        topic: t.topic || '',
        practiceProblem: t.practiceProblem || '',
        resourceTitle: t.resourceTitle || 'Official Documentation',
        resourceUrl: t.resourceUrl?.startsWith('https://') ? t.resourceUrl : 'https://roadmap.sh',
        completed: false,
      })),
    })),
  };
}

export async function generateInterviewQuestionsWithGemini(
  profile: UserProfile | null,
  resume: ExtractedResumeData | null,
  targetRole: string,
  focusArea: string
): Promise<InterviewQuestion[]> {
  const ai = getAiClient();

  const prompt = `Generate 5 realistic, tailored interview questions for a candidate targeting "${targetRole}" (Focus: ${focusArea}).
Include one question each from these categories:
1. Technical
2. Project (reference the candidate's actual projects if provided, otherwise ask about a role-relevant system/project)
3. Coding
4. Scenario
5. HR

Tailor difficulty to experience level: "${profile?.experienceLevel || 'Fresher'}".
Candidate projects: ${JSON.stringify(resume?.projects || [])}
Candidate skills: ${[...(profile?.technicalSkills || []), ...(resume?.technicalSkills || [])].join(', ')}`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              category: { type: Type.STRING },
              difficulty: { type: Type.STRING },
              question: { type: Type.STRING },
              focusTopic: { type: Type.STRING },
            },
          },
        },
      },
    })
  );

  const parsed = safeJsonParse<
    Array<{ category: string; difficulty: string; question: string; focusTopic: string }>
  >(response.text, 'Interview question generation failed');

  const validCats = new Set(['Technical', 'HR', 'Project', 'Coding', 'Scenario']);
  const validDiffs = new Set(['Entry', 'Intermediate', 'Advanced']);

  return (parsed || []).slice(0, 6).map((q, idx) => ({
    id: `q-${idx + 1}-${Date.now().toString(36)}`,
    category: (validCats.has(q.category) ? q.category : 'Technical') as InterviewQuestion['category'],
    difficulty: (validDiffs.has(q.difficulty)
      ? q.difficulty
      : 'Intermediate') as InterviewQuestion['difficulty'],
    question: q.question,
    focusTopic: q.focusTopic || targetRole,
  }));
}

export async function evaluateInterviewAnswerWithGemini(
  question: InterviewQuestion,
  userAnswer: string,
  targetRole: string
): Promise<NonNullable<InterviewQuestion['evaluation']>> {
  const ai = getAiClient();

  const prompt = `Evaluate this interview answer objectively for the target role "${targetRole}".
Question (${question.category} - ${question.difficulty}): "${question.question}"
Candidate Answer:
"""
${userAnswer.slice(0, 6000)}
"""

Provide an honest score out of 100, concise constructive feedback, specific strengths, weaknesses, actionable improvements, and a clear, concise example answer.`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.INTEGER },
            feedback: { type: Type.STRING },
            strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
            weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
            improvements: { type: Type.ARRAY, items: { type: Type.STRING } },
            exampleAnswer: { type: Type.STRING },
          },
        },
      },
    })
  );

  const parsed = safeJsonParse<NonNullable<InterviewQuestion['evaluation']>>(
    response.text,
    'Answer evaluation failed'
  );

  return {
    score: Math.max(0, Math.min(100, Math.round(parsed.score || 0))),
    feedback: parsed.feedback || '',
    strengths: parsed.strengths || [],
    weaknesses: parsed.weaknesses || [],
    improvements: parsed.improvements || [],
    exampleAnswer: parsed.exampleAnswer || '',
  };
}

export async function chatWithCareerMentorGemini(
  history: ChatMessage[],
  message: string,
  contextSummary: string | null
): Promise<string> {
  const ai = getAiClient();

  const systemInstruction = `You are Career Mentor, an expert, empathetic, and practical AI career advisor inside CareerCompass AI.
You help college students, freshers, and professionals with:
- Career selection and transitions
- Resume improvement
- Technical skill development and learning resources
- Job search and interview preparation

Guidelines:
- Be concise, structured, and actionable.
- Never fabricate job openings, salary guarantees, or fake resource URLs.
- Avoid any bias regarding gender, age, background, or protected attributes.
${contextSummary ? `\nUser Authorized Context:\n${contextSummary}` : '\nUser chose not to share saved profile/resume context in this message.'}`;

  const recentHistory = history.slice(-10).map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));

  const chat = ai.chats.create({
    model: GEMINI_MODEL,
    history: recentHistory,
    config: {
      systemInstruction,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const response = await withRetry(() => chat.sendMessage({ message }));
  return response.text?.trim() || 'I could not generate a response right now. Please try again.';
}
