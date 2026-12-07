import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import mammoth from 'mammoth';
import multer from 'multer';
import { PDFParse } from 'pdf-parse';
import { createServer as createViteServer } from 'vite';
import type {
  AnalysisMeta,
  CareerRoleRecommendation,
  CategorizedSkills,
  ExtractedResumeData,
  JobMatchResult,
  LearningRoadmap,
  ResumeEvaluation,
  ResumeRecord,
  ResumeSkillGapSummary,
  SkillGapAnalysis,
  UserProfile,
} from './shared/types.ts';
import {
  aiRateLimiter,
  hashPassword,
  requireAuth,
  signSessionToken,
  verifyPassword,
} from './server/auth.ts';
import { db, logActivity } from './server/db.ts';
import {
  analyzeResumeWithGemini,
  analyzeSkillGapWithGemini,
  chatWithCareerMentorGemini,
  classifyGeminiError,
  evaluateInterviewAnswerWithGemini,
  generateCareerRecommendationsWithGemini,
  generateInterviewQuestionsWithGemini,
  generateLearningRoadmapWithGemini,
  isGeminiConfigured,
  matchJobDescriptionWithGemini,
} from './server/gemini.ts';
import { discoverJobs } from './server/jobsProvider.ts';
import {
  analyzeSkillGapRuleBased,
  buildResumeSkillGapSummary,
  categorizeTechnicalSkills,
  chatWithCareerMentorRuleBased,
  evaluateInterviewAnswerRuleBased,
  evaluateResumeRuleBased,
  extractResumeRuleBased,
  generateInterviewQuestionsRuleBased,
  generateRoadmapRuleBased,
  matchJobDescriptionRuleBased,
  recommendCareersRuleBased,
} from './server/ruleBasedAnalyzer.ts';

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '2mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

function getUserProfile(userId: string): UserProfile | null {
  const row = db
    .prepare('SELECT * FROM user_profiles WHERE user_id = ?')
    .get(userId) as Record<string, string> | undefined;
  if (!row) return null;
  return {
    userId: row.user_id,
    fullName: row.full_name,
    education: row.education,
    degree: row.degree,
    specialization: row.specialization,
    graduationYear: row.graduation_year,
    experienceLevel: row.experience_level,
    technicalSkills: safeParseArray(row.technical_skills),
    preferredDomain: row.preferred_domain,
    preferredLocation: row.preferred_location,
    careerInterests: safeParseArray(row.career_interests),
    targetRole: row.target_role || 'Full Stack Developer',
    updatedAt: row.updated_at,
  };
}

function getLatestResumeAnalysis(userId: string): {
  resumeId: string;
  extracted: ExtractedResumeData;
  evaluation: ResumeEvaluation;
} | null {
  const row = db
    .prepare(
      `SELECT ra.resume_id, ra.extracted_json, ra.evaluation_json
       FROM resume_analyses ra
       JOIN resumes r ON r.id = ra.resume_id
       WHERE ra.user_id = ?
       ORDER BY r.created_at DESC
       LIMIT 1`
    )
    .get(userId) as
    | { resume_id: string; extracted_json: string; evaluation_json: string }
    | undefined;
  if (!row) return null;
  return {
    resumeId: row.resume_id,
    extracted: JSON.parse(row.extracted_json) as ExtractedResumeData,
    evaluation: JSON.parse(row.evaluation_json) as ResumeEvaluation,
  };
}

function safeParseArray(val: string | undefined): string[] {
  if (!val) return [];
  try {
    const parsed = JSON.parse(val);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

interface StoredUnifiedExtras {
  categorizedSkills: CategorizedSkills;
  careerRecommendations: CareerRoleRecommendation[];
  skillGaps: ResumeSkillGapSummary;
}

function buildUnifiedResumeRecord(params: {
  id: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  createdAt: string;
  updatedAt: string;
  extracted: ExtractedResumeData;
  evaluation: ResumeEvaluation;
  analysisMeta: AnalysisMeta;
  extras: StoredUnifiedExtras;
}): ResumeRecord {
  const {
    id,
    fileName,
    fileType,
    fileSize,
    createdAt,
    updatedAt,
    extracted,
    evaluation,
    analysisMeta,
    extras,
  } = params;
  const analysisMode: 'gemini' | 'rule_based' =
    analysisMeta.engine === 'gemini-ai' ? 'gemini' : 'rule_based';

  return {
    id,
    fileName,
    fileType,
    fileSize,
    createdAt,
    extracted,
    evaluation,
    analysisMeta,
    updatedAt,
    analysisMode,
    analysisStatus: 'success',
    resumeScore: evaluation.overallScore,
    extractedInformation: extracted,
    skills: extracted.technicalSkills,
    categorizedSkills: extras.categorizedSkills,
    strengths: evaluation.strengths,
    weaknesses: evaluation.weaknesses,
    improvements: evaluation.suggestions,
    careerRecommendations: extras.careerRecommendations,
    skillGaps: extras.skillGaps,
  };
}

// ============================================================================
// Health & Configuration Status
// ============================================================================
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
    liveJobsConfigured: Boolean(process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY),
    googleOAuthConfigured: Boolean(process.env.GOOGLE_CLIENT_ID),
  });
});

// ============================================================================
// Authentication & Account Routes
// ============================================================================
app.post('/api/auth/register', async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const fullName = String(req.body?.fullName || '').trim();

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }
    if (fullName.length < 2 || fullName.length > 100) {
      res.status(400).json({ error: 'Please provide your full name (2–100 characters).' });
      return;
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const userId = crypto.randomUUID();
    const now = new Date().toISOString();
    const passwordHash = await hashPassword(password);

    db.prepare(
      'INSERT INTO users (id, email, password_hash, full_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(userId, email, passwordHash, fullName, now, now);

    db.prepare(
      `INSERT INTO user_profiles (
        user_id, full_name, education, degree, specialization, graduation_year,
        experience_level, technical_skills, preferred_domain, preferred_location,
        career_interests, target_role, updated_at
      ) VALUES (?, ?, '', '', '', '', 'Student', '[]', '', '', '[]', 'Full Stack Developer', ?)`
    ).run(userId, fullName, now);

    logActivity(userId, 'Account Created', 'Registered CareerCompass AI account');

    const token = signSessionToken(userId, email);
    res.status(201).json({
      token,
      user: { id: userId, email, fullName, createdAt: now },
      profile: getUserProfile(userId),
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Failed to create account. Please try again.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const row = db
      .prepare('SELECT id, email, password_hash, full_name, created_at FROM users WHERE email = ?')
      .get(email) as
      | { id: string; email: string; password_hash: string; full_name: string; created_at: string }
      | undefined;

    if (!row || !(await verifyPassword(password, row.password_hash))) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signSessionToken(row.id, row.email);
    res.json({
      token,
      user: {
        id: row.id,
        email: row.email,
        fullName: row.full_name,
        createdAt: row.created_at,
      },
      profile: getUserProfile(row.id),
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Sign in failed. Please try again.' });
  }
});

app.post('/api/auth/forgot-password', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }

  const user = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as
    | { id: string }
    | undefined;

  if (user) {
    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = Date.now() + 1000 * 60 * 30;
    db.prepare(
      'INSERT OR REPLACE INTO password_resets (token_hash, user_id, expires_at, used) VALUES (?, ?, ?, 0)'
    ).run(tokenHash, user.id, expiresAt);
  }

  res.json({
    message:
      'If an account exists for that email, a password reset request has been logged. Note: outbound email delivery requires configuring an SMTP provider on the server; authenticated users can also update their password directly in Profile Settings.',
  });
});

app.post('/api/auth/reset-password', async (req, res) => {
  try {
    const token = String(req.body?.token || '').trim();
    const newPassword = String(req.body?.newPassword || '');
    if (!token || newPassword.length < 8) {
      res.status(400).json({ error: 'Valid reset token and new password (8+ chars) are required.' });
      return;
    }
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const resetRow = db
      .prepare('SELECT user_id, expires_at, used FROM password_resets WHERE token_hash = ?')
      .get(tokenHash) as { user_id: string; expires_at: number; used: number } | undefined;

    if (!resetRow || resetRow.used === 1 || Date.now() > resetRow.expires_at) {
      res.status(400).json({ error: 'Reset token is invalid or has expired.' });
      return;
    }

    const newHash = await hashPassword(newPassword);
    db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
      newHash,
      new Date().toISOString(),
      resetRow.user_id
    );
    db.prepare('UPDATE password_resets SET used = 1 WHERE token_hash = ?').run(tokenHash);
    res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ error: 'Unable to reset password.' });
  }
});

