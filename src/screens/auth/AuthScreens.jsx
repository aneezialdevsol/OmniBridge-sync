import {
  AlertCircle,
  ArrowLeft,
  Briefcase,
  CheckCircle2,
  Code2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  User,
} from 'lucide-react';
import { useState } from 'react';
import { BrandLogo } from '../../components/BrandLogo.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { authService } from '../../services/authService.js';
import { isValidEmail, validateFullName, validatePasswordPolicy } from '../../utils/validators.js';

export function AuthScreens({ initialView = 'login', onAuthenticated }) {
  const [view, setView] = useState(initialView);

  if (view === 'signup') {
    return (
      <SignupScreen
        onNavigateLogin={() => setView('login')}
        onSuccess={onAuthenticated}
      />
    );
  }
  if (view === 'forgot') {
    return <ForgotPasswordScreen onBack={() => setView('login')} />;
  }
  return (
    <LoginScreen
      onNavigateSignup={() => setView('signup')}
      onNavigateForgot={() => setView('forgot')}
      onSuccess={onAuthenticated}
    />
  );
}

function LoginScreen({ onNavigateSignup, onNavigateForgot, onSuccess }) {
  const { login, demoLogin } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [demoLoadingKey, setDemoLoadingKey] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Password cannot be empty.');
      return;
    }
    setIsSubmitting(true);
    try {
      await login(email, password, rememberMe);
      onSuccess?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDemoLogin = async (accountKey) => {
    setError(null);
    setDemoLoadingKey(accountKey);
    try {
      await demoLogin(accountKey, rememberMe);
      onSuccess?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo sign-in unavailable.');
    } finally {
      setDemoLoadingKey(null);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#F8FAFC] flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="hidden lg:flex lg:col-span-5 flex-col justify-between p-8 rounded-3xl bg-gradient-to-br from-[#4F46E5] via-[#6366F1] to-[#8B5CF6] text-white min-h-[540px]">
          <div>
            <div className="flex items-center gap-3">
              <BrandLogo size={42} variant="light" />
              <span className="font-display font-bold text-xl tracking-tight">OmniBridge Sync</span>
            </div>
            <h2 className="mt-10 font-display text-3xl font-bold leading-tight text-balance">
              Turn client–developer meetings into clear software requirements.
            </h2>
            <p className="mt-4 text-sm text-indigo-100 leading-relaxed">
              Run live WebRTC video calls, stream real-time speech transcription, detect requirement ambiguity, and track approved specs.
            </p>
          </div>

          <div className="pt-6 border-t border-white/20 text-xs text-indigo-100/90 space-y-1">
            <p className="font-medium text-white">End-to-End Requirement Intelligence</p>
            <p>Generate link · Live Video Call · Speech-to-Text · FR/NFR Analysis · Summary</p>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 sm:p-10">
          <div className="flex items-center gap-3 lg:hidden mb-6">
            <BrandLogo size={40} />
            <div>
              <p className="font-display font-bold text-lg text-[#172033]">OmniBridge Sync</p>
              <p className="text-xs text-[#64748B]">Better Conversations. Clearer Requirements.</p>
            </div>
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#172033] tracking-tight">
            Welcome Back
          </h1>
          <p className="mt-1.5 text-sm text-[#64748B]">
            Sign in to host or join live requirement meetings.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-5 p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-sm text-[#EF4444]"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            <div>
              <label htmlFor="login-email" className="block text-sm font-medium text-[#172033] mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#172033] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/25 focus:border-[#4F46E5]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-medium text-[#172033] mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full min-h-[46px] pl-10 pr-12 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#172033] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/25 focus:border-[#4F46E5]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-[#64748B]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2.5 min-h-[44px] cursor-pointer text-sm text-[#64748B]">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-[#4F46E5]"
                />
                <span>Remember Me</span>
              </label>

              <button
                type="button"
                onClick={onNavigateForgot}
                className="min-h-[44px] px-1 text-sm font-medium text-[#4F46E5] hover:text-[#4338CA]"
              >
                Forgot Password?
              </button>
            </div>

            <button
              type="submit"
              disabled={isSubmitting || Boolean(demoLoadingKey)}
              className="w-full min-h-[48px] rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] disabled:opacity-60 text-white font-medium text-sm flex items-center justify-center gap-2 shadow-sm shadow-[#4F46E5]/20 transition-all"
            >
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              <span>{isSubmitting ? 'Signing In...' : 'Login'}</span>
            </button>
          </form>

          <div className="mt-7 pt-6 border-t border-slate-200/80">
            <div className="flex items-center justify-between gap-2 mb-3">
              <p className="text-xs font-medium text-[#172033]">Demo Mode Workspace</p>
              <p className="text-xs text-[#64748B]">Test Client–Developer calls</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={isSubmitting || Boolean(demoLoadingKey)}
                onClick={() => handleDemoLogin('client')}
                className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#F8FAFC] hover:bg-indigo-50/70 border border-slate-200 text-left flex items-center gap-3"
              >
                <div className="w-9 h-9 rounded-full bg-indigo-100 text-[#4F46E5] flex items-center justify-center shrink-0">
                  {demoLoadingKey === 'client' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Briefcase className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#172033] truncate">Demo Client</p>
                  <p className="text-xs text-[#64748B] truncate">Sarah Jenkins</p>
                </div>
              </button>

              <button
                type="button"
                disabled={isSubmitting || Boolean(demoLoadingKey)}
                onClick={() => handleDemoLogin('developer')}
                className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#F8FAFC] hover:bg-indigo-50/70 border border-slate-200 text-left flex items-center gap-3"
              >
                <div className="w-9 h-9 rounded-full bg-violet-100 text-[#7C3AED] flex items-center justify-center shrink-0">
                  {demoLoadingKey === 'developer' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Code2 className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#172033] truncate">Demo Developer</p>
                  <p className="text-xs text-[#64748B] truncate">Anees Tariq</p>
                </div>
              </button>
            </div>
          </div>

          <p className="mt-6 text-center text-sm text-[#64748B]">
            Don&apos;t have an account?{' '}
            <button
              type="button"
              onClick={onNavigateSignup}
              className="font-medium text-[#4F46E5] hover:text-[#4338CA] min-h-[44px] px-1"
            >
              Sign Up
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}

function SignupScreen({ onNavigateLogin, onSuccess }) {
  const { signup } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    const nameErr = validateFullName(fullName);
    if (nameErr) {
      setError(nameErr);
      return;
    }
    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    const pwdErr = validatePasswordPolicy(password);
    if (pwdErr) {
      setError(pwdErr);
      return;
    }
    if (password !== confirmPassword) {
      setError('Confirm password does not match.');
      return;
    }
    if (!role) {
      setError('Please choose Client or Developer.');
      return;
    }
    if (!acceptedTerms) {
      setError('Please accept the Terms and Conditions.');
      return;
    }

    setIsSubmitting(true);
    try {
      await signup({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        role,
        acceptedTerms,
      });
      onSuccess?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#F8FAFC] flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-xl bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 sm:p-10">
        <div className="flex items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-3">
            <BrandLogo size={38} />
            <span className="font-display font-bold text-lg text-[#172033]">OmniBridge Sync</span>
          </div>
          <button
            type="button"
            onClick={onNavigateLogin}
            className="min-h-[44px] px-3 text-sm font-medium text-[#4F46E5]"
          >
            Login
          </button>
        </div>

        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#172033] tracking-tight">
          Create Your Account
        </h1>
        <p className="mt-1.5 text-sm text-[#64748B]">
          Register as a Client or Developer to join live requirement sessions.
        </p>

        {error && (
          <div
            role="alert"
            className="mt-5 p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-sm text-[#EF4444]"
          >
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          <div>
            <label htmlFor="signup-name" className="block text-sm font-medium text-[#172033] mb-1.5">
              Full Name
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="signup-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Anees Tariq"
                className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#172033]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="signup-email" className="block text-sm font-medium text-[#172033] mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="signup-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#172033]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="signup-password" className="block text-sm font-medium text-[#172033] mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="signup-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 8 chars, A-z, 0-9"
                  className="w-full min-h-[46px] pl-10 pr-11 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#172033]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-0.5 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-[#64748B]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="signup-confirm" className="block text-sm font-medium text-[#172033] mb-1.5">
                Confirm Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="signup-confirm"
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat password"
                  className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#172033]"
                />
              </div>
            </div>
          </div>

          <div>
            <span className="block text-sm font-medium text-[#172033] mb-2">Role</span>
            <div className="grid grid-cols-2 gap-3" role="radiogroup">
              {['Client', 'Developer'].map((option) => {
                const selected = role === option;
                const Icon = option === 'Client' ? Briefcase : Code2;
                return (
                  <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setRole(option)}
                    className={`min-h-[72px] p-3.5 rounded-2xl border text-left transition-all flex items-start gap-3 ${
                      selected
                        ? 'bg-indigo-50/70 border-[#4F46E5] ring-2 ring-[#4F46E5]/15'
                        : 'bg-[#F8FAFC] border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        selected ? 'bg-[#4F46E5] text-white' : 'bg-white border border-slate-200 text-[#64748B]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#172033]">{option}</p>
                      <p className="text-xs text-[#64748B] mt-0.5">
                        {option === 'Client' ? 'Join meetings & clarify' : 'Host & review specs'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex items-center gap-3 min-h-[44px] cursor-pointer text-sm text-[#64748B]">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-[#4F46E5]"
            />
            <span>I accept the Terms &amp; Conditions and recording consent policy.</span>
          </label>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full min-h-[48px] rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white font-medium text-sm flex items-center justify-center gap-2"
          >
            {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            <span>{isSubmitting ? 'Creating Account...' : 'Create Account'}</span>
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#64748B]">
          Already have an account?{' '}
          <button type="button" onClick={onNavigateLogin} className="font-medium text-[#4F46E5]">
            Login
          </button>
        </p>
      </div>
    </div>
  );
}

function ForgotPasswordScreen({ onBack }) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    setIsSubmitting(true);
    try {
      const msg = await authService.forgotPassword(email);
      setSuccessMessage(msg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit request.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#F8FAFC] flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 sm:p-9">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] -ml-2 px-2 inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#172033]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Login</span>
        </button>

        <h1 className="mt-4 font-display text-2xl font-bold text-[#172033]">Reset Password</h1>
        <p className="mt-1.5 text-sm text-[#64748B]">
          Enter your email to request password recovery.
        </p>

        {error && (
          <div className="mt-5 p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-sm text-[#EF4444]">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {successMessage && (
          <div className="mt-5 p-3.5 rounded-xl bg-green-50 border border-green-200 flex items-start gap-2.5 text-sm text-[#16A34A]">
            <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            className="w-full min-h-[46px] px-4 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#172033]"
          />
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full min-h-[48px] rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white font-medium text-sm"
          >
            {isSubmitting ? 'Submitting...' : 'Send Recovery Request'}
          </button>
        </form>
      </div>
    </div>
  );
}
