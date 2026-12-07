import {
  BarChart3,
  Briefcase,
  Compass,
  FileSearch,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  MessageSquareText,
  Target,
  UserCircle2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { AuthView } from './components/AuthView';
import { CareerEngineView } from './components/CareerEngineView';
import { CareerMentorView } from './components/CareerMentorView';
import { DashboardHome, type NavSection } from './components/DashboardHome';
import { InterviewPrepView } from './components/InterviewPrepView';
import { JobMatcherView } from './components/JobMatcherView';
import { JobsDiscoveryView } from './components/JobsDiscoveryView';
import { LandingPage } from './components/LandingPage';
import { ProfileView } from './components/ProfileView';
import { ResumeAnalyzerView } from './components/ResumeAnalyzerView';
import { RoadmapView } from './components/RoadmapView';
import { SkillGapView } from './components/SkillGapView';
import { AuthProvider, useAuth } from './context/AuthContext';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'resume', label: 'Resume Analyzer', icon: FileSearch },
  { id: 'matcher', label: 'JD Matcher', icon: Target },
  { id: 'careers', label: 'Career Paths', icon: Compass },
  { id: 'skills', label: 'Skill Gap Analysis', icon: BarChart3 },
  { id: 'roadmap', label: 'Learning Roadmap', icon: Map },
  { id: 'jobs', label: 'Job Discovery', icon: Briefcase },
  { id: 'interview', label: 'Interview Prep', icon: GraduationCap },
  { id: 'mentor', label: 'Career Mentor', icon: MessageSquareText },
  { id: 'profile', label: 'Profile Settings', icon: UserCircle2 },
];

function WorkspaceShell() {
  const { user, isAuthenticated, logout } = useAuth();
  const [authScreen, setAuthScreen] = useState<'landing' | 'login' | 'register'>('landing');
  const [section, setSection] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (!isAuthenticated) {
    if (authScreen === 'landing') {
      return <LandingPage onOpenAuth={(mode) => setAuthScreen(mode)} />;
    }
    return (
      <AuthView
        initialMode={authScreen}
        onBack={() => setAuthScreen('landing')}
      />
    );
  }

  const activeLabel = NAV_ITEMS.find((i) => i.id === section)?.label || 'Dashboard';

  function navigateTo(next: NavSection) {
    setSection(next);
    setMobileMenuOpen(false);
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex items-center gap-2.5 border-b border-slate-200 px-6 py-4">
          <Compass className="h-5 w-5 text-indigo-700" aria-hidden="true" />
          <span className="text-base font-bold tracking-tight text-slate-950 whitespace-nowrap">
            CareerCompass AI
          </span>
        </div>

        <nav className="flex-1 space-y-1 p-3 overflow-y-auto" aria-label="Workspace navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-indigo-50 text-indigo-900'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-indigo-700' : 'text-slate-500'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4">
          <div className="truncate text-xs font-semibold text-slate-900">{user?.fullName}</div>
          <div className="truncate text-xs text-slate-500">{user?.email}</div>
          <button
            type="button"
            onClick={logout}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-50 flex w-72 flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2 font-bold text-slate-950">
                <Compass className="h-5 w-5 text-indigo-700" />
                <span>CareerCompass AI</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                      active
                        ? 'bg-indigo-50 text-indigo-900'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-slate-200 p-4">
              <button
                type="button"
                onClick={logout}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-3.5 sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="text-sm text-slate-500">
              <span>Workspace</span>
              <span className="mx-2">/</span>
              <span className="font-semibold text-slate-950">{activeLabel}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigateTo('profile')}
            className="text-xs font-medium text-slate-600 hover:text-slate-950 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {user?.fullName}
          </button>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-8">
          {section === 'dashboard' && <DashboardHome onNavigate={navigateTo} />}
          {section === 'resume' && <ResumeAnalyzerView />}
          {section === 'matcher' && <JobMatcherView />}
          {section === 'careers' && <CareerEngineView />}
          {section === 'skills' && <SkillGapView />}
          {section === 'roadmap' && <RoadmapView />}
          {section === 'jobs' && <JobsDiscoveryView />}
          {section === 'interview' && <InterviewPrepView />}
          {section === 'mentor' && <CareerMentorView />}
          {section === 'profile' && <ProfileView />}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <WorkspaceShell />
    </AuthProvider>
  );
}