app.post('/api/auth/change-password', requireAuth, async (req, res) => {
  try {
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');
    if (newPassword.length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters long.' });
      return;
    }
    const row = db
      .prepare('SELECT password_hash FROM users WHERE id = ?')
      .get(req.user!.id) as { password_hash: string } | undefined;
    if (!row || !(await verifyPassword(currentPassword, row.password_hash))) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }
    const newHash = await hashPassword(newPassword);
    db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
      newHash,
      new Date().toISOString(),
      req.user!.id
    );
    logActivity(req.user!.id, 'Security Updated', 'Changed account password');
    res.json({ message: 'Password changed successfully.' });
  } catch (err) {
    console.error('Change password error:', err);
    res.status(500).json({ error: 'Failed to change password.' });
  }
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  const row = db
    .prepare('SELECT id, email, full_name, created_at FROM users WHERE id = ?')
    .get(req.user!.id) as
    | { id: string; email: string; full_name: string; created_at: string }
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  res.json({
    user: {
      id: row.id,
      email: row.email,
      fullName: row.full_name,
      createdAt: row.created_at,
    },
    profile: getUserProfile(row.id),
  });
});

app.delete('/api/account', requireAuth, (req, res) => {
  db.prepare('DELETE FROM users WHERE id = ?').run(req.user!.id);
  res.json({ message: 'Account and all associated records permanently deleted.' });
});

// ============================================================================
// Profile Routes
// ============================================================================
app.get('/api/profile', requireAuth, (req, res) => {
  const profile = getUserProfile(req.user!.id);
  res.json({ profile });
});

