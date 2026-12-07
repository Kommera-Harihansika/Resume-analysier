# CareerCompass AI — Smart Resume Analyzer & Career Recommendation System

CareerCompass AI is a full-stack career intelligence web application built with React, TypeScript, Tailwind CSS, Express, SQLite (`node:sqlite`), and the Google Gemini API (`@google/genai`).

## Core Features

- **User Accounts & Profiles**: Email/password registration and login (`crypto.scrypt` + HMAC Bearer tokens), password reset request flow, profile management (education, degree, specialization, graduation year, experience level, skills, preferred domain/location, career interests), and full account/data deletion.
- **Smart Resume Analyzer**: Validates and parses `.pdf` and `.docx` resumes using `pdf-parse`, `mammoth`, and Gemini multimodal document understanding. Extracts contact info, summary, education, technical/soft skills, work experience, internships, projects, certifications, and achievements into editable sections without inventing missing credentials.
- **Explainable Resume Scoring**: Evaluates 8 quality categories with transparent rationale, strengths, weaknesses, missing information, improvement suggestions, and an explicit advisory disclaimer.
- **Job Description Matcher**: Weighted scoring (50% skill overlap, 25% keyword alignment, 25% experience fit) comparing an uploaded resume against any pasted job description.
- **AI Career Recommendation Engine**: Evaluates technology tracks (AI Engineer, ML Engineer, Data Scientist, Data Analyst, Python/Java/Backend/Full Stack Developer, Cloud Engineer, Cybersecurity Analyst) with entry-level expectations, suggested projects, and canonical learning resources.
- **Skill Gap Analysis**: Categorizes skills into Strong, Needs Improvement, and Missing (prioritized High/Medium/Low) with Recharts comparisons.
- **30 / 60 / 90-Day Learning Roadmaps**: Trackable weekly objectives, daily tasks, practice problems, mini-projects, inline plan editing, and progress persistence.
- **Modular Job Discovery**: Weighted ranking engine supporting live job board APIs (Adzuna when `ADZUNA_APP_ID` and `ADZUNA_APP_KEY` are set) and clearly labeled `DEMO DATA` fallback profiles.
- **AI Interview Preparation & Career Mentor**: Role- and resume-grounded Technical, Project, Coding, Scenario, and HR questions with scored answer critiques, plus a context-aware Career Mentor chat assistant.

## Environment Variables

Configure secrets in your environment or `.env` (never commit secrets):

- `GEMINI_API_KEY` (required): Server-side Google Gemini API key.
- `AUTH_SECRET` (optional): Secret used to sign session tokens (defaults to an ephemeral random key on boot if omitted).
- `ADZUNA_APP_ID`, `ADZUNA_APP_KEY`, `ADZUNA_COUNTRY` (optional): Enable live job search via Adzuna API.
- `PORT` (optional): Server port (defaults to `3000`).

## Local Development & Production

```bash
npm install
npm run dev
```

To build and run in production:

```bash
npm run build
npm start
```
