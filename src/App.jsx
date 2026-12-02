import {
  Bell,
  FolderKanban,
  History,
  Home,
  LogIn,
  Plus,
  User,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Avatar } from './components/Avatar.jsx';
import { BrandLogo } from './components/BrandLogo.jsx';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { MeetingProvider, useMeeting } from './context/MeetingContext.jsx';
import { AuthScreens } from './screens/auth/AuthScreens.jsx';
import { MeetingHistoryScreen } from './screens/history/MeetingHistoryScreen.jsx';
import { HomeScreen } from './screens/home/HomeScreen.jsx';
import { CreateMeetingScreen } from './screens/meetings/CreateMeetingScreen.jsx';
import { JoinMeetingScreen } from './screens/meetings/JoinMeetingScreen.jsx';
import { MeetingSummaryScreen } from './screens/meetings/MeetingSummaryScreen.jsx';
import { NotificationsScreen } from './screens/notifications/NotificationsScreen.jsx';
import { OnboardingScreen } from './screens/onboarding/OnboardingScreen.jsx';
import { ProfileRouter } from './screens/profile/ProfileScreens.jsx';
import { ProjectsScreen } from './screens/projects/ProjectsScreen.jsx';
import { SplashScreen } from './screens/splash/SplashScreen.jsx';
import { LiveMeetingScreen } from './screens/videoCall/LiveMeetingScreen.jsx';

function readInitialInviteToken() {
  try {
    const params = new URLSearchParams(window.location.search);
    return (params.get('meeting') || '').trim();
  } catch {
    return '';
  }
}