app.put('/api/profile', requireAuth, (req, res) => {
  try {
    const body = req.body || {};
    const fullName = String(body.fullName || req.user!.fullName).trim().slice(0, 100);
    const education = String(body.education || '').trim().slice(0, 150);
    const degree = String(body.degree || '').trim().slice(0, 150);
    const specialization = String(body.specialization || '').trim().slice(0, 150);
    const graduationYear = String(body.graduationYear || '').trim().slice(0, 20);
    const experienceLevel = String(body.experienceLevel || 'Student').trim().slice(0, 50);
    const technicalSkills = Array.isArray(body.technicalSkills)
      ? body.technicalSkills.map((s: unknown) => String(s).trim()).filter(Boolean).slice(0, 60)
      : [];
    const preferredDomain = String(body.preferredDomain || '').trim().slice(0, 120);
    const preferredLocation = String(body.preferredLocation || '').trim().slice(0, 120);
    const careerInterests = Array.isArray(body.careerInterests)
      ? body.careerInterests.map((s: unknown) => String(s).trim()).filter(Boolean).slice(0, 30)
      : [];
    const targetRole = String(body.targetRole || 'Full Stack Developer').trim().slice(0, 120);
    const now = new Date().toISOString();

    db.prepare('UPDATE users SET full_name = ?, updated_at = ? WHERE id = ?').run(
      fullName,
      now,
      req.user!.id
    );

    db.prepare(
      `INSERT INTO user_profiles (
        user_id, full_name, education, degree, specialization, graduation_year,
        experience_level, technical_skills, preferred_domain, preferred_location,
        career_interests, target_role, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        full_name = excluded.full_name,
        education = excluded.education,
        degree = excluded.degree,
        specialization = excluded.specialization,
        graduation_year = excluded.graduation_year,
        experience_level = excluded.experience_level,
        technical_skills = excluded.technical_skills,
        preferred_domain = excluded.preferred_domain,
        preferred_location = excluded.preferred_location,
        career_interests = excluded.career_interests,
        target_role = excluded.target_role,
        updated_at = excluded.updated_at`
    ).run(
      req.user!.id,
      fullName,
      education,
      degree,
      specialization,
      graduationYear,
      experienceLevel,
      JSON.stringify(technicalSkills),
      preferredDomain,
      preferredLocation,
      JSON.stringify(careerInterests),
      targetRole,
      now
    );

    logActivity(req.user!.id, 'Profile Updated', `Updated target role (${targetRole}) and skills`);
    res.json({ profile: getUserProfile(req.user!.id) });
  } catch (err) {
    console.error('Profile update error:', err);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

// ============================================================================
// Resume Upload, Extraction & Scoring Routes
// ============================================================================
app.get('/api/resumes', requireAuth, (req, res) => {
  const rows = db
    .prepare(
      `SELECT r.id, r.file_name, r.file_type, r.file_size, r.created_at,
              ra.extracted_json, ra.evaluation_json, ra.unified_json, ra.updated_at
       FROM resumes r
       JOIN resume_analyses ra ON ra.resume_id = r.id
       WHERE r.user_id = ?
       ORDER BY r.created_at DESC`
    )
    .all(req.user!.id) as Array<Record<string, string | number | null>>;

  const profile = getUserProfile(req.user!.id);

  const resumes = rows.map((r) => {
    const extracted = JSON.parse(String(r.extracted_json)) as ExtractedResumeData;
    const evaluation = JSON.parse(String(r.evaluation_json)) as ResumeEvaluation;
    const analysisMeta: AnalysisMeta = evaluation.analysisMeta || {
      engine: 'rule-based-fallback',
      engineLabel: 'Rule-Based Local Analysis (Gemini AI Unavailable)',
    };

    let extras: StoredUnifiedExtras | null = null;
    if (r.unified_json) {
      try {
        extras = JSON.parse(String(r.unified_json)) as StoredUnifiedExtras;
      } catch {
        extras = null;
      }
    }

    if (!extras) {
      const targetRole = profile?.targetRole || 'Full Stack Developer';
      const careerRecommendations = recommendCareersRuleBased(profile, extracted, targetRole);
      extras = {
        categorizedSkills: categorizeTechnicalSkills(extracted.technicalSkills || []),
        careerRecommendations,
        skillGaps: buildResumeSkillGapSummary(
          profile,
          extracted,
          targetRole,
          undefined,
          careerRecommendations
        ),
      };
    }

    return buildUnifiedResumeRecord({
      id: String(r.id),
      fileName: String(r.file_name),
      fileType: String(r.file_type),
      fileSize: Number(r.file_size),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
      extracted,
      evaluation,
      analysisMeta,
      extras,
    });
  });

  res.json({ resumes });
});

app.post(
  '/api/resumes/upload',
  requireAuth,
  aiRateLimiter,
  (req, res, next) => {
    upload.single('resume')(req, res, (err) => {
      if (err) {
        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
          res.status(413).json({ error: 'File size exceeds the 5 MB limit.' });
          return;
        }
        res.status(400).json({ error: 'Invalid file upload. Please select a valid PDF or DOCX resume under 5 MB.' });
        return;
      }
      next();
    });
  },
  async (req, res) => {
    try {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'Please select a PDF or DOCX resume file to upload.' });
        return;
      }

      if (file.buffer.length === 0) {
        res.status(400).json({ error: 'The uploaded file is empty (0 bytes). Please upload a valid PDF or DOCX resume.' });
        return;
      }

      const ext = path.extname(file.originalname).toLowerCase();
      if (ext !== '.pdf' && ext !== '.docx') {
        res.status(400).json({ error: 'Unsupported file type. Only .pdf and .docx resumes are supported.' });
        return;
      }

      // Magic-byte verification against actual file content
      const header = file.buffer.subarray(0, 4);
      const isPdfMagic = header.toString('utf8') === '%PDF';
      const isZipMagic =
        header[0] === 0x50 &&
        header[1] === 0x4b &&
        ((header[2] === 0x03 && header[3] === 0x04) || (header[2] === 0x05 && header[3] === 0x06));

      if (ext === '.pdf' && !isPdfMagic) {
        res.status(400).json({ error: 'Uploaded file does not appear to be a valid PDF document.' });
        return;
      }
      if (ext === '.docx' && !isZipMagic) {
        res.status(400).json({ error: 'Uploaded file does not appear to be a valid DOCX document.' });
        return;
      }

      let rawText = '';
      let pdfBase64: string | undefined;

      if (ext === '.pdf') {
        let parser: PDFParse | null = null;
        try {
          parser = new PDFParse({ data: file.buffer });
          const textResult = await parser.getText();
          rawText = Array.isArray(textResult?.pages)
            ? textResult.pages.map((p: { text?: string }) => p.text || '').join('\n')
            : typeof textResult === 'string'
              ? textResult
              : (textResult?.text || '').replace(/--\s*\d+\s+of\s+\d+\s*--/g, '');
        } catch {
          res.status(400).json({
            error:
              'Unable to read this PDF file. It appears to be corrupted or password-protected. Please upload a valid, unprotected PDF or DOCX resume.',
          });
          return;
        } finally {
          if (parser) {
            await parser.destroy().catch(() => undefined);
          }
        }

        if (file.buffer.length <= 3.5 * 1024 * 1024) {
          pdfBase64 = file.buffer.toString('base64');
        }

        if (rawText.replace(/\s+/g, '').length < 10 && (!isGeminiConfigured() || !pdfBase64)) {
          res.status(422).json({
            error:
              'No selectable text was found in this PDF (it may be an empty document or a scanned image-only PDF without OCR). Please upload a text-based PDF or DOCX resume.',
          });
          return;
        }
      } else {
        try {
          const docResult = await mammoth.extractRawText({ buffer: file.buffer });
          rawText = docResult.value || '';
        } catch {
          res.status(400).json({
            error:
              'Unable to read this DOCX file. It appears to be corrupted or not a valid Word (.docx) document.',
          });
          return;
        }

        if (rawText.replace(/\s+/g, '').length < 10) {
          res.status(400).json({
            error:
              'This DOCX document appears to be empty (no readable text found). Please upload a resume containing text.',
          });
          return;
        }
      }

      const profile = getUserProfile(req.user!.id);
      const targetRole = profile?.targetRole || 'Full Stack Developer';

      let extracted: ExtractedResumeData;
      let evaluation: ResumeEvaluation;
      let analysisMeta: AnalysisMeta;
      let careerRecommendations: CareerRoleRecommendation[];
      let skillGapRaw: Omit<SkillGapAnalysis, 'updatedAt'>;

      try {
        const geminiRes = await analyzeResumeWithGemini(rawText, pdfBase64);
        extracted = geminiRes.extracted;
        evaluation = geminiRes.evaluation;
        analysisMeta = evaluation.analysisMeta || {
          engine: 'gemini-ai',
          engineLabel: 'Gemini AI Analysis',
        };

        const [careerSettled, gapSettled] = await Promise.allSettled([
          generateCareerRecommendationsWithGemini(profile, extracted, targetRole),
          analyzeSkillGapWithGemini(profile, extracted, targetRole),
        ]);

        careerRecommendations =
          careerSettled.status === 'fulfilled' && Array.isArray(careerSettled.value) && careerSettled.value.length > 0
            ? careerSettled.value
            : recommendCareersRuleBased(profile, extracted, targetRole);

        skillGapRaw =
          gapSettled.status === 'fulfilled'
            ? gapSettled.value
            : analyzeSkillGapRuleBased(profile, extracted, targetRole);
      } catch (aiErr) {
        const { code, friendlyMessage } = classifyGeminiError(aiErr);
        console.warn(`[GeminiFallback] ${code}: ${friendlyMessage}`);

        if (rawText.replace(/\s+/g, '').length < 10) {
          res.status(422).json({
            error:
              'No selectable text could be extracted locally from this PDF (it may be an empty document or a scanned image-only PDF without OCR), and AI document vision is currently unavailable. Please upload a text-based PDF or DOCX resume.',
          });
          return;
        }

        const localExtracted = extractResumeRuleBased(rawText);
        const localEvaluated = evaluateResumeRuleBased(rawText, localExtracted, friendlyMessage);
        extracted = localEvaluated.extracted;
        evaluation = localEvaluated.evaluation;
        analysisMeta = localEvaluated.analysisMeta;
        careerRecommendations = recommendCareersRuleBased(profile, extracted, targetRole);
        skillGapRaw = analyzeSkillGapRuleBased(profile, extracted, targetRole, friendlyMessage);
      }

      const categorizedSkills = categorizeTechnicalSkills(extracted.technicalSkills);
      const skillGaps = buildResumeSkillGapSummary(
        profile,
        extracted,
        targetRole,
        skillGapRaw,
        careerRecommendations
      );
      const extras: StoredUnifiedExtras = {
        categorizedSkills,
        careerRecommendations,
        skillGaps,
      };

      const resumeId = crypto.randomUUID();
      const analysisId = crypto.randomUUID();
      const now = new Date().toISOString();
      const cleanName = path.basename(file.originalname).slice(0, 160);

      db.prepare(
        'INSERT INTO resumes (id, user_id, file_name, file_type, file_size, raw_text, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).run(resumeId, req.user!.id, cleanName, ext.slice(1).toUpperCase(), file.size, rawText.slice(0, 50000), now);

      db.prepare(
        'INSERT INTO resume_analyses (id, user_id, resume_id, extracted_json, evaluation_json, unified_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).run(
        analysisId,
        req.user!.id,
        resumeId,
        JSON.stringify(extracted),
        JSON.stringify(evaluation),
        JSON.stringify(extras),
        now
      );

      logActivity(
        req.user!.id,
        analysisMeta.engine === 'gemini-ai' ? 'Resume Analyzed (Gemini AI)' : 'Resume Analyzed (Rule-Based)',
        `Analyzed ${cleanName} (Score: ${evaluation.overallScore}/100)`
      );

      const unifiedRecord = buildUnifiedResumeRecord({
        id: resumeId,
        fileName: cleanName,
        fileType: ext.slice(1).toUpperCase(),
        fileSize: file.size,
        createdAt: now,
        updatedAt: now,
        extracted,
        evaluation,
        analysisMeta,
        extras,
      });

      res.status(201).json({ resume: unifiedRecord });
    } catch (err) {
      console.error('Resume upload/analyze error:', err instanceof Error ? err.message : 'Unknown error');
      res.status(500).json({ error: 'An unexpected error occurred while processing your resume. Please try again.' });
    }
  }
);

