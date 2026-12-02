import {
  AlertCircle,
  ArrowLeft,
  Bell,
  Camera,
  CheckCircle2,
  ChevronRight,
  HelpCircle,
  Info,
  KeyRound,
  Loader2,
  LogOut,
  RotateCcw,
  Settings,
  Shield,
  UserPen,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { Avatar } from '../../components/Avatar.jsx';
import { BrandLogo } from '../../components/BrandLogo.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { authService } from '../../services/authService.js';
import { validateFullName, validatePasswordPolicy } from '../../utils/validators.js';

export function ProfileRouter({ subView, onNavigateSubView, onReplayOnboarding }) {
  if (subView === 'edit') {
    return <EditProfileScreen onBack={() => onNavigateSubView('main')} />;
  }
  if (subView === 'settings') {
    return (
      <SettingsScreen
        onBack={() => onNavigateSubView('main')}
        onOpenEdit={() => onNavigateSubView('edit')}
        onOpenHelp={() => onNavigateSubView('help')}
        onOpenAbout={() => onNavigateSubView('about')}
      />
    );
  }
  if (subView === 'help') {
    return <HelpSupportScreen onBack={() => onNavigateSubView('main')} />;
  }
  if (subView === 'about') {
    return (
      <AboutScreen
        onBack={() => onNavigateSubView('main')}
        onReplayOnboarding={onReplayOnboarding}
      />
    );
  }
  return <ProfileMainScreen onNavigateSubView={onNavigateSubView} />;
}

function ProfileMainScreen({ onNavigateSubView }) {
  const { user, logout, updateProfile } = useAuth();
  const fileInputRef = useRef(null);
  const [photoStatus, setPhotoStatus] = useState(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  if (!user) return null;

  const memberSince = new Date(user.createdAt).toLocaleDateString([], {
    month: 'long',
    year: 'numeric',
  });

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
      setPhotoStatus('Select a JPG, PNG, WEBP, or GIF image.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        try {
          await updateProfile({ avatarUrl: reader.result });
          setPhotoStatus('Profile picture updated.');
        } catch {
          setPhotoStatus('Unable to save picture.');
        }
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="min-h-full bg-[#F8FAFC] pb-24 lg:pb-10">
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 py-3.5">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <h1 className="font-display text-xl font-bold text-[#172033]">Profile</h1>
          <button
            type="button"
            onClick={() => onNavigateSubView('settings')}
            aria-label="Open Settings"
            className="min-w-[44px] min-h-[44px] rounded-xl hover:bg-slate-100 flex items-center justify-center"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-5">
        <section className="bg-white rounded-3xl border border-slate-200/80 p-6 flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
          <div className="relative">
            <Avatar src={user.avatarUrl} name={user.fullName} size="xl" />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Change photo"
              className="absolute -bottom-1 -right-1 w-9 h-9 rounded-full bg-[#4F46E5] text-white border-2 border-white flex items-center justify-center"
            >
              <Camera className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 min-w-0">
            <h2 className="font-display text-xl font-bold text-[#172033] truncate">{user.fullName}</h2>
            <p className="text-sm text-[#64748B] truncate">{user.email}</p>
            <p className="text-xs text-[#4F46E5] font-medium mt-1.5">
              {user.role} · {user.title} · Joined {memberSince}
            </p>
            {user.bio && <p className="mt-2 text-sm text-[#64748B]">{user.bio}</p>}
            {photoStatus && <p className="mt-2 text-xs text-[#4F46E5] font-medium">{photoStatus}</p>}
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
          <MenuRow
            icon={UserPen}
            label="Edit Profile & Password"
            description="Name, title, photo, and security credentials"
            onClick={() => onNavigateSubView('edit')}
          />
          <MenuRow
            icon={Bell}
            label="Notification & Privacy Settings"
            description="Meeting alerts, read receipts, and online presence"
            onClick={() => onNavigateSubView('settings')}
          />
          <MenuRow
            icon={Shield}
            label="Recording Consent Information"
            description="Explicit participant consent and retention rules"
            onClick={() => onNavigateSubView('help')}
          />
          <MenuRow
            icon={HelpCircle}
            label="Help and Support"
            description="WebRTC, Speech-to-Text, and AI Requirement Engine FAQs"
            onClick={() => onNavigateSubView('help')}
          />
          <MenuRow
            icon={Info}
            label="About OmniBridge Sync"
            description="System architecture and onboarding tour"
            onClick={() => onNavigateSubView('about')}
          />
        </section>

        <button
          type="button"
          disabled={isLoggingOut}
          onClick={async () => {
            setIsLoggingOut(true);
            await logout();
            setIsLoggingOut(false);
          }}
          className="w-full min-h-[50px] px-5 rounded-2xl bg-white border border-red-200 hover:bg-red-50 text-[#EF4444] font-medium text-sm flex items-center justify-center gap-2"
        >
          {isLoggingOut ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogOut className="w-4 h-4" />}
          <span>Logout</span>
        </button>
      </div>
    </div>
  );
}

function MenuRow({ icon: Icon, label, description, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full px-4 sm:px-5 py-4 flex items-center gap-3.5 text-left hover:bg-slate-50 transition-colors"
    >
      <div className="w-10 h-10 rounded-xl bg-slate-100 text-[#172033] flex items-center justify-center shrink-0">
        <Icon className="w-5 h-5" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-[#172033]">{label}</p>
        <p className="text-xs text-[#64748B] truncate mt-0.5">{description}</p>
      </div>
      <ChevronRight className="w-4 h-4 text-[#64748B] shrink-0" />
    </button>
  );
}

function EditProfileScreen({ onBack }) {
  const { user, updateProfile } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [title, setTitle] = useState(user?.title || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [msg, setMsg] = useState(null);
  const [saving, setSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState(null);

  if (!user) return null;

  const handleSave = async (e) => {
    e.preventDefault();
    setMsg(null);
    const err = validateFullName(fullName);
    if (err) {
      setMsg({ type: 'error', text: err });
      return;
    }
    setSaving(true);
    try {
      await updateProfile({ fullName, title, bio });
      setMsg({ type: 'success', text: 'Profile updated.' });
    } catch (e2) {
      setMsg({ type: 'error', text: e2 instanceof Error ? e2.message : 'Save failed.' });
    } finally {
      setSaving(false);
    }
  };

  const handlePassword = async (e) => {
    e.preventDefault();
    setPwdMsg(null);
    const err = validatePasswordPolicy(newPassword);
    if (err) {
      setPwdMsg({ type: 'error', text: err });
      return;
    }
    try {
      const m = await authService.changePassword(currentPassword, newPassword);
      setPwdMsg({ type: 'success', text: m });
      setCurrentPassword('');
      setNewPassword('');
    } catch (e2) {
      setPwdMsg({ type: 'error', text: e2 instanceof Error ? e2.message : 'Update failed.' });
    }
  };

  return (
    <div className="min-h-full bg-[#F8FAFC] pb-24 lg:pb-10">
      <SubHeader title="Edit Profile" onBack={onBack} />
      <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        <form onSubmit={handleSave} className="bg-white rounded-3xl border border-slate-200/80 p-6 space-y-4">
          {msg && <AlertBox type={msg.type} text={msg.text} />}
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Full Name"
            className="w-full min-h-[46px] px-4 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm"
          />
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title / Role"
            className="w-full min-h-[46px] px-4 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm"
          />
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Bio"
            className="w-full px-4 py-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm"
          />
          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[48px] rounded-xl bg-[#4F46E5] text-white text-sm font-medium"
          >
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </form>

        <form onSubmit={handlePassword} className="bg-white rounded-3xl border border-slate-200/80 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-[#4F46E5]" />
            <h2 className="font-display text-base font-semibold">Change Password</h2>
          </div>
          {user.isDemo ? (
            <p className="text-xs text-[#64748B]">Disabled for shared Demo Workspace accounts.</p>
          ) : (
            <>
              {pwdMsg && <AlertBox type={pwdMsg.type} text={pwdMsg.text} />}
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Current Password"
                className="w-full min-h-[46px] px-4 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm"
              />
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New Password"
                className="w-full min-h-[46px] px-4 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm"
              />
              <button type="submit" className="w-full min-h-[46px] rounded-xl bg-slate-900 text-white text-sm font-medium">
                Update Password
              </button>
            </>
          )}
        </form>
      </div>
    </div>
  );
}

function SettingsScreen({ onBack, onOpenEdit, onOpenHelp, onOpenAbout }) {
  const { user, updateProfile, logout } = useAuth();
  if (!user) return null;

  const togglePref = (key) => {
    updateProfile({ preferences: { [key]: !user.preferences[key] } }).catch(() => {});
  };

  return (
    <div className="min-h-full bg-[#F8FAFC] pb-24 lg:pb-10">
      <SubHeader title="Settings" onBack={onBack} />
      <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-6 space-y-5">
        <section className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
          <MenuRow icon={UserPen} label="Edit Account" description="Update name, title, and password" onClick={onOpenEdit} />
          <MenuRow icon={HelpCircle} label="Help & Recording Consent" description="FAQs and consent details" onClick={onOpenHelp} />
          <MenuRow icon={Info} label="About OmniBridge Sync" description="Platform architecture" onClick={onOpenAbout} />
        </section>

        <section className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
          <h2 className="font-display text-sm font-semibold">Preferences</h2>
          <SwitchRow
            label="Meeting & Requirement Notifications"
            checked={user.preferences.pushNotifications}
            onToggle={() => togglePref('pushNotifications')}
          />
          <SwitchRow
            label="Show Online Presence"
            checked={user.preferences.showOnlineStatus}
            onToggle={() => togglePref('showOnlineStatus')}
          />
        </section>

        <button
          type="button"
          onClick={() => logout()}
          className="w-full min-h-[48px] rounded-2xl bg-white border border-red-200 text-[#EF4444] font-medium text-sm"
        >
          Logout
        </button>
      </div>
    </div>
  );
}

function SwitchRow({ label, checked, onToggle }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-sm font-medium text-[#172033]">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={onToggle}
        className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${
          checked ? 'bg-[#4F46E5]' : 'bg-slate-200'
        }`}
      >
        <span
          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

function HelpSupportScreen({ onBack }) {
  return (
    <div className="min-h-full bg-[#F8FAFC] pb-24 lg:pb-10">
      <SubHeader title="Help & Recording Policy" onBack={onBack} />
      <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-6 space-y-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4 text-sm text-[#64748B]">
          <div>
            <h2 className="font-display font-semibold text-[#172033]">Recording Consent Policy</h2>
            <p className="mt-1">
              OmniBridge Sync never records secretly. Before capturing audio or video, an explicit consent dialog is shown and a live REC indicator is broadcast to all meeting participants. Recordings are saved securely on the server and accessible only to authorized project participants.
            </p>
          </div>
          <div>
            <h2 className="font-display font-semibold text-[#172033]">Speaker-Attributed Speech-to-Text</h2>
            <p className="mt-1">
              Each participant&apos;s audio stream is transcribed under their authenticated Client or Developer session so transcript attribution stays accurate without assuming every utterance belongs to the client.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function AboutScreen({ onBack, onReplayOnboarding }) {
  return (
    <div className="min-h-full bg-[#F8FAFC] pb-24 lg:pb-10">
      <SubHeader title="About OmniBridge Sync" onBack={onBack} />
      <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-6 space-y-5">
        <div className="bg-white rounded-3xl border border-slate-200/80 p-8 text-center flex flex-col items-center">
          <BrandLogo size={64} />
          <h2 className="mt-4 font-display text-2xl font-bold text-[#172033]">OmniBridge Sync</h2>
          <p className="mt-1 text-sm font-medium text-[#4F46E5]">
            Better Conversations. Clearer Requirements.
          </p>
          <p className="mt-4 text-sm text-[#64748B] max-w-md">
            AI-powered live meeting, WebRTC video communication, speech transcription, and software requirement intelligence platform.
          </p>
          <button
            type="button"
            onClick={onReplayOnboarding}
            className="mt-5 min-h-[44px] px-4 rounded-xl bg-indigo-50 text-[#4F46E5] text-sm font-medium inline-flex items-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Replay Onboarding</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function SubHeader({ title, onBack }) {
  return (
    <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 py-3.5">
      <div className="max-w-3xl mx-auto flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-w-[44px] min-h-[44px] -ml-1 rounded-xl hover:bg-slate-100 flex items-center justify-center"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="font-display text-lg font-bold text-[#172033]">{title}</h1>
      </div>
    </header>
  );
}

function AlertBox({ type, text }) {
  const ok = type === 'success';
  return (
    <div
      className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
        ok ? 'bg-green-50 border-green-200 text-[#16A34A]' : 'bg-red-50 border-red-200 text-[#EF4444]'
      }`}
    >
      {ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
      <span>{text}</span>
    </div>
  );
}