function AppRouter() {
  const {
    user,
    isCheckingSession,
    hasCompletedOnboarding,
    completeOnboarding,
    resetOnboarding,
  } = useAuth();
  const { unreadNotificationCount } = useMeeting();

  const [splashDone, setSplashDone] = useState(false);
  const [activeTab, setActiveTab] = useState('home');
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [profileSubView, setProfileSubView] = useState('main');

  // Overlay stack states
  const [overlayView, setOverlayView] = useState(null);
  const [createInitialProjectId, setCreateInitialProjectId] = useState('');
  const [joinPreselectedMeeting, setJoinPreselectedMeeting] = useState(null);
  const [joinInitialToken, setJoinInitialToken] = useState(() => readInitialInviteToken());
  const [liveCallSession, setLiveCallSession] = useState(null);
  const [summaryMeetingId, setSummaryMeetingId] = useState(null);

  // Clear workspace overlay state when logging out
  useEffect(() => {
    if (!user) {
      setOverlayView(null);
      setLiveCallSession(null);
      setSummaryMeetingId(null);
      setSelectedProjectId(null);
      setProfileSubView('main');
      setActiveTab('home');
    }
  }, [user]);

  // Deep-link to JoinMeetingScreen if URL includes ?meeting=<token>
  useEffect(() => {
    if (!user || isCheckingSession) return;
    const token = readInitialInviteToken();
    if (token) {
      setJoinInitialToken(token);
      setJoinPreselectedMeeting(null);
      setOverlayView('join');
      try {
        const cleanUrl = window.location.pathname;
        window.history.replaceState({}, '', cleanUrl);
      } catch {
        // Ignore history restriction
      }
    }
  }, [user, isCheckingSession]);

  const openCreateMeeting = useCallback((projectId = '') => {
    setCreateInitialProjectId(projectId || '');
    setOverlayView('create');
  }, []);

  const openJoinMeeting = useCallback((meeting = null, token = '') => {
    setJoinPreselectedMeeting(meeting || null);
    setJoinInitialToken(token || '');
    setOverlayView('join');
  }, []);

  const enterLiveRoom = useCallback((meeting, mediaConfig) => {
    setLiveCallSession({ meeting, mediaConfig });
    setOverlayView('live');
  }, []);

  const openSummary = useCallback((meetingId) => {
    setSummaryMeetingId(meetingId);
    setOverlayView('summary');
  }, []);

  const openProjectDetail = useCallback((projectId) => {
    setOverlayView(null);
    setActiveTab('projects');
    setSelectedProjectId(projectId);
  }, []);

  const handleSelectTab = useCallback((tab) => {
    setOverlayView(null);
    setActiveTab(tab);
    if (tab === 'projects') {
      setSelectedProjectId(null);
    }
    if (tab === 'profile') {
      setProfileSubView('main');
    }
  }, []);

  if (!splashDone) {
    return (
      <SplashScreen
        isReady={!isCheckingSession}
        onFinish={() => setSplashDone(true)}
      />
    );
  }

  if (!hasCompletedOnboarding) {
    return <OnboardingScreen onComplete={completeOnboarding} />;
  }

  if (!user) {
    return (
      <AuthScreens
        initialView="login"
        onAuthenticated={() => {
          setActiveTab('home');
        }}
      />
    );
  }

  // Full-screen overlay views (no bottom nav or desktop rail)
  if (overlayView === 'live' && liveCallSession?.meeting) {
    return (
      <LiveMeetingScreen
        meeting={liveCallSession.meeting}
        initialMediaConfig={liveCallSession.mediaConfig}
        onLeave={() => {
          setLiveCallSession(null);
          setOverlayView(null);
        }}
        onMeetingEnded={(endedMeetingId) => {
          setLiveCallSession(null);
          openSummary(endedMeetingId);
        }}
      />
    );
  }

  if (overlayView === 'create') {
    return (
      <CreateMeetingScreen
        initialProjectId={createInitialProjectId}
        onBack={() => setOverlayView(null)}
        onJoinMeetingNow={(meeting) => openJoinMeeting(meeting)}
      />
    );
  }

  if (overlayView === 'join') {
    return (
      <JoinMeetingScreen
        preselectedMeeting={joinPreselectedMeeting}
        initialToken={joinInitialToken}
        onBack={() => {
          setJoinPreselectedMeeting(null);
          setJoinInitialToken('');
          setOverlayView(null);
        }}
        onEnterLiveRoom={enterLiveRoom}
      />
    );
  }

  if (overlayView === 'summary' && summaryMeetingId) {
    return (
      <MeetingSummaryScreen
        meetingId={summaryMeetingId}
        onBack={() => {
          setSummaryMeetingId(null);
          setOverlayView(null);
        }}
        onOpenProject={(projId) => openProjectDetail(projId)}
      />
    );
  }

  const navItems = [
    { id: 'home', label: 'Home', Icon: Home },
    { id: 'projects', label: 'Projects', Icon: FolderKanban },
    { id: 'history', label: 'History', Icon: History },
    {
      id: 'notifications',
      label: 'Alerts',
      Icon: Bell,
      badge: unreadNotificationCount,
    },
    { id: 'profile', label: 'Profile', Icon: User },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#172033] flex flex-col lg:flex-row">
      {/* Desktop Left Navigation Rail */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-white border-r border-slate-200/80 z-30">
        <div className="px-5 py-5 border-b border-slate-100 flex items-center gap-3">
          <BrandLogo size={38} />
          <div className="min-w-0">
            <p className="font-display text-sm font-bold text-[#172033] truncate">
              OmniBridge Sync
            </p>
            <p className="text-[11px] text-[#64748B] truncate">
              Requirement Intelligence
            </p>
          </div>
        </div>

        <div className="px-4 pt-4 pb-2 space-y-2">
          {user.role === 'Developer' && (
            <button
              type="button"
              onClick={() => openCreateMeeting()}
              className="w-full min-h-[44px] px-4 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#6366F1] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm hover:opacity-95 transition"
            >
              <Plus className="w-4 h-4" />
              New Meeting
            </button>
          )}
          <button
            type="button"
            onClick={() => openJoinMeeting()}
            className="w-full min-h-[44px] px-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[#172033] text-sm font-semibold inline-flex items-center justify-center gap-2 transition"
          >
            <LogIn className="w-4 h-4 text-[#4F46E5]" />
            Join Meeting
          </button>
        </div>

        <nav className="flex-1 px-3 py-3 space-y-1" aria-label="Workspace Navigation">
          {navItems.map(({ id, label, Icon, badge }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectTab(id)}
                className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center justify-between text-sm font-medium transition ${
                  active
                    ? 'bg-indigo-50 text-[#4F46E5] font-semibold'
                    : 'text-[#64748B] hover:bg-slate-50 hover:text-[#172033]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4.5 h-4.5" />
                  {label}
                </span>
                {badge > 0 && (
                  <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#4F46E5] text-white text-[11px] font-bold inline-flex items-center justify-center tabular-nums">
                    {badge > 99 ? '99+' : badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100">
          <button
            type="button"
            onClick={() => handleSelectTab('profile')}
            className="w-full p-2.5 rounded-xl hover:bg-slate-50 flex items-center gap-3 text-left transition"
          >
            <Avatar name={user.fullName} src={user.avatarUrl} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#172033] truncate">
                {user.fullName}
              </p>
              <p className="text-[11px] text-[#64748B] capitalize truncate">
                {user.role}
              </p>
            </div>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 lg:pl-64 min-h-screen">
        {activeTab === 'home' && (
          <HomeScreen
            onCreateMeeting={() => openCreateMeeting()}
            onJoinMeeting={() => openJoinMeeting()}
            onViewProjects={() => handleSelectTab('projects')}
            onViewHistory={() => handleSelectTab('history')}
            onOpenNotifications={() => handleSelectTab('notifications')}
            onOpenProfile={() => handleSelectTab('profile')}
            onSelectMeetingToJoin={(meeting) => openJoinMeeting(meeting)}
            onOpenSummary={openSummary}
            onOpenProjectDetail={openProjectDetail}
          />
        )}

        {activeTab === 'projects' && (
          <ProjectsScreen
            selectedProjectId={selectedProjectId}
            onSelectProject={setSelectedProjectId}
            onBackToList={() => setSelectedProjectId(null)}
            onCreateMeetingForProject={(projectId) => openCreateMeeting(projectId)}
            onJoinMeeting={(meeting) => openJoinMeeting(meeting)}
            onOpenSummary={openSummary}
          />
        )}

        {activeTab === 'history' && (
          <MeetingHistoryScreen
            onJoinMeeting={(meeting) => openJoinMeeting(meeting)}
            onOpenSummary={openSummary}
            onOpenProject={openProjectDetail}
          />
        )}

        {activeTab === 'notifications' && (
          <NotificationsScreen
            onOpenMeeting={(meeting) => openJoinMeeting(meeting)}
            onOpenSummary={openSummary}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileRouter
            subView={profileSubView}
            onNavigateSubView={setProfileSubView}
            onReplayOnboarding={() => {
              resetOnboarding();
            }}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200/80 px-2 py-1.5 safe-area-bottom"
        aria-label="Mobile Navigation"
      >
        <div className="max-w-lg mx-auto grid grid-cols-5 gap-1">
          {navItems.map(({ id, label, Icon, badge }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectTab(id)}
                className={`relative min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition ${
                  active
                    ? 'text-[#4F46E5] bg-indigo-50/70 font-semibold'
                    : 'text-[#64748B] hover:text-[#172033]'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" />
                  {badge > 0 && (
                    <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-bold inline-flex items-center justify-center tabular-nums">
                      {badge > 9 ? '9+' : badge}
                    </span>
                  )}
                </div>
                <span className="truncate max-w-full px-1">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MeetingProvider>
        <AppRouter />
      </MeetingProvider>
    </AuthProvider>
  );
}