app.put('/api/resumes/:id/extracted', requireAuth, (req, res) => {
  const resumeId = req.params.id;
  const extracted = req.body?.extracted as ExtractedResumeData | undefined;
  if (!extracted || typeof extracted !== 'object') {
    res.status(400).json({ error: 'Valid extracted resume object is required.' });
    return;
  }

  const existing = db
    .prepare('SELECT id, evaluation_json FROM resume_analyses WHERE resume_id = ? AND user_id = ?')
    .get(resumeId, req.user!.id) as { id: string; evaluation_json: string } | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Resume analysis record not found.' });
    return;
  }

  const profile = getUserProfile(req.user!.id);
  const targetRole = profile?.targetRole || 'Full Stack Developer';
  const evaluation = JSON.parse(existing.evaluation_json) as ResumeEvaluation;
  const careerRecommendations = recommendCareersRuleBased(profile, extracted, targetRole);
  const skillGaps = buildResumeSkillGapSummary(
    profile,
    extracted,
    targetRole,
    undefined,
    careerRecommendations
  );
  const extras: StoredUnifiedExtras = {
    categorizedSkills: categorizeTechnicalSkills(extracted.technicalSkills || []),
    careerRecommendations,
    skillGaps,
  };

  const now = new Date().toISOString();
  db.prepare(
    'UPDATE resume_analyses SET extracted_json = ?, unified_json = ?, updated_at = ? WHERE resume_id = ? AND user_id = ?'
  ).run(JSON.stringify(extracted), JSON.stringify(extras), now, resumeId, req.user!.id);

  logActivity(req.user!.id, 'Resume Edited', 'Updated extracted resume fields');
  res.json({
    updatedAt: now,
    extracted,
    skills: extracted.technicalSkills || [],
    categorizedSkills: extras.categorizedSkills,
    careerRecommendations: extras.careerRecommendations,
    skillGaps: extras.skillGaps,
  });
});

app.delete('/api/resumes/:id', requireAuth, (req, res) => {
  const resumeId = req.params.id;
  const result = db
    .prepare('DELETE FROM resumes WHERE id = ? AND user_id = ?')
    .run(resumeId, req.user!.id);

  if (result.changes === 0) {
    res.status(404).json({ error: 'Resume not found.' });
    return;
  }

  logActivity(req.user!.id, 'Resume Deleted', 'Removed uploaded resume and analysis');
  res.json({ deleted: true });
});

// ============================================================================
// Job Description Matching Routes
// ============================================================================
app.get('/api/jd-matches', requireAuth, (req, res) => {
  const rows = db
    .prepare(
      'SELECT * FROM jd_matches WHERE user_id = ? ORDER BY created_at DESC LIMIT 20'
    )
    .all(req.user!.id) as Array<Record<string, string>>;

  const matches: JobMatchResult[] = rows.map((r) => {
    const parsed = JSON.parse(r.match_result_json);
    return {
      id: r.id,
      resumeId: r.resume_id,
      jobTitle: r.job_title,
      company: r.company,
      jdText: r.jd_text,
      ...parsed,
      createdAt: r.created_at,
    };
  });
  res.json({ matches });
});

app.post('/api/jd-match', requireAuth, aiRateLimiter, async (req, res) => {
  try {
    const resumeId = String(req.body?.resumeId || '').trim();
    const jobTitle = String(req.body?.jobTitle || '').trim().slice(0, 120);
    const company = String(req.body?.company || '').trim().slice(0, 120);
    const jdText = String(req.body?.jdText || '').trim();

    if (jdText.length < 40) {
      res.status(400).json({ error: 'Please paste a job description (at least 40 characters).' });
      return;
    }

    let analysisRow: { resume_id: string; extracted_json: string } | undefined;
    if (resumeId) {
      analysisRow = db
        .prepare('SELECT resume_id, extracted_json FROM resume_analyses WHERE resume_id = ? AND user_id = ?')
        .get(resumeId, req.user!.id) as { resume_id: string; extracted_json: string } | undefined;
    } else {
      const latest = getLatestResumeAnalysis(req.user!.id);
      if (latest) {
        analysisRow = {
          resume_id: latest.resumeId,
          extracted_json: JSON.stringify(latest.extracted),
        };
      }
    }

    if (!analysisRow) {
      res.status(400).json({ error: 'Please upload and analyze a resume first before matching a job description.' });
      return;
    }

    const extracted = JSON.parse(analysisRow.extracted_json) as ExtractedResumeData;
    let matchData: Omit<JobMatchResult, 'id' | 'resumeId' | 'jobTitle' | 'company' | 'jdText' | 'createdAt'>;
    try {
      const geminiMatch = await matchJobDescriptionWithGemini(extracted, jdText, jobTitle, company);
      matchData = {
        ...geminiMatch,
        analysisMeta: {
          engine: 'gemini-ai',
          engineLabel: 'Gemini AI Analysis',
        },
      };
    } catch (aiErr) {
      const { friendlyMessage } = classifyGeminiError(aiErr);
      console.warn('Gemini JD match unavailable, using rule-based fallback:', friendlyMessage);
      matchData = matchJobDescriptionRuleBased(extracted, jdText, jobTitle, company, friendlyMessage);
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    db.prepare(
      'INSERT INTO jd_matches (id, user_id, resume_id, job_title, company, jd_text, match_result_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(
      id,
      req.user!.id,
      analysisRow.resume_id,
      jobTitle || 'Target Position',
      company || 'Target Organization',
      jdText.slice(0, 15000),
      JSON.stringify(matchData),
      now
    );

    logActivity(
      req.user!.id,
      'JD Matched',
      `Compared resume against ${jobTitle || 'Target Role'} (${matchData.matchPercentage}% match)`
    );

    res.status(201).json({
      match: {
        id,
        resumeId: analysisRow.resume_id,
        jobTitle: jobTitle || 'Target Position',
        company: company || 'Target Organization',
        jdText,
        ...matchData,
        createdAt: now,
      },
    });
  } catch (err) {
    console.error('JD match error:', err instanceof Error ? err.message : 'Unknown error');
    res.status(500).json({ error: 'Job description matching failed. Please try again.' });
  }
});

app.delete('/api/jd-matches/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM jd_matches WHERE id = ? AND user_id = ?').run(req.params.id, req.user!.id);
  res.json({ deleted: true });
});

// ============================================================================
// Career Recommendation Routes
// ============================================================================
app.get('/api/careers', requireAuth, (req, res) => {
  const row = db
    .prepare('SELECT * FROM career_recommendations WHERE user_id = ?')
    .get(req.user!.id) as Record<string, string> | undefined;
  if (!row) {
    res.json({
      targetRole: getUserProfile(req.user!.id)?.targetRole || 'Full Stack Developer',
      recommendations: [],
      analysisMeta: null,
    });
    return;
  }
  const parsed = JSON.parse(row.recommendations_json);
  const recommendations = Array.isArray(parsed) ? parsed : parsed.recommendations || [];
  const analysisMeta = Array.isArray(parsed) ? null : parsed.analysisMeta || null;
  res.json({
    targetRole: row.target_role,
    recommendations,
    analysisMeta,
    updatedAt: row.updated_at,
  });
});

app.post('/api/careers/generate', requireAuth, aiRateLimiter, async (req, res) => {
  try {
    const profile = getUserProfile(req.user!.id);
    const latestResume = getLatestResumeAnalysis(req.user!.id);
    const targetRole = String(req.body?.targetRole || profile?.targetRole || '').trim().slice(0, 120);

    let recommendations;
    let analysisMeta: AnalysisMeta;
    try {
      recommendations = await generateCareerRecommendationsWithGemini(
        profile,
        latestResume?.extracted || null,
        targetRole
      );
      analysisMeta = {
        engine: 'gemini-ai',
        engineLabel: 'Gemini AI Analysis',
      };
    } catch (aiErr) {
      const { friendlyMessage } = classifyGeminiError(aiErr);
      console.warn('Gemini career recommendations unavailable, using rule-based fallback:', friendlyMessage);
      recommendations = recommendCareersRuleBased(
        profile,
        latestResume?.extracted || null,
        targetRole
      );
      analysisMeta = {
        engine: 'rule-based-fallback',
        engineLabel: 'Rule-Based Career Matching (Gemini AI Unavailable)',
        aiErrorReason: friendlyMessage,
      };
    }

    const effectiveTarget = targetRole || recommendations[0]?.roleName || 'Full Stack Developer';
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO career_recommendations (user_id, target_role, recommendations_json, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         target_role = excluded.target_role,
         recommendations_json = excluded.recommendations_json,
         updated_at = excluded.updated_at`
    ).run(req.user!.id, effectiveTarget, JSON.stringify({ recommendations, analysisMeta }), now);

    logActivity(req.user!.id, 'Career Paths Generated', `Generated ${recommendations.length} career recommendations`);
    res.json({ targetRole: effectiveTarget, recommendations, analysisMeta, updatedAt: now });
  } catch (err) {
    console.error('Career recommendations error:', err instanceof Error ? err.message : 'Unknown error');
    res.status(500).json({ error: 'Failed to generate career recommendations. Please try again.' });
  }
});

app.post('/api/careers/select-role', requireAuth, (req, res) => {
  const targetRole = String(req.body?.targetRole || '').trim().slice(0, 120);
  if (!targetRole) {
    res.status(400).json({ error: 'Target role name is required.' });
    return;
  }
  const now = new Date().toISOString();
  db.prepare('UPDATE user_profiles SET target_role = ?, updated_at = ? WHERE user_id = ?').run(
    targetRole,
    now,
    req.user!.id
  );
  db.prepare('UPDATE career_recommendations SET target_role = ?, updated_at = ? WHERE user_id = ?').run(
    targetRole,
    now,
    req.user!.id
  );
  logActivity(req.user!.id, 'Target Role Selected', `Set primary target role to ${targetRole}`);
  res.json({ targetRole, updatedAt: now });
});

// ============================================================================
// Skill Gap Analysis Routes
// ============================================================================
app.get('/api/skill-gap', requireAuth, (req, res) => {
  const row = db
    .prepare('SELECT * FROM skill_assessments WHERE user_id = ?')
    .get(req.user!.id) as Record<string, string> | undefined;
  if (!row) {
    res.json({ assessment: null });
    return;
  }
  res.json({
    assessment: {
      ...(JSON.parse(row.assessment_json) as Omit<SkillGapAnalysis, 'updatedAt'>),
      updatedAt: row.updated_at,
    },
  });
});

app.post('/api/skill-gap/analyze', requireAuth, aiRateLimiter, async (req, res) => {
  try {
    const profile = getUserProfile(req.user!.id);
    const latestResume = getLatestResumeAnalysis(req.user!.id);
    const targetRole = String(req.body?.targetRole || profile?.targetRole || 'Full Stack Developer')
      .trim()
      .slice(0, 120);

    let analysis: Omit<SkillGapAnalysis, 'updatedAt'>;
    try {
      const geminiGap = await analyzeSkillGapWithGemini(
        profile,
        latestResume?.extracted || null,
        targetRole
      );
      analysis = {
        ...geminiGap,
        analysisMeta: {
          engine: 'gemini-ai',
          engineLabel: 'Gemini AI Analysis',
        },
      };
    } catch (aiErr) {
      const { friendlyMessage } = classifyGeminiError(aiErr);
      console.warn('Gemini skill gap unavailable, using rule-based fallback:', friendlyMessage);
      analysis = analyzeSkillGapRuleBased(
        profile,
        latestResume?.extracted || null,
        targetRole,
        friendlyMessage
      );
    }
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO skill_assessments (user_id, target_role, assessment_json, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         target_role = excluded.target_role,
         assessment_json = excluded.assessment_json,
         updated_at = excluded.updated_at`
    ).run(req.user!.id, targetRole, JSON.stringify(analysis), now);

    logActivity(req.user!.id, 'Skill Gap Analyzed', `Evaluated skill readiness for ${targetRole}`);
    res.json({ assessment: { ...analysis, updatedAt: now } });
  } catch (err) {
    console.error('Skill gap error:', err instanceof Error ? err.message : 'Unknown error');
    res.status(500).json({ error: 'Skill gap analysis failed. Please try again.' });
  }
});

// ============================================================================
// Learning Roadmap Routes
// ============================================================================
app.get('/api/roadmap', requireAuth, (req, res) => {
  const rows = db
    .prepare('SELECT * FROM learning_roadmaps WHERE user_id = ? ORDER BY updated_at DESC')
    .all(req.user!.id) as Array<Record<string, string | number>>;

  const roadmaps: LearningRoadmap[] = rows.map((r) => ({
    id: String(r.id),
    ...(JSON.parse(String(r.roadmap_json)) as Omit<LearningRoadmap, 'id' | 'updatedAt'>),
    updatedAt: String(r.updated_at),
  }));
  res.json({ roadmaps });
});

app.post('/api/roadmap/generate', requireAuth, aiRateLimiter, async (req, res) => {
  try {
    const profile = getUserProfile(req.user!.id);
    const latestResume = getLatestResumeAnalysis(req.user!.id);
    const targetRole = String(req.body?.targetRole || profile?.targetRole || 'Full Stack Developer')
      .trim()
      .slice(0, 120);
    const rawDays = Number(req.body?.durationDays);
    const durationDays: 30 | 60 | 90 = rawDays === 60 ? 60 : rawDays === 90 ? 90 : 30;

    let roadmapData: Omit<LearningRoadmap, 'id' | 'updatedAt'>;
    try {
      const geminiRm = await generateLearningRoadmapWithGemini(
        profile,
        latestResume?.extracted || null,
        targetRole,
        durationDays
      );
      roadmapData = {
        ...geminiRm,
        analysisMeta: {
          engine: 'gemini-ai',
          engineLabel: 'Gemini AI Analysis',
        },
      };
    } catch (aiErr) {
      const { friendlyMessage } = classifyGeminiError(aiErr);
      console.warn('Gemini roadmap unavailable, using rule-based fallback:', friendlyMessage);
      roadmapData = generateRoadmapRuleBased(
        profile,
        latestResume?.extracted || null,
        targetRole,
        durationDays,
        friendlyMessage
      );
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    db.prepare(
      'INSERT INTO learning_roadmaps (id, user_id, target_role, duration_days, roadmap_json, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(id, req.user!.id, targetRole, durationDays, JSON.stringify(roadmapData), now);

    logActivity(req.user!.id, 'Roadmap Generated', `Created ${durationDays}-day plan for ${targetRole}`);
    res.status(201).json({
      roadmap: {
        id,
        ...roadmapData,
        updatedAt: now,
      },
    });
  } catch (err) {
    console.error('Roadmap error:', err instanceof Error ? err.message : 'Unknown error');
    res.status(500).json({ error: 'Failed to generate learning roadmap. Please try again.' });
  }
});

app.patch('/api/roadmap/:id/task', requireAuth, (req, res) => {
  const row = db
    .prepare('SELECT * FROM learning_roadmaps WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user!.id) as Record<string, string | number> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Learning roadmap not found.' });
    return;
  }

  const taskId = String(req.body?.taskId || '');
  const completed = Boolean(req.body?.completed);
  const parsed = JSON.parse(String(row.roadmap_json)) as Omit<LearningRoadmap, 'id' | 'updatedAt'>;

  let updated = false;
  parsed.weeks = parsed.weeks.map((week) => ({
    ...week,
    tasks: week.tasks.map((task) => {
      if (task.id === taskId) {
        updated = true;
        return { ...task, completed };
      }
      return task;
    }),
  }));

  if (!updated) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }

  const now = new Date().toISOString();
  db.prepare('UPDATE learning_roadmaps SET roadmap_json = ?, updated_at = ? WHERE id = ? AND user_id = ?').run(
    JSON.stringify(parsed),
    now,
    req.params.id,
    req.user!.id
  );

  res.json({
    roadmap: {
      id: String(row.id),
      ...parsed,
      updatedAt: now,
    },
  });
});

app.put('/api/roadmap/:id', requireAuth, (req, res) => {
  const row = db
    .prepare('SELECT id FROM learning_roadmaps WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user!.id);
  if (!row) {
    res.status(404).json({ error: 'Roadmap not found.' });
    return;
  }
  const roadmapBody = req.body?.roadmap as Omit<LearningRoadmap, 'id' | 'updatedAt'> | undefined;
  if (!roadmapBody || !Array.isArray(roadmapBody.weeks)) {
    res.status(400).json({ error: 'Invalid roadmap payload.' });
    return;
  }
  const now = new Date().toISOString();
  db.prepare('UPDATE learning_roadmaps SET roadmap_json = ?, updated_at = ? WHERE id = ? AND user_id = ?').run(
    JSON.stringify(roadmapBody),
    now,
    req.params.id,
    req.user!.id
  );
  res.json({ roadmap: { id: req.params.id, ...roadmapBody, updatedAt: now } });
});

app.delete('/api/roadmap/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM learning_roadmaps WHERE id = ? AND user_id = ?').run(req.params.id, req.user!.id);
  res.json({ deleted: true });
});

// ============================================================================
// Jobs Discovery & Bookmarks Routes
// ============================================================================
app.get('/api/jobs', requireAuth, async (req, res) => {
  try {
    const profile = getUserProfile(req.user!.id);
    const latestResume = getLatestResumeAnalysis(req.user!.id);
    const resumeSkills = latestResume?.extracted.technicalSkills || [];

    const result = await discoverJobs(
      {
        search: String(req.query.search || ''),
        jobType: String(req.query.jobType || 'All'),
        location: String(req.query.location || ''),
        fresherOnly: req.query.fresherOnly === 'true',
        skill: String(req.query.skill || ''),
      },
      profile,
      resumeSkills
    );

    res.json(result);
  } catch (err) {
    console.error('Jobs fetch error:', err);
    res.status(500).json({ error: 'Failed to retrieve job listings.' });
  }
});

app.get('/api/saved-jobs', requireAuth, (req, res) => {
  const rows = db
    .prepare('SELECT job_id, job_json, created_at FROM saved_jobs WHERE user_id = ? ORDER BY created_at DESC')
    .all(req.user!.id) as Array<{ job_id: string; job_json: string; created_at: string }>;

  res.json({
    savedJobs: rows.map((r) => ({
      ...JSON.parse(r.job_json),
      savedAt: r.created_at,
    })),
  });
});

app.post('/api/saved-jobs', requireAuth, (req, res) => {
  const job = req.body?.job;
  if (!job || !job.id || !job.title) {
    res.status(400).json({ error: 'Valid job object is required.' });
    return;
  }
  const now = new Date().toISOString();
  db.prepare(
    `INSERT OR IGNORE INTO saved_jobs (id, user_id, job_id, job_json, created_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(crypto.randomUUID(), req.user!.id, String(job.id), JSON.stringify(job), now);
  logActivity(req.user!.id, 'Job Bookmarked', `Saved ${job.title}`);
  res.status(201).json({ saved: true });
});

app.delete('/api/saved-jobs/:jobId', requireAuth, (req, res) => {
  db.prepare('DELETE FROM saved_jobs WHERE job_id = ? AND user_id = ?').run(
    req.params.jobId,
    req.user!.id
  );
  res.json({ deleted: true });
});

// ============================================================================
// AI Interview Preparation Routes
// ============================================================================
app.get('/api/interviews', requireAuth, (req, res) => {
  const rows = db
    .prepare('SELECT * FROM interview_sessions WHERE user_id = ? ORDER BY updated_at DESC LIMIT 15')
    .all(req.user!.id) as Array<Record<string, string>>;

  res.json({
    sessions: rows.map((r) => {
      const parsed = JSON.parse(r.questions_json);
      const questions = Array.isArray(parsed) ? parsed : parsed.questions || [];
      const analysisMeta = Array.isArray(parsed) ? null : parsed.analysisMeta || null;
      return {
        id: r.id,
        targetRole: r.target_role,
        focusArea: r.focus_area,
        questions,
        analysisMeta,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      };
    }),
  });
});

app.post('/api/interviews/generate', requireAuth, aiRateLimiter, async (req, res) => {
  try {
    const profile = getUserProfile(req.user!.id);
    const latestResume = getLatestResumeAnalysis(req.user!.id);
    const targetRole = String(req.body?.targetRole || profile?.targetRole || 'Full Stack Developer')
      .trim()
      .slice(0, 120);
    const focusArea = String(req.body?.focusArea || 'Mixed (Technical, Project, Coding, Scenario, HR)')
      .trim()
      .slice(0, 120);

    let questions;
    let analysisMeta: AnalysisMeta;
    try {
      questions = await generateInterviewQuestionsWithGemini(
        profile,
        latestResume?.extracted || null,
        targetRole,
        focusArea
      );
      analysisMeta = {
        engine: 'gemini-ai',
        engineLabel: 'Gemini AI Analysis',
      };
    } catch (aiErr) {
      const { friendlyMessage } = classifyGeminiError(aiErr);
      console.warn('Gemini interview generation unavailable, using rule-based fallback:', friendlyMessage);
      questions = generateInterviewQuestionsRuleBased(
        profile,
        latestResume?.extracted || null,
        targetRole,
        focusArea
      );
      analysisMeta = {
        engine: 'rule-based-fallback',
        engineLabel: 'Rule-Based Interview Bank (Gemini AI Unavailable)',
        aiErrorReason: friendlyMessage,
      };
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    db.prepare(
      'INSERT INTO interview_sessions (id, user_id, target_role, focus_area, questions_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(id, req.user!.id, targetRole, focusArea, JSON.stringify({ questions, analysisMeta }), now, now);

    logActivity(req.user!.id, 'Interview Session Started', `Generated ${questions.length} questions for ${targetRole}`);
    res.status(201).json({
      session: {
        id,
        targetRole,
        focusArea,
        questions,
        analysisMeta,
        createdAt: now,
        updatedAt: now,
      },
    });
  } catch (err) {
    console.error('Interview generate error:', err instanceof Error ? err.message : 'Unknown error');
    res.status(500).json({ error: 'Failed to generate interview questions. Please try again.' });
  }
});

app.post('/api/interviews/:sessionId/evaluate', requireAuth, aiRateLimiter, async (req, res) => {
  try {
    const row = db
      .prepare('SELECT * FROM interview_sessions WHERE id = ? AND user_id = ?')
      .get(req.params.sessionId, req.user!.id) as Record<string, string> | undefined;

    if (!row) {
      res.status(404).json({ error: 'Interview session not found.' });
      return;
    }

    const questionId = String(req.body?.questionId || '');
    const userAnswer = String(req.body?.answer || '').trim();
    if (userAnswer.length < 15) {
      res.status(400).json({ error: 'Please write a complete answer (at least 15 characters) for evaluation.' });
      return;
    }

    const parsed = JSON.parse(row.questions_json);
    const questions = (Array.isArray(parsed) ? parsed : parsed.questions || []) as Array<any>;
    let analysisMeta: AnalysisMeta = (Array.isArray(parsed) ? null : parsed.analysisMeta) || {
      engine: 'gemini-ai',
      engineLabel: 'Gemini AI Analysis',
    };

    const targetIdx = questions.findIndex((q) => q.id === questionId);
    if (targetIdx === -1) {
      res.status(404).json({ error: 'Question not found in this session.' });
      return;
    }

    let evaluation;
    try {
      evaluation = await evaluateInterviewAnswerWithGemini(
        questions[targetIdx],
        userAnswer,
        row.target_role
      );
      analysisMeta = { engine: 'gemini-ai', engineLabel: 'Gemini AI Analysis' };
    } catch (aiErr) {
      const { friendlyMessage } = classifyGeminiError(aiErr);
      console.warn('Gemini answer evaluation unavailable, using rule-based fallback:', friendlyMessage);
      evaluation = evaluateInterviewAnswerRuleBased(
        questions[targetIdx],
        userAnswer,
        row.target_role
      );
      analysisMeta = {
        engine: 'rule-based-fallback',
        engineLabel: 'Rule-Based Answer Evaluation (Gemini AI Unavailable)',
        aiErrorReason: friendlyMessage,
      };
    }

    questions[targetIdx] = {
      ...questions[targetIdx],
      userAnswer,
      evaluation,
    };

    const now = new Date().toISOString();
    db.prepare(
      'UPDATE interview_sessions SET questions_json = ?, updated_at = ? WHERE id = ? AND user_id = ?'
    ).run(JSON.stringify({ questions, analysisMeta }), now, req.params.sessionId, req.user!.id);

    logActivity(
      req.user!.id,
      'Interview Answer Evaluated',
      `Scored ${evaluation.score}/100 on ${questions[targetIdx].category} question`
    );

    res.json({
      session: {
        id: row.id,
        targetRole: row.target_role,
        focusArea: row.focus_area,
        questions,
        analysisMeta,
        createdAt: row.created_at,
        updatedAt: now,
      },
    });
  } catch (err) {
    console.error('Interview evaluate error:', err instanceof Error ? err.message : 'Unknown error');
    res.status(500).json({ error: 'Answer evaluation failed. Please try again.' });
  }
});

// ============================================================================
// Career Mentor AI Chat Routes
// ============================================================================
app.get('/api/chat', requireAuth, (req, res) => {
  const rows = db
    .prepare('SELECT id, role, content, created_at FROM chat_history WHERE user_id = ? ORDER BY created_at ASC LIMIT 60')
    .all(req.user!.id) as Array<{ id: string; role: 'user' | 'assistant'; content: string; created_at: string }>;

  res.json({
    messages: rows.map((r) => ({
      id: r.id,
      role: r.role,
      content: r.content,
      createdAt: r.created_at,
    })),
  });
});

app.post('/api/chat', requireAuth, aiRateLimiter, async (req, res) => {
  try {
    const message = String(req.body?.message || '').trim();
    const includeContext = req.body?.includeContext !== false;

    if (!message || message.length > 3000) {
      res.status(400).json({ error: 'Message must be between 1 and 3000 characters.' });
      return;
    }

    const historyRows = db
      .prepare('SELECT id, role, content, created_at FROM chat_history WHERE user_id = ? ORDER BY created_at ASC LIMIT 20')
      .all(req.user!.id) as Array<{ id: string; role: 'user' | 'assistant'; content: string; created_at: string }>;

    const profile = getUserProfile(req.user!.id);
    const latestResume = getLatestResumeAnalysis(req.user!.id);

    let contextSummary: string | null = null;
    if (includeContext) {
      contextSummary = JSON.stringify({
        education: profile?.education,
        degree: profile?.degree,
        specialization: profile?.specialization,
        experienceLevel: profile?.experienceLevel,
        targetRole: profile?.targetRole,
        profileSkills: profile?.technicalSkills,
        resumeSummary: latestResume?.extracted.professionalSummary,
        resumeSkills: latestResume?.extracted.technicalSkills,
        resumeScore: latestResume?.evaluation.overallScore,
      });
    }

    let reply: string;
    let analysisMeta: AnalysisMeta;
    try {
      reply = await chatWithCareerMentorGemini(
        historyRows.map((h) => ({
          id: h.id,
          role: h.role,
          content: h.content,
          createdAt: h.created_at,
        })),
        message,
        contextSummary
      );
      analysisMeta = { engine: 'gemini-ai', engineLabel: 'Gemini AI Analysis' };
    } catch (aiErr) {
      const { friendlyMessage } = classifyGeminiError(aiErr);
      console.warn('Gemini chat unavailable, using rule-based guidance fallback:', friendlyMessage);
      reply = chatWithCareerMentorRuleBased(
        message,
        includeContext ? profile : null,
        includeContext ? latestResume : null,
        friendlyMessage
      );
      analysisMeta = {
        engine: 'rule-based-fallback',
        engineLabel: 'Rule-Based Guidance (Gemini AI Unavailable)',
        aiErrorReason: friendlyMessage,
      };
    }

    const nowUser = new Date().toISOString();
    const nowAssistant = new Date(Date.now() + 1).toISOString();
    const userMsgId = crypto.randomUUID();
    const assistantMsgId = crypto.randomUUID();

    db.prepare('INSERT INTO chat_history (id, user_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)').run(
      userMsgId,
      req.user!.id,
      'user',
      message,
      nowUser
    );
    db.prepare('INSERT INTO chat_history (id, user_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)').run(
      assistantMsgId,
      req.user!.id,
      'assistant',
      reply,
      nowAssistant
    );

    res.json({
      userMessage: { id: userMsgId, role: 'user', content: message, createdAt: nowUser },
      assistantMessage: {
        id: assistantMsgId,
        role: 'assistant',
        content: reply,
        analysisMeta,
        createdAt: nowAssistant,
      },
    });
  } catch (err) {
    console.error('Chat error:', err instanceof Error ? err.message : 'Unknown error');
    res.status(500).json({ error: 'Career Mentor failed to respond. Please try again.' });
  }
});

app.delete('/api/chat', requireAuth, (req, res) => {
  db.prepare('DELETE FROM chat_history WHERE user_id = ?').run(req.user!.id);
  res.json({ cleared: true });
});

// ============================================================================
// Dashboard Summary Route
// ============================================================================
app.get('/api/dashboard', requireAuth, async (req, res) => {
  try {
    const profile = getUserProfile(req.user!.id);
    const latestResume = getLatestResumeAnalysis(req.user!.id);

    const careerRow = db
      .prepare('SELECT target_role, recommendations_json FROM career_recommendations WHERE user_id = ?')
      .get(req.user!.id) as { target_role: string; recommendations_json: string } | undefined;

    const skillRow = db
      .prepare('SELECT assessment_json FROM skill_assessments WHERE user_id = ?')
      .get(req.user!.id) as { assessment_json: string } | undefined;

    const roadmapRows = db
      .prepare('SELECT id, target_role, duration_days, roadmap_json, updated_at FROM learning_roadmaps WHERE user_id = ? ORDER BY updated_at DESC LIMIT 1')
      .all(req.user!.id) as Array<{ id: string; target_role: string; duration_days: number; roadmap_json: string; updated_at: string }>;

    const interviewRows = db
      .prepare('SELECT id, target_role, questions_json, updated_at FROM interview_sessions WHERE user_id = ? ORDER BY updated_at DESC LIMIT 5')
      .all(req.user!.id) as Array<{ id: string; target_role: string; questions_json: string; updated_at: string }>;

    const activities = db
      .prepare('SELECT id, action, detail, created_at FROM activity_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 10')
      .all(req.user!.id) as Array<{ id: string; action: string; detail: string; created_at: string }>;

    const jobsResult = await discoverJobs(
      { jobType: 'All' },
      profile,
      latestResume?.extracted.technicalSkills || []
    );

    let roadmapProgress = { totalTasks: 0, completedTasks: 0, targetRole: profile?.targetRole || '', durationDays: 0 };
    if (roadmapRows[0]) {
      const rm = JSON.parse(roadmapRows[0].roadmap_json) as Omit<LearningRoadmap, 'id' | 'updatedAt'>;
      const allTasks = rm.weeks.flatMap((w) => w.tasks);
      roadmapProgress = {
        totalTasks: allTasks.length,
        completedTasks: allTasks.filter((t) => t.completed).length,
        targetRole: roadmapRows[0].target_role,
        durationDays: roadmapRows[0].duration_days,
      };
    }

    let totalQuestions = 0;
    let answeredQuestions = 0;
    let scoreSum = 0;
    for (const sess of interviewRows) {
      const parsedQ = JSON.parse(sess.questions_json);
      const qs = (Array.isArray(parsedQ) ? parsedQ : parsedQ.questions || []) as Array<{
        evaluation?: { score: number };
      }>;
      totalQuestions += qs.length;
      for (const q of qs) {
        if (q.evaluation) {
          answeredQuestions += 1;
          scoreSum += q.evaluation.score;
        }
      }
    }

    const parsedCareers = careerRow ? JSON.parse(careerRow.recommendations_json) : null;
    const dashboardRecommendations = parsedCareers
      ? (Array.isArray(parsedCareers) ? parsedCareers : parsedCareers.recommendations || []).slice(0, 3)
      : [];

    res.json({
      profile,
      latestResumeEvaluation: latestResume?.evaluation || null,
      recommendations: dashboardRecommendations,
      skillAssessment: skillRow ? JSON.parse(skillRow.assessment_json) : null,
      roadmapProgress,
      interviewProgress: {
        sessionsCount: interviewRows.length,
        totalQuestions,
        answeredQuestions,
        averageScore: answeredQuestions > 0 ? Math.round(scoreSum / answeredQuestions) : 0,
      },
      topJobs: jobsResult.jobs.slice(0, 3),
      jobsIsLive: jobsResult.isLiveApi,
      recentActivities: activities.map((a) => ({
        id: a.id,
        action: a.action,
        detail: a.detail,
        createdAt: a.created_at,
      })),
    });
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).json({ error: 'Failed to load dashboard data.' });
  }
});

// ============================================================================
// Vite / Static Serving Setup
// ============================================================================
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CareerCompass AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
