import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {
  addDoc, collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc,
  runTransaction, updateDoc, where, deleteDoc,
} from 'firebase/firestore';
import {
  ArrowRight, BookOpen, CalendarDays, CheckCircle2, ChevronRight, CircleUserRound,
  GraduationCap, LayoutDashboard, LogOut, Menu, Search, Users, X, Wallet,
  Clock3, Star, Award, Trash2, Plus, Bell, UserRound, Sparkles,
} from 'lucide-react';
import { db } from './firebase/config';
import ProtectedRoute, { RouteLoadingScreen } from './components/ProtectedRoute';
import { AuthProvider, useAuth } from './context/AuthContext';
import { friendlyAuthError, getRolePath, validateRoleEmail } from './utils/authHelpers';
import { getInitials } from './utils/stringUtils';
import {
  DEFAULT_TIME_SUGGESTIONS, formatTime, isSlotBooked, normalizeAvailability, normalizeTime,
} from './utils/availability';
import { createBooking, updateTeacherBookingStatus } from './services/bookingService';
import {
  subscribeToAlumniClasses, subscribeToBookings, subscribeToEnrollments, subscribeToPublishedClasses,
  subscribeToTeacherReservations,
} from './services/firestoreService';
import { createClassEnrollment } from './services/enrollmentService';
import { loadAiDiscoveryData } from './services/aiDiscoveryService';
import LearnerAiAssistant from './components/LearnerAiAssistant';
import {
  analyzeLearningGoal, matchAlumniClasses, matchTeachers, recommendSkills,
} from './utils/aiRecommendation';

function cx(...classes) { return classes.filter(Boolean).join(' '); }
function formatDate(value) {
  if (!value) return 'Not set';
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
function rupees(value) { return `₹${Number(value || 0).toLocaleString('en-IN')}`; }
function normalizeTeacherSkills(value, baseFee) {
  const parsedFee = baseFee === '' || baseFee === null || baseFee === undefined ? Number.NaN : Number(baseFee);
  const fallbackFee = Number.isFinite(parsedFee) && parsedFee >= 0 ? parsedFee : null;
  if (!Array.isArray(value)) return [];
  return value.map((skill) => {
    if (typeof skill === 'string') {
      const name = skill.trim();
      return name ? { name, description: '', fee: fallbackFee } : null;
    }
    if (!skill || typeof skill.name !== 'string' || !skill.name.trim()) return null;
    const skillFee = skill.fee === '' || skill.fee === null || skill.fee === undefined
      ? Number.NaN
      : Number(skill.fee);
    return {
      name: skill.name.trim(),
      description: typeof skill.description === 'string' ? skill.description : '',
      fee: Number.isFinite(skillFee) && skillFee >= 0 ? skillFee : fallbackFee,
    };
  }).filter(Boolean);
}

function Logo({ light = false }) {
  return <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="flex items-center gap-2" aria-label="Skill Swap home">
    <span className={cx('grid h-9 w-9 place-items-center rounded-lg', light ? 'bg-white text-[#A63D40]' : 'bg-[#A63D40] text-white')}>
      <BookOpen size={19} strokeWidth={2.2} />
    </span>
    <span className={cx('text-xl font-bold tracking-tight', light ? 'text-white' : 'text-[#292725]')}>Skill Swap</span>
  </button>;
}

function Navbar({ profile }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  return <header className="sticky top-0 z-40 border-b border-[#E8E0D3] bg-[#F8F5EF]/95 backdrop-blur">
    <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 lg:px-8">
      <Logo />
      <nav className="hidden items-center gap-8 text-sm font-medium text-[#68635E] md:flex">
        <button onClick={() => navigate('/')}>Home</button>
        <button onClick={() => navigate('/learner/explore')}>Explore Skills</button>
        <button onClick={() => document.getElementById('about')?.scrollIntoView()}>About</button>
      </nav>
      {profile ? <button onClick={() => navigate(`/${profile.role}`)} className="hidden rounded-lg border border-[#D9D0C2] bg-white px-4 py-2 text-sm font-semibold md:block">Dashboard</button>
        : <button onClick={() => navigate('/login')} className="hidden rounded-lg border border-[#D9D0C2] bg-white px-5 py-2 text-sm font-semibold md:block">Login</button>}
      <button onClick={() => setOpen(!open)} className="md:hidden" aria-label="Toggle menu">{open ? <X /> : <Menu />}</button>
    </div>
    {open && <div className="border-t border-[#E8E0D3] bg-white px-5 py-4 md:hidden">
      <button className="block w-full py-2 text-left" onClick={() => navigate('/')}>Home</button>
      <button className="block w-full py-2 text-left" onClick={() => { navigate('/learner/explore'); setOpen(false); }}>Explore Skills</button>
      <button className="block w-full py-2 text-left" onClick={() => navigate(profile ? `/${profile.role}` : '/login')}>{profile ? 'Dashboard' : 'Login'}</button>
    </div>}
  </header>;
}

function Home({ profile }) {
  const navigate = useNavigate();
  const roleCards = [
    { role: 'learner', title: 'Learner', icon: GraduationCap, text: 'Find teachers and join alumni-led classes.', button: 'Continue as Learner' },
    { role: 'teacher', title: 'Teacher', icon: BookOpen, text: 'Share your expertise and earn by teaching.', button: 'Continue as Teacher' },
    { role: 'alumni', title: 'Alumni', icon: Users, text: 'Create group classes and guide the next generation.', button: 'Continue as Alumni' },
  ];
  const chooseRole = (role) => navigate(profile ? `/${profile.role}` : `/register/${role}`);
  const goSearch = () => navigate('/learner/explore');
  return <div className="min-h-screen bg-[#F8F5EF]">
    <Navbar profile={profile} />
    <main>
      <section className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-14 lg:grid-cols-[1.15fr_.85fr] lg:px-8 lg:py-20">
        <div>
          <span className="mb-5 inline-flex rounded-full border border-[#D9D0C2] bg-white px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-[#A63D40]">XIME learning community</span>
          <h1 className="max-w-3xl text-5xl font-bold leading-[1.05] tracking-tight text-[#292725] sm:text-6xl lg:text-[68px]">Share Your Skills.<br /><span className="text-[#A63D40]">Learn Something New.</span></h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-[#716B65]">Connect with teachers, discover new skills, and learn from experienced alumni.</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <button onClick={goSearch} className="flex items-center justify-center gap-2 rounded-lg bg-[#A63D40] px-6 py-3.5 font-semibold text-white shadow-sm hover:bg-[#8F3033]">Explore Skills <ArrowRight size={18} /></button>
            <button onClick={() => navigate(profile ? `/${profile.role}` : '/register/learner')} className="rounded-lg border border-[#D8CFC1] bg-white px-6 py-3.5 font-semibold hover:border-[#A63D40]">Get Started</button>
          </div>
        </div>
        <div className="relative hidden lg:block">
          <div className="absolute -left-8 top-10 h-24 w-24 rounded-full bg-[#EDE4D6]" />
          <div className="ml-auto w-[88%] rounded-[28px] border border-[#E2D9CA] bg-[#F0EBE2] p-5 shadow-[0_20px_50px_rgba(70,55,38,.10)]">
            <div className="rounded-2xl bg-white p-5">
              <div className="flex items-center justify-between"><div><p className="text-xs font-bold uppercase text-[#A63D40]">Live sessions</p><p className="mt-1 text-2xl font-bold">Learn together</p></div><span className="grid h-12 w-12 place-items-center rounded-full bg-[#F1E7E4] text-[#A63D40]"><Users /></span></div>
              <div className="mt-6 space-y-3">
                {[['Python Workshop', '18 learners'], ['UI/UX Fundamentals', '12 learners'], ['Java Interview Prep', '9 learners']].map((item, i) => <div key={item[0]} className="flex items-center justify-between rounded-xl border border-[#EEE7DB] p-3"><div className="flex items-center gap-3"><span className={cx('grid h-9 w-9 place-items-center rounded-lg text-xs font-bold', i === 0 ? 'bg-[#E7F0EA] text-[#4D735B]' : i === 1 ? 'bg-[#F1E7E4] text-[#A63D40]' : 'bg-[#EEEAF6] text-[#675A87]')}>{i + 1}</span><span className="text-sm font-semibold">{item[0]}</span></div><span className="text-xs text-[#817970]">{item[1]}</span></div>)}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="explore" className="mx-auto max-w-7xl px-5 pb-16 lg:px-8">
        <div className="mb-6 flex items-end justify-between"><div><p className="text-sm font-bold text-[#A63D40]">Choose your path</p><h2 className="mt-2 text-3xl font-bold">Start with your role</h2></div></div>
        <div className="grid gap-5 md:grid-cols-3">
          {roleCards.map(({ role, title, icon: Icon, text, button }) => <article key={role} className="rounded-2xl border border-[#E4DBCC] bg-white p-7 shadow-[0_8px_25px_rgba(69,57,42,.05)] transition hover:-translate-y-1 hover:shadow-[0_14px_35px_rgba(69,57,42,.09)]">
            <span className="grid h-12 w-12 place-items-center rounded-xl bg-[#F1E7E4] text-[#A63D40]"><Icon size={23} /></span>
            <h3 className="mt-5 text-xl font-bold">{title}</h3><p className="mt-2 min-h-12 text-sm leading-6 text-[#756F68]">{text}</p>
            <button onClick={() => chooseRole(role)} className="mt-5 flex w-full items-center justify-between rounded-lg border border-[#DDD3C4] px-4 py-3 text-sm font-bold hover:border-[#A63D40] hover:text-[#A63D40]">{button}<ChevronRight size={17} /></button>
          </article>)}
        </div>
      </section>

      <section id="about" className="border-y border-[#E7DFD2] bg-[#F0EBE2]">
        <div className="mx-auto max-w-7xl px-5 py-16 lg:px-8">
          <div className="text-center"><p className="text-sm font-bold text-[#A63D40]">Simple and practical</p><h2 className="mt-2 text-3xl font-bold">How it works</h2></div>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[['01', 'Discover', 'Search skills and find the right teacher or alumni class.'], ['02', 'Book & Join', 'Choose a session or pay to join a published group class.'], ['03', 'Learn & Grow', 'Attend your class and build skills with your community.']].map((step) => <div key={step[0]} className="rounded-xl bg-white p-6"><span className="text-sm font-bold text-[#A63D40]">{step[0]}</span><h3 className="mt-4 text-lg font-bold">{step[1]}</h3><p className="mt-2 text-sm leading-6 text-[#756F68]">{step[2]}</p></div>)}
          </div>
        </div>
      </section>
    </main>
  </div>;
}

function AuthPage({ mode, profile }) {
  const navigate = useNavigate();
  const location = useLocation();
  const returnToExplore = location.state?.from === '/learner/explore';
  const { authLoading, profileLoading, profileStatus, isLoggingIn, isRegistering, login, register, googleSignIn, resetPassword: sendResetPassword } = useAuth();
  const parts = window.location.pathname.split('/');
  const requestedRole = parts[2] || 'learner';
  const [role, setRole] = useState(['learner', 'teacher', 'alumni'].includes(requestedRole) ? requestedRole : 'learner');
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [forgot, setForgot] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const loading = isLoggingIn || isRegistering || submitting;

  useEffect(() => {
    if (profile && !authLoading && !profileLoading && !loading && !error) {
      navigate(returnToExplore ? '/learner/explore' : getRolePath(profile.role), { replace: true });
    }
  }, [authLoading, error, loading, navigate, profile, profileLoading, returnToExplore]);

  if (authLoading || profileLoading) return <RouteLoadingScreen />;

  const submit = async (event) => {
    event.preventDefault(); setError('');
    if (mode === 'register' && !validateRoleEmail(form.email, role)) { setError(role === 'alumni' ? 'Enter a valid email address.' : 'Learners and teachers must use an @xime.org email.'); return; }
    if (mode === 'register' && form.password !== form.confirm) { setError('Passwords do not match.'); return; }
    setSubmitting(true);
    try {
      if (mode === 'register') {
        const createdProfile = await register({ role, fullName: form.name, email: form.email, password: form.password });
        navigate(returnToExplore ? '/learner/explore' : getRolePath(createdProfile.role), { replace: true });
      } else {
        const loadedProfile = await login({ email: form.email, password: form.password });
        navigate(returnToExplore ? '/learner/explore' : getRolePath(loadedProfile.role), { replace: true });
      }
    } catch (err) { setError(friendlyAuthError(err)); } finally { setSubmitting(false); }
  };
  const googleLogin = async () => {
    setError(''); setSubmitting(true);
    try {
      const loadedProfile = await googleSignIn({ role, registration: mode === 'register' });
      navigate(returnToExplore ? '/learner/explore' : getRolePath(loadedProfile.role), { replace: true });
    } catch (err) { setError(friendlyAuthError(err)); } finally { setSubmitting(false); }
  };
  const resetPassword = async () => {
    if (!form.email) { setError('Enter your email first.'); return; }
    try { await sendResetPassword(form.email); setError('Password reset email sent. Please check your inbox.'); }
    catch (err) { setError(friendlyAuthError(err)); }
  };
  return <div className="min-h-screen bg-[#F8F5EF]">
    <header className="mx-auto max-w-7xl px-5 py-5 lg:px-8"><Logo /></header>
    <main className="mx-auto grid max-w-6xl px-5 py-8 lg:grid-cols-[.85fr_1.15fr] lg:px-8">
      <div className="hidden rounded-l-2xl bg-[#292725] p-10 text-white lg:block">
        <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#D9BABA]">Skill Swap</p><h2 className="mt-5 text-4xl font-bold leading-tight">Learn from people who know.</h2><p className="mt-5 max-w-sm text-sm leading-7 text-[#CCC5BD]">Join a focused learning community for XIME students, teachers and alumni.</p>
      </div>
      <section className="rounded-2xl border border-[#E4DBCC] bg-white p-6 shadow-sm lg:rounded-l-none lg:p-10">
        <h1 className="text-3xl font-bold">{mode === 'register' ? 'Create your account' : 'Welcome back'}</h1>
        <p className="mt-2 text-sm text-[#7A746D]">{mode === 'register' ? 'Choose a role and complete registration.' : 'Sign in to continue learning.'}</p>
        {mode === 'register' && <div className="mt-6"><p className="mb-2 text-sm font-semibold">I am joining as</p><div className="grid grid-cols-3 gap-2">{['learner','teacher','alumni'].map((item) => <button key={item} type="button" onClick={() => setRole(item)} className={cx('rounded-lg border px-2 py-2 text-sm font-semibold capitalize', role === item ? 'border-[#A63D40] bg-[#F7ECEA] text-[#A63D40]' : 'border-[#DDD4C6]')}>{item}</button>)}</div></div>}
        {forgot ? <div className="mt-6"><label className="text-sm font-semibold">Email address</label><input type="email" value={form.email} onChange={(e) => setForm({...form, email: e.target.value})} className="mt-2 w-full rounded-lg border border-[#DDD4C6] px-4 py-3 outline-none focus:border-[#A63D40]" /><button onClick={resetPassword} className="mt-4 w-full rounded-lg bg-[#A63D40] py-3 font-semibold text-white">Send reset email</button><button onClick={() => setForgot(false)} className="mt-3 text-sm font-semibold text-[#756F68]">Back to login</button></div> :
        <form onSubmit={submit} className="mt-6 space-y-4">
          {mode === 'register' && <div><label className="text-sm font-semibold">Full name</label><input required value={form.name} onChange={(e) => setForm({...form, name: e.target.value})} className="mt-2 w-full rounded-lg border border-[#DDD4C6] px-4 py-3 outline-none focus:border-[#A63D40]" /></div>}
          <div><label className="text-sm font-semibold">Email address</label><input required type="email" value={form.email} onChange={(e) => setForm({...form, email: e.target.value})} className="mt-2 w-full rounded-lg border border-[#DDD4C6] px-4 py-3 outline-none focus:border-[#A63D40]" /></div>
          <div><label className="text-sm font-semibold">Password</label><input required minLength={6} type="password" value={form.password} onChange={(e) => setForm({...form, password: e.target.value})} className="mt-2 w-full rounded-lg border border-[#DDD4C6] px-4 py-3 outline-none focus:border-[#A63D40]" /></div>
          {mode === 'register' && <div><label className="text-sm font-semibold">Confirm password</label><input required minLength={6} type="password" value={form.confirm} onChange={(e) => setForm({...form, confirm: e.target.value})} className="mt-2 w-full rounded-lg border border-[#DDD4C6] px-4 py-3 outline-none focus:border-[#A63D40]" /></div>}
          {mode === 'login' && <button type="button" onClick={() => setForgot(true)} className="text-sm font-semibold text-[#A63D40]">Forgot password?</button>}
          {error && <div className={cx('rounded-lg px-3 py-2 text-sm', error.includes('sent') ? 'bg-[#EDF5EF] text-[#4D735B]' : 'bg-[#F8EAEA] text-[#8E3538]')}><p>{error}</p>{['missing','invalid','error'].includes(profileStatus) && <button type="button" onClick={() => navigate('/account-recovery')} className="mt-2 font-bold underline">Recover or review this account profile</button>}</div>}
          <button disabled={loading} className="w-full rounded-lg bg-[#A63D40] py-3 font-semibold text-white disabled:opacity-60">{loading ? 'Please wait...' : mode === 'register' ? 'Create account' : 'Login'}</button>
          <div className="flex items-center gap-3 text-xs text-[#A09A92]"><span className="h-px flex-1 bg-[#E8E0D3]" />OR<span className="h-px flex-1 bg-[#E8E0D3]" /></div>
          <button type="button" onClick={googleLogin} disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#DDD4C6] py-3 font-semibold"><span className="grid h-5 w-5 place-items-center rounded-full border text-xs font-bold text-[#4285F4]">G</span>Continue with Google</button>
        </form>}
        <p className="mt-6 text-center text-sm text-[#756F68]">{mode === 'register' ? 'Already have an account?' : 'New to Skill Swap?'} <button onClick={() => navigate(mode === 'register' ? '/login' : '/register/learner')} className="font-bold text-[#A63D40]">{mode === 'register' ? 'Login' : 'Get started'}</button></p>
      </section>
        {['missing','invalid','error'].includes(profileStatus) && <button type="button" onClick={() => navigate('/account-recovery')} className="mt-4 w-full text-center text-sm font-bold text-[#A63D40]">Recover or review existing account profile</button>}
    </main>
  </div>;
}

function AccountRecovery() {
  const navigate = useNavigate();
  const { user, profile, authLoading, profileLoading, profileStatus, profileError, pendingProfile, refreshProfile, initializeMissingProfile, logout } = useAuth();
  const [role, setRole] = useState(pendingProfile?.role || 'learner');
  const [fullName, setFullName] = useState(pendingProfile?.fullName || user?.displayName || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) navigate(getRolePath(profile.role), { replace: true });
  }, [navigate, profile]);

  if (authLoading || profileLoading) return <RouteLoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;
  const recover = async (event) => {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      const recovered = await initializeMissingProfile({ role, fullName });
      navigate(getRolePath(recovered.role), { replace: true });
    } catch (recoveryError) {
      setError(friendlyAuthError(recoveryError));
    } finally {
      setSaving(false);
    }
  };
  const retryProfileLoad = async () => {
    setError('');
    try { await refreshProfile(); } catch (retryError) { setError(friendlyAuthError(retryError)); }
  };

  return <div className="min-h-screen bg-[#F8F5EF] px-5 py-10">
    <section className="mx-auto max-w-xl rounded-2xl border border-[#E4DBCC] bg-white p-7 shadow-sm">
      <Logo />
      <h1 className="mt-8 text-2xl font-bold">Recover your Skill Swap profile</h1>
      <p className="mt-2 text-sm leading-6 text-[#756F68]">Signed in as <strong>{user.email}</strong>. This recovery will not create another Firebase account or change an existing profile.</p>
      {profileStatus === 'missing' && <form onSubmit={recover} className="mt-6 space-y-4">
        <p className="rounded-lg bg-[#F5F1E9] px-4 py-3 text-sm text-[#756F68]">No user document exists for this authenticated account. Complete the missing initial profile only if you know the original role. If you are unsure, sign out and contact the project administrator.</p>
        <div><label className="text-sm font-semibold">Full name</label><input required value={fullName} onChange={(event) => setFullName(event.target.value)} className="mt-2 w-full rounded-lg border border-[#DDD4C6] px-3 py-2.5" /></div>
        <div><label className="text-sm font-semibold">Original account role</label><select value={role} disabled={Boolean(pendingProfile?.role)} onChange={(event) => setRole(event.target.value)} className="mt-2 w-full rounded-lg border border-[#DDD4C6] px-3 py-2.5 disabled:bg-[#F5F1E9]"><option value="learner">Learner</option><option value="teacher">Teacher</option><option value="alumni">Alumni</option></select></div>
        {error && <p role="alert" className="rounded-lg bg-[#F8EAEA] px-3 py-2 text-sm text-[#8E3538]">{error}</p>}
        <button disabled={saving} className="w-full rounded-lg bg-[#A63D40] py-3 font-semibold text-white disabled:opacity-60">{saving ? 'Recovering profile...' : 'Complete profile recovery'}</button>
      </form>}
      {profileStatus === 'invalid' && <div className="mt-6 rounded-lg bg-[#F8EAEA] px-4 py-3 text-sm leading-6 text-[#8E3538]">{profileError || 'Your existing profile has an invalid role. It has not been changed. Contact the project administrator for a role correction.'}</div>}
      {profileStatus === 'error' && <div className="mt-6"><p className="rounded-lg bg-[#F8EAEA] px-4 py-3 text-sm leading-6 text-[#8E3538]">{profileError || 'The profile could not be loaded.'}</p><button onClick={retryProfileLoad} className="mt-3 rounded-lg border border-[#DDD4C6] px-4 py-2 text-sm font-bold">Retry profile lookup</button></div>}
      {error && profileStatus !== 'missing' && <p role="alert" className="mt-4 rounded-lg bg-[#F8EAEA] px-3 py-2 text-sm text-[#8E3538]">{error}</p>}
      <button onClick={logout} className="mt-6 w-full rounded-lg border border-[#DDD4C6] py-3 text-sm font-semibold">Sign out</button>
    </section>
  </div>;
}

function Sidebar({ role, active, children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { logout, isLoggingOut } = useAuth();
  const [open, setOpen] = useState(false);
  const items = role === 'learner'
    ? [['dashboard','Dashboard',LayoutDashboard],['explore','Explore Skills',Search],['ai-assistant','AI Assistant',Sparkles],['bookings','My Bookings',CalendarDays],['classes','My Classes',BookOpen],['profile','Profile',UserRound]]
    : role === 'teacher'
      ? [['dashboard','Dashboard',LayoutDashboard],['profile','My Profile',UserRound],['skills','My Skills',Award],['availability','Availability',CalendarDays],['requests','Booking Requests',Bell],['sessions','My Sessions',CheckCircle2]]
      : [['dashboard','Dashboard',LayoutDashboard],['profile','My Profile',UserRound],['create','Create Classes',Plus],['classes','My Classes',BookOpen],['enrollments','Student Enrollments',Users]];
  const handleLogout = async () => {
    try { await logout(); navigate('/', { replace: true }); }
    catch (error) { window.alert(friendlyAuthError(error)); }
  };
  const nav = <div className="flex h-full flex-col">
    <div className="border-b border-[#EEE7DB] px-5 py-5"><Logo /></div>
    <nav className="soft-scroll flex-1 space-y-1 overflow-y-auto px-3 py-5">
      {items.map(([key,label,Icon]) => <button key={key} onClick={() => { navigate(role === 'learner' && key === 'explore' ? '/learner/explore' : role === 'learner' && key === 'ai-assistant' ? '/learner/ai-assistant' : role === 'teacher' && key === 'requests' ? '/teacher/bookings' : `/${role}/${key}`); setOpen(false); }} className={cx('flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm font-semibold', active === key ? 'bg-[#F1E7E4] text-[#A63D40]' : 'text-[#716B65] hover:bg-[#F5F1E9]')}><Icon size={18} />{label}</button>)}
    </nav>
    <button onClick={handleLogout} disabled={isLoggingOut} className="m-3 flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-semibold text-[#716B65] hover:bg-[#F5F1E9] disabled:opacity-60"><LogOut size={18} />{isLoggingOut ? 'Logging out...' : 'Logout'}</button>
  </div>;
  return <div className="min-h-screen bg-[#F8F5EF]">
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-[#E8E0D3] bg-white lg:block">{nav}</aside>
    {open && <div className="fixed inset-0 z-50 lg:hidden"><button className="absolute inset-0 bg-black/25" onClick={() => setOpen(false)} aria-label="Close navigation" /><aside className="relative h-full w-72 bg-white">{nav}</aside></div>}
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-[#E8E0D3] bg-[#F8F5EF]/95 px-4 backdrop-blur lg:hidden"><button onClick={() => setOpen(true)}><Menu /></button><Logo /></header>
    <main className="lg:ml-64"><div className="mx-auto max-w-6xl px-4 py-6 lg:px-8 lg:py-8">{location.state?.accessMessage && <p role="alert" className="mb-5 rounded-lg bg-[#F8EAEA] px-4 py-3 text-sm font-semibold text-[#8E3538]">{location.state.accessMessage}</p>}{children}</div></main>
  </div>;
}

function PageTitle({ title, subtitle, action }) {
  return <div className="mb-7 flex items-end justify-between gap-4"><div><h1 className="text-3xl font-bold tracking-tight">{title}</h1>{subtitle && <p className="mt-2 text-sm text-[#7A746D]">{subtitle}</p>}</div>{action}</div>;
}
function StatCard({ label, value, icon: Icon, tone='red' }) {
  return <div className="rounded-xl border border-[#E5DDD0] bg-white p-5"><div className="flex items-center justify-between"><div><p className="text-sm text-[#817970]">{label}</p><p className="mt-2 text-3xl font-bold">{value}</p></div><span className={cx('grid h-11 w-11 place-items-center rounded-xl', tone === 'red' ? 'bg-[#F1E7E4] text-[#A63D40]' : 'bg-[#EDF3EF] text-[#527061]')}><Icon size={21} /></span></div></div>;
}
function Status({ value }) {
  const tone = ['APPROVED','CONFIRMED','PAID','PUBLISHED','COMPLETED'].includes(value) ? 'bg-[#EAF3ED] text-[#4D735B]' : value === 'REJECTED' ? 'bg-[#F8EAEA] text-[#8E3538]' : value === 'DRAFT' ? 'bg-[#F1EEE7] text-[#746D63]' : 'bg-[#FFF2DA] text-[#946D28]';
  return <span className={cx('rounded-full px-2.5 py-1 text-xs font-bold', tone)}>{value}</span>;
}
function Loader() { return <div className="grid gap-4 md:grid-cols-2">{[1,2,3,4].map((i) => <div key={i} className="h-36 animate-pulse rounded-xl bg-[#EEE8DE]" />)}</div>; }
function Modal({ title, children, onClose }) {
  return <div className="fixed inset-0 z-[60] grid place-items-center bg-[#292725]/40 p-4"><div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-2xl"><div className="flex items-center justify-between border-b border-[#EEE7DB] px-6 py-4"><h2 className="text-lg font-bold">{title}</h2><button onClick={onClose}><X size={20} /></button></div><div className="p-6">{children}</div></div></div>;
}

function ExploreSkills({ profile }) {
  const [queryText, setQueryText] = useState(new URLSearchParams(window.location.search).get('q') || '');
  const [filter, setFilter] = useState('All');
  const [teachersLoaded, setTeachersLoaded] = useState(false);
  const [classesLoaded, setClassesLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [teachers, setTeachers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [selected, setSelected] = useState(null);
  const [payment, setPayment] = useState(null);
  const [booking, setBooking] = useState({ skill: '', date: '', time: '', message: '' });
  const [teacherBookingState, setTeacherBookingState] = useState({ teacherId: null, bookings: [], error: '' });
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [classEnrollmentSubmitting, setClassEnrollmentSubmitting] = useState(false);
  const [toast, setToast] = useState('');
  const [toastError, setToastError] = useState(false);
  const loading = !teachersLoaded || !classesLoaded;
  const notify = (message, isError = false) => {
    setToast(message);
    setToastError(isError);
  };
  useEffect(() => {
    let active = true;
    const unsubscribe = subscribeToPublishedClasses(
      (publishedClasses) => {
        if (!active) return;
        setClasses(publishedClasses);
        setClassesLoaded(true);
      },
      (error) => {
        if (!active) return;
        setLoadError(friendlyAuthError(error));
        setClasses([]);
        setClassesLoaded(true);
      },
    );
    getDocs(collection(db, 'teacherProfiles'))
      .then(async (teacherSnap) => {
        const teacherProfiles = await Promise.all(teacherSnap.docs.map(async (teacherDoc) => {
          const teacherData = teacherDoc.data();
          const userSnapshot = await getDoc(doc(db, 'users', teacherDoc.id));
          const userData = userSnapshot.exists() ? userSnapshot.data() : {};
          const parsedFee = teacherData.fee === null || teacherData.fee === undefined || teacherData.fee === ''
            ? Number.NaN
            : Number(teacherData.fee);

          return {
            ...teacherData,
            uid: teacherDoc.id,
            fullName: typeof userData.fullName === 'string' ? userData.fullName.trim() : '',
            fee: Number.isFinite(parsedFee) && parsedFee >= 0 ? parsedFee : null,
            skills: normalizeTeacherSkills(teacherData.skills, teacherData.fee),
            availability: normalizeAvailability(teacherData.availability),
          };
        }));
        if (active) {
          setTeachers(teacherProfiles);
          const params = new URLSearchParams(window.location.search);
          const teacherId = params.get('teacher');
          const teacher = teacherProfiles.find((item) => item.uid === teacherId);
          if (teacher?.fullName && teacher.skills.length > 0) {
            const requestedSkill = params.get('skill');
            const skill = teacher.skills.find((item) => item.name === requestedSkill) || teacher.skills[0];
            setBooking({ skill: skill.name, date: '', time: '', message: '' });
            setSelected(teacher);
          }
        }
      })
      .catch((error) => {
        if (active) setLoadError(friendlyAuthError(error));
      })
      .finally(() => {
        if (active) setTeachersLoaded(true);
      });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);
  useEffect(() => {
    if (!selected) return undefined;
    let active = true;
    const unsubscribe = subscribeToTeacherReservations(
      selected.uid,
      (reservations) => {
        if (active) setTeacherBookingState({
          teacherId: selected.uid,
          bookings: reservations.map((reservation) => ({ ...reservation, status: 'PENDING' })),
          error: '',
        });
      },
      (error) => {
        if (active) setTeacherBookingState({ teacherId: selected.uid, bookings: [], error: friendlyAuthError(error) });
      },
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, [selected]);
  const bookingLoading = Boolean(selected && teacherBookingState.teacherId !== selected.uid);
  const bookingError = selected && teacherBookingState.teacherId === selected.uid ? teacherBookingState.error : '';
  const teacherBookings = selected && teacherBookingState.teacherId === selected.uid
    ? teacherBookingState.bookings
    : [];
  const term = queryText.trim().toLowerCase();
  const teacherResults = term ? teachers.filter((t) => {
    const skillsMatch = t.skills.some((skill) => skill.name.toLowerCase().includes(term));
    const nameMatch = typeof t.fullName === 'string' && t.fullName.toLowerCase().includes(term);
    return skillsMatch || nameMatch;
  }) : teachers;
  const classResults = term ? classes.filter((item) => [item.title, item.skill, item.description]
    .filter((value) => typeof value === 'string')
    .join(' ')
    .toLowerCase()
    .includes(term)) : classes;
  const showTeachers = filter !== 'Classes';
  const showClasses = filter !== 'Teachers';
  const total = (showTeachers ? teacherResults.length : 0) + (showClasses ? classResults.length : 0);
  const availableDates = selected
    ? selected.availability.filter((item) => item.date >= new Date().toISOString().slice(0, 10)
      && item.slots.some((slot) => !isSlotBooked(teacherBookings, item.date, slot)))
    : [];
  const availableSlots = selected
    ? selected.availability.find((item) => item.date === booking.date)?.slots
      .filter((slot) => !isSlotBooked(teacherBookings, booking.date, slot)) || []
    : [];
  const selectedSkill = selected?.skills.find((skill) => skill.name === booking.skill);
  const selectedFee = selectedSkill?.fee;

  const startBooking = (teacher) => {
    if (!teacher.uid || !teacher.fullName) {
      notify('This teacher is missing a name in their user profile. Please choose another teacher.', true);
      return;
    }
    if (teacher.skills.length === 0) {
      notify('This teacher has not added a bookable skill yet.', true);
      return;
    }
    notify('');
    setBooking({ skill: teacher.skills[0].name, date: '', time: '', message: '' });
    setTeacherBookingState({ teacherId: null, bookings: [], error: '' });
    setSelected(teacher);
    setPayment(null);
  };
  const submitBooking = async () => {
    notify('');
    if (!selected || !profile?.uid) { notify('Your account or selected teacher could not be verified.', true); return; }
    if (bookingLoading || bookingError) { notify('Teacher booking availability could not be verified. Please retry.', true); return; }
    if (!booking.skill || !booking.date || !booking.time) { notify('Choose a skill, available date and time slot.', true); return; }
    if (!availableSlots.includes(booking.time)) { notify('That time slot is no longer available. Choose another slot.', true); return; }
    setBookingSubmitting(true);
    try {
      await createBooking({
        learner: profile,
        teacherId: selected.uid,
        skill: booking.skill,
        date: booking.date,
        time: booking.time,
        message: booking.message,
        fee: selectedFee,
      });
    } catch (error) {
      notify(friendlyAuthError(error) || 'Could not submit the booking.', true);
      return;
    } finally {
      setBookingSubmitting(false);
    }
    setSelected(null);
    setBooking({ skill: '', date: '', time: '', message: '' });
    notify('Booking request submitted.');
  };
  const joinClass = async (item) => {
    if (!profile?.uid) {
      notify('Sign in with a learner account to join this class.', true);
      return;
    }
    setClassEnrollmentSubmitting(true);
    try {
      await createClassEnrollment({ learner: profile, classId: item.classId });
    } catch (error) {
      notify(friendlyAuthError(error) || 'Could not complete the enrollment.', true);
      setClassEnrollmentSubmitting(false);
      return;
    }
    setClassEnrollmentSubmitting(false);
    setPayment(null); notify('Payment confirmed. You are enrolled!');
  };
  return <Sidebar role="learner" active="explore">
    <PageTitle title="Explore Skills" subtitle="Search teachers and alumni-led group classes." />
    <div className="rounded-xl border border-[#E5DDD0] bg-white p-3"><div className="flex gap-2"><Search className="ml-2 mt-3 text-[#978F84]" size={20} /><input value={queryText} onChange={(e) => setQueryText(e.target.value)} placeholder="Search for skills like Python, Java, UI/UX, Marketing..." className="w-full px-2 py-2 outline-none" /></div></div>
    <div className="mt-5 flex gap-2">{['All','Teachers','Classes'].map((item) => <button key={item} onClick={() => setFilter(item)} className={cx('rounded-full px-4 py-2 text-sm font-semibold',filter===item?'bg-[#292725] text-white':'border border-[#DDD4C6] bg-white')}>{item}</button>)}</div>
    {toast && <div role={toastError ? 'alert' : 'status'} className={cx('mt-5 rounded-lg px-4 py-3 text-sm font-semibold', toastError ? 'bg-[#F8EAEA] text-[#8E3538]' : 'bg-[#EDF5EF] text-[#4D735B]')}>{toast}</div>}
    {loadError && <p role="alert" className="mt-5 rounded-lg bg-[#F8EAEA] px-4 py-3 text-sm text-[#8E3538]">{loadError}</p>}
    {loading ? <div className="mt-6"><Loader /></div> : loadError ? null : total === 0 ? <div className="mt-6 rounded-xl border border-dashed border-[#D8CFC1] bg-white py-16 text-center"><Search className="mx-auto text-[#A99F91]" /><h3 className="mt-3 font-bold">{term ? 'No results found' : 'No teachers or classes available yet'}</h3><p className="mt-1 text-sm text-[#817970]">{term ? 'Try a broader skill name.' : 'Check back when teachers and alumni publish their offerings.'}</p></div> :
      <div className="mt-6 grid gap-5 md:grid-cols-2">
        {showTeachers && teacherResults.map((t) => <article key={t.uid} className="rounded-xl border border-[#E5DDD0] bg-white p-5">
          <div className="flex items-start justify-between"><div className="flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-full bg-[#F1E7E4] text-sm font-bold text-[#A63D40]">{getInitials(t.fullName)}</span><div><h3 className="font-bold">{t.fullName || 'Teacher profile incomplete'}</h3><p className="text-xs text-[#817970]">{t.headline || 'Skill Swap Teacher'}</p>{!t.fullName&&<p className="mt-1 text-xs text-[#8E3538]">Booking disabled: user profile has no full name.</p>}</div></div><span className="flex items-center gap-1 text-xs font-bold"><Star size={14} fill="#D3A84A" color="#D3A84A" />4.8</span></div>
          <p className="mt-4 line-clamp-2 text-sm leading-6 text-[#756F68]">{t.about || 'Experienced mentor offering focused individual sessions.'}</p>
          <div className="mt-4 flex flex-wrap gap-2">{t.skills.map((skill) => <span key={skill.name} className="rounded-full bg-[#F4F1EA] px-2.5 py-1 text-xs font-semibold">{skill.name}</span>)}</div>
          <div className="mt-5 flex items-center justify-between border-t border-[#EEE7DB] pt-4"><div><p className="text-xs text-[#817970]">{t.experience || 'Experienced'} experience</p><p className="mt-1 font-bold">{t.skills.some((skill) => Number.isFinite(skill.fee)) ? rupees(t.skills.find((skill) => Number.isFinite(skill.fee)).fee) : 'Fee unavailable'} <span className="text-xs font-normal text-[#817970]">/ hour</span></p></div><button disabled={!t.fullName || t.skills.length === 0} onClick={() => startBooking(t)} className="rounded-lg bg-[#A63D40] px-4 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">Book Session</button></div>
        </article>)}
        {showClasses && classResults.map((c) => <article key={c.classId} className="rounded-xl border border-[#E5DDD0] bg-white p-5">
          <div className="flex items-start justify-between"><span className="rounded-full bg-[#EDF3EF] px-2.5 py-1 text-xs font-bold text-[#527061]">Alumni class</span><span className="text-sm font-bold">{rupees(c.fee)}</span></div>
          <h3 className="mt-4 text-xl font-bold">{c.title || 'Alumni class'}</h3><p className="mt-1 text-sm font-semibold text-[#A63D40]">{c.skill || 'Skill not specified'}</p>
          <p className="mt-3 text-sm leading-6 text-[#756F68]">{c.description || 'No description provided.'}</p>
          <div className="mt-4 space-y-2 text-sm text-[#756F68]"><p className="flex items-center gap-2"><CalendarDays size={16} />{formatDate(c.date)} · {c.startTime}</p><p className="flex items-center gap-2"><Clock3 size={16} />{c.duration} · {c.enrolledCount || 0}/{c.maxStudents || 'Unlimited'} enrolled</p><p className="flex items-center gap-2"><CircleUserRound size={16} />{c.alumniName || 'XIME Alumni'}</p></div>
          <button onClick={() => setPayment({ type:'class', item:c })} className="mt-5 w-full rounded-lg border border-[#DDD4C6] py-2.5 text-sm font-bold hover:border-[#A63D40] hover:text-[#A63D40]">Join Class</button>
        </article>)}
      </div>}
    {selected && <Modal title="Book a session" onClose={() => setSelected(null)}>
      <div className="mb-5"><p className="text-sm text-[#817970]">Booking with</p><h3 className="text-lg font-bold">{selected.fullName}</h3><p className="mt-1 text-sm text-[#817970]">{selected.headline || 'Teacher'}</p></div>
      {bookingError && <p role="alert" className="mb-4 rounded-lg bg-[#F8EAEA] px-3 py-2 text-sm text-[#8E3538]">{bookingError}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="text-sm font-semibold">Skill</label><select value={booking.skill} onChange={(event) => setBooking({ ...booking, skill: event.target.value })} className="mt-2 w-full rounded-lg border border-[#DDD4C6] px-3 py-2.5"><option value="">Select skill</option>{selected.skills.map((skill) => <option key={skill.name} value={skill.name}>{skill.name}</option>)}</select></div>
        <div><label className="text-sm font-semibold">Hourly fee</label><p className="mt-2 rounded-lg border border-[#DDD4C6] bg-[#F8F5EF] px-3 py-2.5 font-bold">{Number.isFinite(selectedFee) ? rupees(selectedFee) : 'Fee unavailable'}</p></div>
        <div><label className="text-sm font-semibold">Available date</label><select value={booking.date} onChange={(event) => setBooking({ ...booking, date: event.target.value, time: '' })} className="mt-2 w-full rounded-lg border border-[#DDD4C6] px-3 py-2.5"><option value="">Select available date</option>{availableDates.map((item) => <option key={item.date} value={item.date}>{formatDate(item.date)}</option>)}</select></div>
        <div><label className="text-sm font-semibold">Available time</label><select value={booking.time} onChange={(event) => setBooking({ ...booking, time: event.target.value })} disabled={!booking.date || bookingLoading} className="mt-2 w-full rounded-lg border border-[#DDD4C6] px-3 py-2.5 disabled:bg-[#F8F5EF]"><option value="">{bookingLoading ? 'Checking slots...' : 'Select available time'}</option>{availableSlots.map((slot) => <option key={slot} value={slot}>{formatTime(slot)}</option>)}</select></div>
      </div>
      {availableDates.length === 0 && !bookingLoading && <p className="mt-3 text-sm text-[#817970]">This teacher has no future, unbooked availability.</p>}
      <label className="mt-4 block text-sm font-semibold">Message to the teacher</label><textarea value={booking.message} onChange={(event) => setBooking({ ...booking, message: event.target.value })} rows={3} className="mt-2 w-full rounded-lg border border-[#DDD4C6] px-3 py-2.5" />
      <div className="mt-4 flex items-center justify-between rounded-lg bg-[#F6F2EA] p-4"><span className="text-sm text-[#817970]">Total for one hour</span><strong className="text-lg">{Number.isFinite(selectedFee) ? rupees(selectedFee) : 'Fee unavailable'}</strong></div>
      <button onClick={submitBooking} disabled={bookingSubmitting || bookingLoading || Boolean(bookingError) || !booking.date || !booking.time || !Number.isFinite(selectedFee)} className="mt-5 w-full rounded-lg bg-[#A63D40] py-3 font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">{bookingSubmitting ? 'Confirming...' : 'Confirm Booking'}</button>
    </Modal>}
    {payment && <Modal title="Dummy payment confirmation" onClose={() => setPayment(null)}><div className="text-center"><span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[#EDF3EF] text-[#527061]"><Wallet /></span><h3 className="mt-4 text-xl font-bold">{payment.type==='class'?payment.item.title:'Complete session payment'}</h3><p className="mt-2 text-sm text-[#817970]">No real money will be charged.</p><div className="my-5 rounded-lg bg-[#F6F2EA] p-4"><p className="text-sm text-[#817970]">Amount due</p><p className="mt-1 text-2xl font-bold">{rupees(payment.type==='class'?payment.item.fee:payment.item?.fee)}</p></div><button disabled={classEnrollmentSubmitting} onClick={() => payment.type==='class'?joinClass(payment.item):setPayment(null)} className="w-full rounded-lg bg-[#A63D40] py-3 font-bold text-white disabled:opacity-50">{classEnrollmentSubmitting?'Processing...':'Confirm Payment'}</button></div></Modal>}
  </Sidebar>;
}

function LearnerDashboard({ profile, page='dashboard' }) {
  const navigate = useNavigate();
  const [bookings,setBookings] = useState([]);
  const [enrolled,setEnrolled] = useState([]);
  const [ready,setReady] = useState({ bookings: false, enrollments: false });
  const [dataError,setDataError] = useState('');
  const [payment,setPayment] = useState(null);
  const [paymentError,setPaymentError] = useState('');
  const [discovery,setDiscovery] = useState({ teachers: [], classes: [] });
  const [discoveryLoading,setDiscoveryLoading] = useState(true);
  const [discoveryError,setDiscoveryError] = useState('');
  const loading = !ready.bookings || !ready.enrollments;
  useEffect(() => {
    if (!profile?.uid) return undefined;
    let active = true;
    const unsubscribeBookings = subscribeToBookings(
      'learnerId',
      profile.uid,
      (items) => {
        if (!active) return;
        setBookings(items);
        setReady((current) => ({ ...current, bookings: true }));
      },
      (error) => {
        if (!active) return;
        setBookings([]);
        setDataError(friendlyAuthError(error));
        setReady((current) => ({ ...current, bookings: true }));
      },
    );
    const unsubscribeEnrollments = subscribeToEnrollments(
      'learnerId',
      profile.uid,
      (items) => {
        if (!active) return;
        setEnrolled(items);
        setReady((current) => ({ ...current, enrollments: true }));
      },
      (error) => {
        if (!active) return;
        setEnrolled([]);
        setDataError(friendlyAuthError(error));
        setReady((current) => ({ ...current, enrollments: true }));
      },
    );
    return () => {
      active = false;
      unsubscribeBookings();
      unsubscribeEnrollments();
    };
  }, [profile?.uid]);
  useEffect(() => {
    if (page !== 'dashboard') return undefined;
    let active = true;
    loadAiDiscoveryData()
      .then((data) => {
        if (active) setDiscovery(data);
      })
      .catch((error) => {
        if (active) setDiscoveryError(friendlyAuthError(error));
      })
      .finally(() => {
        if (active) setDiscoveryLoading(false);
      });
    return () => { active = false; };
  }, [page]);
  const total = bookings.length;
  const pending = bookings.filter(b=>b.status==='PENDING').length;
  const approved = bookings.filter(b=>['APPROVED','CONFIRMED'].includes(b.status)).length;
  const completed = bookings.filter(b=>b.status==='COMPLETED').length;
  const upcoming = bookings.filter((b) => ['APPROVED', 'CONFIRMED'].includes(b.status)
    && typeof b.date === 'string' && b.date >= new Date().toISOString().slice(0, 10)).length;
  const learnerSkills = [
    ...(Array.isArray(profile?.currentSkills) ? profile.currentSkills : []),
    ...(Array.isArray(profile?.skills) ? profile.skills : []),
  ];
  const dashboardGoal = profile?.careerGoal || profile?.learningGoal || 'Recommend a skill for a beginner';
  const dashboardAnalysis = analyzeLearningGoal(dashboardGoal, learnerSkills);
  const dashboardRecommendations = recommendSkills(dashboardAnalysis, [], 3);
  const dashboardTeachers = matchTeachers(discovery.teachers, dashboardAnalysis, learnerSkills).slice(0, 2);
  const dashboardClasses = matchAlumniClasses(discovery.classes, dashboardAnalysis, learnerSkills)
    .filter((item) => typeof item.date === 'string' && item.date >= new Date().toISOString().slice(0, 10))
    .slice(0, 2);
  const confirmPayment = async () => {
    setPaymentError('');
    try {
      await updateDoc(doc(db,'bookings',payment.id),{status:'CONFIRMED',paymentStatus:'PAID'});
      setPayment(null);
    } catch (error) {
      setPaymentError(friendlyAuthError(error));
    }
  };
  const content = {
    dashboard: <>
      <PageTitle title="Learner Dashboard" subtitle={`Welcome, ${profile?.fullName || 'Learner'}. Here's your learning overview.`} />
      {loading?<Loader/>:<><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"><StatCard label="Total bookings" value={total} icon={CalendarDays}/><StatCard label="Pending requests" value={pending} icon={Clock3}/><StatCard label="Approved sessions" value={approved} icon={CheckCircle2} tone="green"/><StatCard label="Completed sessions" value={completed} icon={CheckCircle2} tone="green"/><StatCard label="Upcoming sessions" value={upcoming} icon={CalendarDays} tone="green"/><StatCard label="Enrolled classes" value={enrolled.length} icon={Users} tone="green"/></div>
      <section className="mt-7 rounded-2xl border border-[#E5DDD0] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div><p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#A63D40]"><Sparkles size={15}/>Skill Swap AI</p><h2 className="mt-2 text-xl font-bold">Recommended For You</h2><p className="mt-1 text-sm text-[#817970]">Skills and live learning opportunities selected from your learning interests.</p></div>
          <button onClick={()=>navigate('/learner/ai-assistant')} className="rounded-lg bg-[#A63D40] px-4 py-2.5 text-sm font-bold text-white">Explore with AI</button>
        </div>
        {discoveryError&&<p role="alert" className="mt-4 rounded-lg bg-[#F8EAEA] px-3 py-2 text-sm text-[#8E3538]">{discoveryError}</p>}
        {discoveryLoading?<p className="mt-4 text-sm text-[#817970]">Finding relevant teachers and classes…</p>:<>
          <div className="mt-5 grid gap-5 md:grid-cols-3">
            <div><h3 className="text-sm font-bold">Recommended skills</h3><div className="mt-2 flex flex-wrap gap-2">{dashboardRecommendations.length?dashboardRecommendations.map((skill)=><span key={skill.name} className="rounded-full bg-[#F5F1E9] px-3 py-1.5 text-xs font-semibold">{skill.name}</span>):<span className="text-xs text-[#817970]">Explore interests to get skill suggestions.</span>}</div></div>
            <div><h3 className="text-sm font-bold">Matching teachers</h3>{dashboardTeachers.length?<div className="mt-2 space-y-2">{dashboardTeachers.map((teacher)=><p key={teacher.uid} className="text-sm text-[#625D57]"><span className="font-semibold">{teacher.fullName || 'Teacher'}</span> · {teacher.matchedSkill} <span className="text-xs text-[#817970]">({teacher.matchScore}%)</span></p>)}</div>:<p className="mt-2 text-xs text-[#817970]">No matching teacher listings yet.</p>}</div>
            <div><h3 className="text-sm font-bold">Upcoming alumni classes</h3>{dashboardClasses.length?<div className="mt-2 space-y-2">{dashboardClasses.map((item)=><p key={item.classId} className="text-sm text-[#625D57]"><span className="font-semibold">{item.title || item.skill}</span> · {formatDate(item.date)}</p>)}</div>:<p className="mt-2 text-xs text-[#817970]">No upcoming matching published classes.</p>}</div>
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#EEE7DB] pt-4">
            <p className="text-sm text-[#756F68]">Continue learning{bookings.find((item)=>item.skill)?.skill?`: ${bookings.find((item)=>item.skill).skill}`:enrolled[0]?.classTitle?`: ${enrolled[0].classTitle}`:': discover a new skill path'}</p>
            <button onClick={()=>navigate('/learner/ai-assistant')} className="inline-flex items-center gap-1 text-sm font-bold text-[#A63D40]">Ask your assistant <ChevronRight size={16}/></button>
          </div>
        </>}
      </section>
      <section className="mt-7"><div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-bold">Recent bookings</h2><button onClick={()=>navigate('/learner/bookings')} className="text-sm font-bold text-[#A63D40]">View all</button></div>{bookings.length?<div className="grid gap-3">{bookings.slice(0,3).map((b)=><div key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5DDD0] bg-white p-4"><div><p className="font-bold">{b.teacherName}</p><p className="mt-1 text-sm text-[#817970]">{b.skill} · {formatDate(b.date)} · {formatTime(b.time)||'Time unavailable'}</p></div><div className="flex items-center gap-3"><Status value={b.status}/>{b.status==='APPROVED'&&b.paymentStatus==='UNPAID'&&<button onClick={()=>setPayment(b)} className="rounded-lg bg-[#A63D40] px-3 py-2 text-xs font-bold text-white">Pay Now</button>}</div></div>)}</div>:<div className="rounded-xl border border-dashed border-[#D8CFC1] bg-white py-10 text-center"><p className="text-sm text-[#817970]">No bookings yet.</p><button onClick={()=>navigate('/learner/explore')} className="mt-3 text-sm font-bold text-[#A63D40]">Explore skills</button></div>}</section></>}
    </>,
    bookings: <><PageTitle title="My Bookings" subtitle="Track your individual teacher sessions." />{loading?<Loader/>:bookings.length?<div className="grid gap-3">{bookings.map((b)=><div key={b.id} className="rounded-xl border border-[#E5DDD0] bg-white p-5"><div className="flex flex-wrap justify-between gap-3"><div><h3 className="font-bold">{b.teacherName || 'Teacher'}</h3><p className="mt-1 text-sm text-[#817970]">{b.skill || 'Skill'} · {formatDate(b.date)} · {formatTime(b.time)||'Time unavailable'}</p></div><Status value={b.status || 'PENDING'}/></div><p className="mt-4 text-sm text-[#756F68]">{b.message || 'No message added.'}</p>{b.status==='APPROVED'&&b.paymentStatus==='UNPAID'&&<button onClick={()=>setPayment(b)} className="mt-4 rounded-lg bg-[#A63D40] px-4 py-2.5 text-sm font-bold text-white">Pay Now</button>}</div>)}</div>:<div className="rounded-xl border border-dashed border-[#D8CFC1] bg-white py-14 text-center text-sm text-[#817970]">No booking requests yet.</div>}</>,
    classes: <><PageTitle title="My Classes" subtitle="Your enrolled alumni group classes." />{loading?<Loader/>:enrolled.length?<div className="grid gap-4 md:grid-cols-2">{enrolled.map((e)=><div key={e.id} className="rounded-xl border border-[#E5DDD0] bg-white p-5"><h3 className="font-bold">{e.classTitle || 'Enrolled class'}</h3><p className="mt-2 text-sm text-[#817970]">Class ID: {e.classId}</p><div className="mt-4 flex gap-2"><Status value={e.status || 'CONFIRMED'}/><Status value={e.paymentStatus || 'UNPAID'}/></div></div>)}</div>:<div className="rounded-xl border border-dashed border-[#D8CFC1] bg-white py-14 text-center text-sm text-[#817970]">No enrolled classes yet.</div>}</>,
    profile: <><PageTitle title="My Profile" subtitle="Personal learner information." /><div className="rounded-xl border border-[#E5DDD0] bg-white p-6"><div className="flex items-center gap-4"><span className="grid h-16 w-16 place-items-center rounded-full bg-[#F1E7E4] text-xl font-bold text-[#A63D40]">{getInitials(profile?.fullName)}</span><div><h2 className="text-xl font-bold">{profile?.fullName}</h2><p className="text-sm text-[#817970]">{profile?.email}</p></div></div><div className="mt-6 grid gap-4 sm:grid-cols-2"><div><p className="text-xs text-[#817970]">Role</p><p className="mt-1 font-semibold capitalize">{profile?.role}</p></div><div><p className="text-xs text-[#817970]">Enrolled classes</p><p className="mt-1 font-semibold">{enrolled.length}</p></div></div></div></>,
  };
  return <Sidebar role="learner" active={page}>{dataError&&<p role="alert" className="mb-4 rounded-lg bg-[#F8EAEA] px-4 py-3 text-sm text-[#8E3538]">{dataError}</p>}{content[page] || content.dashboard}{payment&&<Modal title="Dummy payment confirmation" onClose={()=>{setPayment(null);setPaymentError('');}}><div className="text-center"><span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[#EDF3EF] text-[#527061]"><Wallet/></span><h3 className="mt-4 text-xl font-bold">{payment.teacherName || 'Teacher'}</h3><p className="mt-2 text-sm text-[#817970]">{payment.skill || 'Session'} · {formatDate(payment.date)}</p><div className="my-5 rounded-lg bg-[#F6F2EA] p-4"><p className="text-sm text-[#817970]">Amount due</p><p className="mt-1 text-2xl font-bold">{rupees(payment.fee)}</p></div>{paymentError&&<p role="alert" className="mb-4 rounded-lg bg-[#F8EAEA] px-3 py-2 text-sm text-[#8E3538]">{paymentError}</p>}<button onClick={confirmPayment} className="w-full rounded-lg bg-[#A63D40] py-3 font-bold text-white">Confirm Payment</button></div></Modal>}</Sidebar>;
}

function LearnerAiAssistantPage({ profile }) {
  const [discovery, setDiscovery] = useState({ teachers: [], classes: [] });
  const [loading, setLoading] = useState(true);
  const [dataError, setDataError] = useState('');
  useEffect(() => {
    let active = true;
    loadAiDiscoveryData()
      .then((data) => {
        if (active) setDiscovery(data);
      })
      .catch((error) => {
        if (active) setDataError(friendlyAuthError(error));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);
  return <Sidebar role="learner" active="ai-assistant">
    <LearnerAiAssistant
      profile={profile}
      teachers={discovery.teachers}
      classes={discovery.classes}
      loading={loading}
      dataError={dataError}
    />
  </Sidebar>;
}

function TeacherDashboard({ profile, page='dashboard' }) {
  const [bookings,setBookings]=useState([]);
  const [loading,setLoading]=useState(true);
  const [dataError,setDataError]=useState('');
  const [profileForm,setProfileForm]=useState({ headline:'',about:'',experience:'',education:'',skills:'',fee:'' });
  const [skills,setSkills]=useState([]);
  const [availability,setAvailability]=useState([]);
  const [newSkill,setNewSkill]=useState({name:'',description:'',fee:''});
  const [date,setDate]=useState('');
  const [time,setTime]=useState('');
  const [toast,setToast]=useState('');
  const [saving,setSaving]=useState(false);
  useEffect(()=>{
    let active=true;
    if(!profile?.uid)return undefined;
    let bookingsLoaded=false;
    let profileLoaded=false;
    const finishLoading=()=>{
      if(active&&bookingsLoaded&&profileLoaded)setLoading(false);
    };
    const unsubscribe=subscribeToBookings(
      'teacherId',
      profile.uid,
      (items)=>{
        if(!active)return;
        setBookings(items);
        bookingsLoaded=true;
        finishLoading();
      },
      (error)=>{
        if(!active)return;
        setBookings([]);
        setDataError(friendlyAuthError(error));
        bookingsLoaded=true;
        finishLoading();
      },
    );
    getDoc(doc(db,'teacherProfiles',profile.uid))
      .then((profileSnapshot)=>{
        if(!active)return;
        const teacherData=profileSnapshot.exists()?profileSnapshot.data():{};
        const loadedSkills=normalizeTeacherSkills(teacherData.skills,teacherData.fee);
        setSkills(loadedSkills);
        setAvailability(normalizeAvailability(teacherData.availability));
        setProfileForm({
          headline:typeof teacherData.headline==='string'?teacherData.headline:'',
          about:typeof teacherData.about==='string'?teacherData.about:'',
          experience:typeof teacherData.experience==='string'?teacherData.experience:'',
          education:typeof teacherData.education==='string'?teacherData.education:'',
          skills:loadedSkills.map(skill=>skill.name).join(', '),
          fee:teacherData.fee===undefined||teacherData.fee===null?'':String(teacherData.fee),
        });
      })
      .catch(error=>{if(active)setDataError(friendlyAuthError(error));})
      .finally(()=>{
        if(active){
          profileLoaded=true;
          finishLoading();
        }
      });
    return()=>{
      active=false;
      unsubscribe();
    };
  },[profile?.uid]);
  const updateStatus=async(booking,status)=>{
    try{
      await updateTeacherBookingStatus({bookingId:booking.id,teacherId:profile.uid,status});
      setToast(`Booking ${status.toLowerCase()}.`);
    }catch(error){setDataError(friendlyAuthError(error));}
  };
  const saveProfile=async()=>{
    const skillNames=profileForm.skills.split(',').map(name=>name.trim()).filter(Boolean);
    const updatedSkills=skillNames.map(name=>skills.find(skill=>skill.name.toLowerCase()===name.toLowerCase())||{
      name,description:'',fee:profileForm.fee===''?null:Number(profileForm.fee),
    });
    const fee=Number(profileForm.fee);
    if(profileForm.fee!==''&&(!Number.isFinite(fee)||fee<0)){setToast('Enter a valid non-negative hourly fee.');return;}
    setSaving(true);
    try{
      await setDoc(doc(db,'teacherProfiles',profile.uid),{
        uid:profile.uid,headline:profileForm.headline,about:profileForm.about,experience:profileForm.experience,
        education:profileForm.education,skills:updatedSkills,fee:profileForm.fee===''?null:fee,
        updatedAt:serverTimestamp(),
      },{merge:true});
      setSkills(updatedSkills);
      setAvailability(normalizeAvailability(availability));
      setToast('Profile saved.');
    }catch(error){setToast(friendlyAuthError(error));}
    finally{setSaving(false);}
  };
  const saveSkills=async(nextSkills)=>{
    setSaving(true);
    try{
      const updates={uid:profile.uid,skills:nextSkills,updatedAt:serverTimestamp()};
      const fee=Number(profileForm.fee);
      if(profileForm.fee!==''&&Number.isFinite(fee)&&fee>=0)updates.fee=fee;
      await setDoc(doc(db,'teacherProfiles',profile.uid),updates,{merge:true});
      setSkills(nextSkills);
      setProfileForm(form=>({...form,skills:nextSkills.map(skill=>skill.name).join(', ')}));
      setToast('Skills saved.');
      return true;
    }catch(error){setToast(friendlyAuthError(error));return false;}
    finally{setSaving(false);}
  };
  const addSkill=async()=>{
    const name=newSkill.name.trim();
    const fee=Number(newSkill.fee);
    if(!name||newSkill.fee===''||!Number.isFinite(fee)||fee<0){setToast('Enter a skill name and a valid hourly fee.');return;}
    if(skills.some(skill=>skill.name.toLowerCase()===name.toLowerCase())){setToast('That skill has already been added.');return;}
    const nextSkills=[...skills,{name,description:newSkill.description.trim(),fee}];
    if(await saveSkills(nextSkills))setNewSkill({name:'',description:'',fee:''});
  };
  const isReserved=(slotDate,slotTime)=>isSlotBooked(bookings,slotDate,slotTime);
  const addAvailabilityDate=()=>{
    if(!date||date<new Date().toISOString().slice(0,10)){setToast('Choose a valid date from today onward.');return;}
    if(availability.some(item=>item.date===date)){setToast('That date is already listed. Add another time slot to it.');return;}
    setAvailability(normalizeAvailability([...availability,{date,slots:[]}]));
    setToast(`${formatDate(date)} added. Add one or more time slots.`);
  };
  const addAvailabilitySlot=(value)=>{
    const normalizedTime=normalizeTime(value);
    if(!date||date<new Date().toISOString().slice(0,10)){setToast('Choose a valid date from today onward first.');return;}
    if(!normalizedTime){setToast('Choose a valid time.');return;}
    if(isReserved(date,normalizedTime)){setToast('That time is already reserved by an active booking.');return;}
    const current=availability.find(item=>item.date===date);
    if(current?.slots.includes(normalizedTime)){setToast('That time slot is already listed for this date.');return;}
    setAvailability(normalizeAvailability([...availability,{date,slots:[normalizedTime]}]));
    setTime('');
  };
  const updateAvailabilityDate=(oldDate,newDate)=>{
    if(!newDate||newDate<new Date().toISOString().slice(0,10)){setToast('Choose a valid date from today onward.');return;}
    if(oldDate!==newDate&&availability.some(item=>item.date===newDate)){setToast('Availability already exists for that date.');return;}
    const current=availability.find(item=>item.date===oldDate);
    if(current?.slots.some(slot=>isReserved(oldDate,slot))){setToast('A date with active bookings cannot be changed.');return;}
    setAvailability(normalizeAvailability(availability.map(item=>item.date===oldDate?{...item,date:newDate}:item)));
  };
  const updateAvailabilitySlot=(slotDate,oldTime,newTime)=>{
    const normalizedTime=normalizeTime(newTime);
    if(!normalizedTime){setToast('Choose a valid time.');return;}
    if(isReserved(slotDate,oldTime)){setToast('A time slot with an active booking cannot be changed.');return;}
    const entry=availability.find(item=>item.date===slotDate);
    if(entry?.slots.includes(normalizedTime)&&oldTime!==normalizedTime){setToast('That time slot already exists for this date.');return;}
    setAvailability(availability.map(item=>item.date===slotDate?{...item,slots:item.slots.map(slot=>slot===oldTime?normalizedTime:slot)}:item));
  };
  const removeAvailabilitySlot=(slotDate,slotTime)=>{
    if(isReserved(slotDate,slotTime)){setToast('A time slot with an active booking cannot be removed.');return;}
    setAvailability(availability.map(item=>item.date===slotDate?{...item,slots:item.slots.filter(slot=>slot!==slotTime)}:item));
  };
  const removeAvailabilityDate=(slotDate)=>{
    const entry=availability.find(item=>item.date===slotDate);
    if(entry?.slots.some(slot=>isReserved(slotDate,slot))){setToast('A date with active bookings cannot be removed.');return;}
    setAvailability(availability.filter(item=>item.date!==slotDate));
  };
  const saveAvailability=async()=>{
    setSaving(true);
    try{
      const teacherRef=doc(db,'teacherProfiles',profile.uid);
      const nextAvailability=normalizeAvailability(availability);
      const bookingSnapshot=await getDocs(query(collection(db,'bookings'),where('teacherId','==',profile.uid)));
      const activeBookings=bookingSnapshot.docs.map(snapshot=>snapshot.data()).filter(booking=>(
        ['PENDING','APPROVED','CONFIRMED'].includes(booking.status)
      ));
      await runTransaction(db,async transaction=>{
        const profileSnapshot=await transaction.get(teacherRef);
        const currentAvailability=normalizeAvailability(profileSnapshot.data()?.availability);
        const removedSlots=currentAvailability.flatMap(entry=>entry.slots
          .filter(slot=>!nextAvailability.some(next=>next.date===entry.date&&next.slots.includes(slot)))
          .map(slot=>({date:entry.date,time:slot})));
        const reservationRefs=removedSlots.map(slot=>doc(
          db,'teacherProfiles',profile.uid,'reservations',`${slot.date}_${slot.time.replace(':','-')}`,
        ));
        const reservationSnapshots=await Promise.all(reservationRefs.map(reservationRef=>transaction.get(reservationRef)));
        if(removedSlots.some(slot=>activeBookings.some(booking=>(
          booking.date===slot.date&&normalizeTime(booking.time)===slot.time
        )))){
          throw new Error('Availability cannot be removed or changed while an active booking uses that slot.');
        }
        if(reservationSnapshots.some(snapshot=>snapshot.exists())){
          throw new Error('A slot reservation changed while saving. Refresh the availability list and try again.');
        }
        transaction.set(teacherRef,{uid:profile.uid,availability:nextAvailability,updatedAt:serverTimestamp()},{merge:true});
      });
      setAvailability(nextAvailability);
      setToast('Availability saved.');
    }catch(error){setToast(friendlyAuthError(error));}
    finally{setSaving(false);}
  };
  const content={
    dashboard:<><PageTitle title="Teacher Dashboard" subtitle={`Welcome, ${profile?.fullName || 'Teacher'}. Manage requests and grow your teaching impact.`}/>{loading?<Loader/>:<><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"><StatCard label="Total requests" value={bookings.length} icon={CalendarDays}/><StatCard label="Pending requests" value={bookings.filter(b=>b.status==='PENDING').length} icon={Clock3}/><StatCard label="Approved sessions" value={bookings.filter(b=>b.status==='APPROVED'||b.status==='CONFIRMED').length} icon={CheckCircle2} tone="green"/><StatCard label="Completed sessions" value={bookings.filter(b=>b.status==='COMPLETED').length} icon={CheckCircle2} tone="green"/><StatCard label="Paid bookings" value={bookings.filter(b=>b.paymentStatus==='PAID').length} icon={Wallet} tone="green"/><StatCard label="Paid earnings" value={rupees(bookings.filter(b=>b.paymentStatus==='PAID').reduce((n,b)=>n+Number(b.fee||0),0))} icon={Wallet} tone="green"/></div>{bookings.length===0&&<div className="mt-6 rounded-xl border border-dashed border-[#D8CFC1] bg-white py-10 text-center text-sm text-[#817970]">No booking requests yet. Add your skills and availability to get discovered.</div>}</>}</>,
    profile:<><PageTitle title="My Profile" subtitle="Keep your professional information up to date."/><div className="rounded-xl border border-[#E5DDD0] bg-white p-6"><div className="grid gap-4 sm:grid-cols-2"><div><label className="text-sm font-semibold">Professional headline</label><input value={profileForm.headline} onChange={e=>setProfileForm({...profileForm,headline:e.target.value})} className="mt-2 w-full rounded-lg border border-[#DDD4C6] px-3 py-2.5"/></div><div><label className="text-sm font-semibold">Experience</label><input value={profileForm.experience} onChange={e=>setProfileForm({...profileForm,experience:e.target.value})} placeholder="e.g. 6 years" className="mt-2 w-full rounded-lg border border-[#DDD4C6] px-3 py-2.5"/></div><div><label className="text-sm font-semibold">Education</label><input value={profileForm.education} onChange={e=>setProfileForm({...profileForm,education:e.target.value})} className="mt-2 w-full rounded-lg border border-[#DDD4C6] px-3 py-2.5"/></div><div><label className="text-sm font-semibold">Hourly fee (₹)</label><input type="number" value={profileForm.fee} onChange={e=>setProfileForm({...profileForm,fee:e.target.value})} className="mt-2 w-full rounded-lg border border-[#DDD4C6] px-3 py-2.5"/></div><div className="sm:col-span-2"><label className="text-sm font-semibold">Skills (comma separated)</label><input value={profileForm.skills} onChange={e=>setProfileForm({...profileForm,skills:e.target.value})} placeholder="Python, Java, UI/UX" className="mt-2 w-full rounded-lg border border-[#DDD4C6] px-3 py-2.5"/></div><div className="sm:col-span-2"><label className="text-sm font-semibold">About me</label><textarea value={profileForm.about} onChange={e=>setProfileForm({...profileForm,about:e.target.value})} rows={4} className="mt-2 w-full rounded-lg border border-[#DDD4C6] px-3 py-2.5"/></div></div><button onClick={saveProfile} className="mt-5 rounded-lg bg-[#A63D40] px-5 py-3 text-sm font-bold text-white">Save profile</button></div></>,
    skills:<><PageTitle title="My Skills" subtitle="Add the subjects you can teach."/><div className="rounded-xl border border-[#E5DDD0] bg-white p-5"><div className="grid gap-3 sm:grid-cols-[1fr_1fr_120px]"><input placeholder="Skill name" value={newSkill.name} onChange={e=>setNewSkill({...newSkill,name:e.target.value})} className="rounded-lg border border-[#DDD4C6] px-3 py-2.5"/><input placeholder="Short description" value={newSkill.description} onChange={e=>setNewSkill({...newSkill,description:e.target.value})} className="rounded-lg border border-[#DDD4C6] px-3 py-2.5"/><input type="number" min="0" placeholder="Hourly fee" value={newSkill.fee} onChange={e=>setNewSkill({...newSkill,fee:e.target.value})} className="rounded-lg border border-[#DDD4C6] px-3 py-2.5"/></div><button onClick={addSkill} disabled={saving} className="mt-4 flex items-center gap-2 rounded-lg bg-[#A63D40] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"><Plus size={16}/>Add skill</button></div>{skills.length?<div className="mt-5 grid gap-3 md:grid-cols-2">{skills.map((skill)=><div key={skill.name} className="flex justify-between rounded-xl border border-[#E5DDD0] bg-white p-4"><div><p className="font-bold">{skill.name}</p><p className="mt-1 text-sm text-[#817970]">{skill.description||'No description added.'}</p><p className="mt-2 text-sm font-bold">{Number.isFinite(skill.fee)?rupees(skill.fee):'Fee unavailable'} / hour</p></div><button disabled={saving} onClick={()=>saveSkills(skills.filter(item=>item.name!==skill.name))} aria-label={`Remove ${skill.name}`}><Trash2 size={18} className="text-[#A63D40]"/></button></div>)}</div>:<p className="mt-5 text-sm text-[#817970]">No skills added yet.</p>}</>,
    availability:<><PageTitle title="Availability" subtitle="Add any time of day; suggested times are optional."/><div className="rounded-xl border border-[#E5DDD0] bg-white p-5"><div className="flex flex-wrap items-end gap-3"><div><label className="text-sm font-semibold">Available date</label><input type="date" min={new Date().toISOString().slice(0,10)} value={date} onChange={event=>setDate(event.target.value)} className="mt-2 block rounded-lg border border-[#DDD4C6] px-3 py-2.5"/></div><button onClick={addAvailabilityDate} className="rounded-lg border border-[#DDD4C6] px-4 py-2.5 text-sm font-bold">Add date</button></div><div className="mt-5"><p className="text-sm font-semibold">Convenient suggestions (optional)</p><div className="mt-2 flex flex-wrap gap-2">{DEFAULT_TIME_SUGGESTIONS.map(slot=><button key={slot} onClick={()=>addAvailabilitySlot(slot)} className="rounded-full border border-[#DDD4C6] px-3 py-1.5 text-sm hover:border-[#A63D40]">{formatTime(slot)}</button>)}</div></div><div className="mt-5 flex flex-wrap items-end gap-3"><div><label className="text-sm font-semibold">Choose any custom time</label><input type="time" value={time} onChange={event=>setTime(event.target.value)} className="mt-2 block rounded-lg border border-[#DDD4C6] px-3 py-2.5"/></div><button onClick={()=>addAvailabilitySlot(time)} className="rounded-lg bg-[#A63D40] px-4 py-2.5 text-sm font-bold text-white">Add custom slot</button></div></div><div className="mt-5 space-y-3">{availability.length?availability.map(entry=>{const dateHasBookings=entry.slots.some(slot=>isReserved(entry.date,slot));return <section key={entry.date} className="rounded-xl border border-[#E5DDD0] bg-white p-4"><div className="flex flex-wrap items-end justify-between gap-3"><div><label className="text-xs font-semibold text-[#817970]">Availability date</label><input type="date" min={new Date().toISOString().slice(0,10)} value={entry.date} disabled={dateHasBookings} onChange={event=>updateAvailabilityDate(entry.date,event.target.value)} className="mt-1 block rounded-lg border border-[#DDD4C6] px-3 py-2 disabled:bg-[#F8F5EF]"/></div><button onClick={()=>removeAvailabilityDate(entry.date)} disabled={dateHasBookings} className="rounded-lg px-3 py-2 text-sm font-semibold text-[#A63D40] disabled:opacity-40">Delete date</button></div><div className="mt-4 space-y-2">{entry.slots.length?entry.slots.map(slot=>{const reserved=isReserved(entry.date,slot);return <div key={slot} className="flex flex-wrap items-center gap-3 rounded-lg bg-[#F8F5EF] p-3"><div className="min-w-28 text-sm font-semibold">{formatTime(slot)}</div><input aria-label={`Edit ${formatTime(slot)} time`} type="time" value={slot} disabled={reserved} onChange={event=>updateAvailabilitySlot(entry.date,slot,event.target.value)} className="rounded-lg border border-[#DDD4C6] px-3 py-2 disabled:opacity-50"/>{reserved&&<span className="text-xs text-[#817970]">Reserved by an active booking</span>}<button onClick={()=>removeAvailabilitySlot(entry.date,slot)} disabled={reserved} className="ml-auto p-2 disabled:opacity-40" aria-label={`Remove ${formatTime(slot)}`}><Trash2 size={18} className="text-[#A63D40]"/></button></div>}):<p className="text-sm text-[#817970]">No time slots added yet.</p>}</div></section>}):<div className="rounded-xl border border-dashed border-[#D8CFC1] bg-white py-10 text-center text-sm text-[#817970]">No availability dates added yet.</div>}</div><button onClick={saveAvailability} disabled={saving} className="mt-5 rounded-lg bg-[#A63D40] px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{saving?'Saving...':'Save availability'}</button></>,
    requests:<><PageTitle title="Booking Requests" subtitle="Approve or reject learner requests."/><div className="grid gap-3">{bookings.length?bookings.map(b=><div key={b.id} className="rounded-xl border border-[#E5DDD0] bg-white p-5"><div className="flex flex-wrap justify-between gap-3"><div><h3 className="font-bold">{b.learnerName}</h3><p className="text-sm text-[#817970]">{b.learnerEmail || 'Learner'} · {b.skill}</p></div><Status value={b.status}/></div><p className="mt-4 text-sm"><span className="text-[#817970]">Requested:</span> {formatDate(b.date)} · {formatTime(b.time)||'Time unavailable'}</p><p className="mt-2 text-sm text-[#756F68]">{b.message || 'No message.'}</p>{b.status==='PENDING'&&<div className="mt-4 flex gap-2"><button onClick={()=>updateStatus(b,'APPROVED')} className="rounded-lg bg-[#527061] px-4 py-2 text-sm font-bold text-white">Approve</button><button onClick={()=>updateStatus(b,'REJECTED')} className="rounded-lg border border-[#DDD4C6] px-4 py-2 text-sm font-bold">Reject</button></div>}</div>):<div className="rounded-xl border border-dashed border-[#D8CFC1] bg-white py-14 text-center text-sm text-[#817970]">No booking requests yet.</div>}</div></>,
    sessions:<><PageTitle title="My Sessions" subtitle="Approved and completed sessions."/><div className="grid gap-3">{bookings.filter(b=>['APPROVED','CONFIRMED','COMPLETED'].includes(b.status)).length?bookings.filter(b=>['APPROVED','CONFIRMED','COMPLETED'].includes(b.status)).map(b=><div key={b.id} className="flex items-center justify-between rounded-xl border border-[#E5DDD0] bg-white p-5"><div><p className="font-bold">{b.learnerName}</p><p className="mt-1 text-sm text-[#817970]">{b.skill} · {formatDate(b.date)} · {formatTime(b.time)||'Time unavailable'}</p></div><Status value={b.status}/></div>):<div className="rounded-xl border border-dashed border-[#D8CFC1] bg-white py-14 text-center text-sm text-[#817970]">No sessions to show yet.</div>}</div></>,
  };
  return <Sidebar role="teacher" active={page}>{dataError&&<p role="alert" className="mb-4 rounded-lg bg-[#F8EAEA] px-4 py-3 text-sm text-[#8E3538]">{dataError}</p>}{toast&&<div role="status" className="mb-4 rounded-lg bg-[#EDF5EF] px-4 py-3 text-sm font-semibold text-[#4D735B]">{toast}</div>}{loading?<Loader/>:content[page]||content.dashboard}</Sidebar>;
}

function AlumniDashboard({ profile, page='dashboard' }) {
  const navigate = useNavigate();
  const [classes,setClasses]=useState([]);
  const [enrollments,setEnrollments]=useState([]);
  const [loading,setLoading]=useState(true);
  const [dataError,setDataError]=useState('');
  const [toast,setToast]=useState('');
  const [form,setForm]=useState({title:'',skill:'',description:'',outcomes:'',fee:'',date:'',startTime:'',duration:'',maxStudents:''});
  useEffect(()=>{
    if(!profile?.uid) return undefined;
    let active=true;
    let classesLoaded=false;
    let enrollmentsLoaded=false;
    const finishLoading=()=>{
      if(active&&classesLoaded&&enrollmentsLoaded)setLoading(false);
    };
    const unsubscribeClasses=subscribeToAlumniClasses(
      profile.uid,
      (items)=>{
        if(!active)return;
        setClasses(items);
        classesLoaded=true;
        finishLoading();
      },
      (error)=>{
        if(!active)return;
        setClasses([]);
        setDataError(friendlyAuthError(error));
        classesLoaded=true;
        finishLoading();
      },
    );
    const unsubscribeEnrollments=subscribeToEnrollments(
      'alumniId',
      profile.uid,
      (items)=>{
        if(!active)return;
        setEnrollments(items);
        enrollmentsLoaded=true;
        finishLoading();
      },
      (error)=>{
        if(!active)return;
        setEnrollments([]);
        setDataError(friendlyAuthError(error));
        enrollmentsLoaded=true;
        finishLoading();
      },
    );
    return()=>{
      active=false;
      unsubscribeClasses();
      unsubscribeEnrollments();
    };
  },[profile?.uid]);
  const saveClass=async(status)=>{
    if(!form.title||!form.skill||!form.description||!form.fee||!form.date||!form.startTime||!form.duration){setToast('Please complete all required class fields.');return;}
    if(form.date<new Date().toISOString().slice(0,10)){setToast('Past dates cannot be used.');return;}
    try{
      await addDoc(collection(db,'classes'),{alumniId:profile.uid,alumniName:profile.fullName,title:form.title,skill:form.skill,description:form.description,learningOutcomes:form.outcomes,fee:Number(form.fee),date:form.date,startTime:form.startTime,duration:form.duration,maxStudents:Number(form.maxStudents)||null,enrolledCount:0,status,createdAt:serverTimestamp()});
      setToast(status==='PUBLISHED'?'Class published successfully.':'Draft saved successfully.');
      setForm({title:'',skill:'',description:'',outcomes:'',fee:'',date:'',startTime:'',duration:'',maxStudents:''});
    }catch(e){setToast(e.message);}
  };
  const deleteClass=async(item)=>{
    if(item.status==='PUBLISHED'||!window.confirm('Delete this unpublished class?')) return;
    try{await deleteDoc(doc(db,'classes',item.id));setToast('Draft deleted.');}catch(e){setDataError(friendlyAuthError(e));}
  };
  const markComplete=async(item)=>{
    try{await updateDoc(doc(db,'classes',item.id),{status:'COMPLETED'});setToast('Class marked completed.');}catch(e){setDataError(friendlyAuthError(e));}
  };
  const today=new Date().toISOString().slice(0,10);
  const upcomingClasses=classes.filter(item=>item.status==='PUBLISHED'&&typeof item.date==='string'&&item.date>=today).length;
  const content={
    dashboard:<><PageTitle title="Alumni Dashboard" subtitle={`Welcome, ${profile?.fullName || 'Alumni'}. Manage classes and student enrolments.`}/>{loading?<Loader/>:<><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"><StatCard label="Total classes" value={classes.length} icon={BookOpen}/><StatCard label="Total students" value={enrollments.length} icon={Users}/><StatCard label="Upcoming classes" value={upcomingClasses} icon={CalendarDays} tone="green"/><StatCard label="Completed classes" value={classes.filter(c=>c.status==='COMPLETED').length} icon={CheckCircle2}/><StatCard label="Paid enrollments" value={enrollments.filter(e=>e.paymentStatus==='PAID').length} icon={Wallet} tone="green"/><StatCard label="Earnings" value={rupees(enrollments.filter(e=>e.paymentStatus==='PAID').reduce((n,e)=>n+Number(e.fee||0),0))} icon={Wallet} tone="green"/></div>{classes.length===0&&<div className="mt-6 rounded-xl border border-dashed border-[#D8CFC1] bg-white py-10 text-center"><p className="text-sm text-[#817970]">No classes yet.</p><button onClick={()=>navigate('/alumni/create')} className="mt-2 text-sm font-bold text-[#A63D40]">Create your first class from the sidebar</button></div>}</>}</>,
    profile:<><PageTitle title="Alumni Profile" subtitle="Present your experience to learners."/><div className="rounded-xl border border-[#E5DDD0] bg-white p-6"><div className="flex items-center gap-4"><span className="grid h-16 w-16 place-items-center rounded-full bg-[#F1E7E4] text-xl font-bold text-[#A63D40]">{getInitials(profile?.fullName)}</span><div><h2 className="text-xl font-bold">{profile?.fullName || 'Skill Swap User'}</h2><p className="text-sm text-[#817970]">{profile?.email || 'Email unavailable'}</p></div></div><div className="mt-6 grid gap-4 sm:grid-cols-2"><div><p className="text-xs text-[#817970]">Role</p><p className="mt-1 font-semibold">Alumni</p></div><div><p className="text-xs text-[#817970]">Created classes</p><p className="mt-1 font-semibold">{classes.length}</p></div></div></div></>,
    create:<><PageTitle title="Create Group Class" subtitle="Publish a class or save it as a draft."/><div className="rounded-xl border border-[#E5DDD0] bg-white p-6"><div className="grid gap-4 sm:grid-cols-2"><div><label className="text-sm font-semibold">Class title *</label><input value={form.title} onChange={e=>setForm({...form,title:e.target.value})} className="mt-2 w-full rounded-lg border border-[#DDD4C6] px-3 py-2.5"/></div><div><label className="text-sm font-semibold">Skill name *</label><input value={form.skill} onChange={e=>setForm({...form,skill:e.target.value})} className="mt-2 w-full rounded-lg border border-[#DDD4C6] px-3 py-2.5"/></div><div className="sm:col-span-2"><label className="text-sm font-semibold">Description *</label><textarea value={form.description} onChange={e=>setForm({...form,description:e.target.value})} rows={3} className="mt-2 w-full rounded-lg border border-[#DDD4C6] px-3 py-2.5"/></div><div className="sm:col-span-2"><label className="text-sm font-semibold">What students will learn</label><textarea value={form.outcomes} onChange={e=>setForm({...form,outcomes:e.target.value})} rows={3} className="mt-2 w-full rounded-lg border border-[#DDD4C6] px-3 py-2.5"/></div><div><label className="text-sm font-semibold">Class fee (₹) *</label><input type="number" value={form.fee} onChange={e=>setForm({...form,fee:e.target.value})} className="mt-2 w-full rounded-lg border border-[#DDD4C6] px-3 py-2.5"/></div><div><label className="text-sm font-semibold">Class date *</label><input type="date" min={new Date().toISOString().slice(0,10)} value={form.date} onChange={e=>setForm({...form,date:e.target.value})} className="mt-2 w-full rounded-lg border border-[#DDD4C6] px-3 py-2.5"/></div><div><label className="text-sm font-semibold">Start time *</label><input type="time" value={form.startTime} onChange={e=>setForm({...form,startTime:e.target.value})} className="mt-2 w-full rounded-lg border border-[#DDD4C6] px-3 py-2.5"/></div><div><label className="text-sm font-semibold">Duration *</label><input value={form.duration} onChange={e=>setForm({...form,duration:e.target.value})} placeholder="e.g. 2 hours" className="mt-2 w-full rounded-lg border border-[#DDD4C6] px-3 py-2.5"/></div><div><label className="text-sm font-semibold">Maximum students</label><input type="number" value={form.maxStudents} onChange={e=>setForm({...form,maxStudents:e.target.value})} className="mt-2 w-full rounded-lg border border-[#DDD4C6] px-3 py-2.5"/></div></div><div className="mt-6 flex gap-3"><button onClick={()=>saveClass('DRAFT')} className="rounded-lg border border-[#DDD4C6] px-5 py-3 text-sm font-bold">Save as Draft</button><button onClick={()=>saveClass('PUBLISHED')} className="rounded-lg bg-[#A63D40] px-5 py-3 text-sm font-bold text-white">Publish Class</button></div></div></>,
    classes:<><PageTitle title="My Classes" subtitle="View and manage your published classes."/><div className="grid gap-4 md:grid-cols-2">{classes.length?classes.map(c=><div key={c.id} className="rounded-xl border border-[#E5DDD0] bg-white p-5"><div className="flex items-start justify-between"><h3 className="font-bold">{c.title || 'Untitled class'}</h3><Status value={c.status || 'DRAFT'}/></div><p className="mt-2 text-sm text-[#A63D40]">{c.skill || 'Skill not specified'}</p><p className="mt-3 text-sm text-[#817970]">{formatDate(c.date)} · {c.startTime || 'Time not set'}</p><p className="mt-2 text-sm text-[#817970]">Students enrolled: {Number(c.enrolledCount) || 0}{c.maxStudents ? ` / ${c.maxStudents}` : ''}</p><div className="mt-5 flex flex-wrap gap-2"><button onClick={()=>markComplete(c)} className="rounded-lg border border-[#DDD4C6] px-3 py-2 text-xs font-bold">Mark completed</button>{c.status==='DRAFT'&&<button onClick={()=>deleteClass(c)} className="rounded-lg text-[#A63D40]"><Trash2 size={17}/></button>}</div></div>):<div className="col-span-full rounded-xl border border-dashed border-[#D8CFC1] bg-white py-14 text-center text-sm text-[#817970]">No classes created yet.</div>}</div></>,
    enrollments:<><PageTitle title="Student Enrollments" subtitle="See learners and their payment status."/><div className="overflow-hidden rounded-xl border border-[#E5DDD0] bg-white">{enrollments.length?<div className="divide-y divide-[#EEE7DB]">{enrollments.map(e=><div key={e.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="font-bold">{e.learnerName||'Learner'}</p><p className="mt-1 text-sm text-[#817970]">Class ID: {e.classId}</p></div><div className="flex gap-2"><Status value={e.status}/><Status value={e.paymentStatus}/></div></div>)}</div>:<p className="py-14 text-center text-sm text-[#817970]">No enrollments yet.</p>}</div></>,
  };
  return <Sidebar role="alumni" active={page}>{dataError&&<p role="alert" className="mb-4 rounded-lg bg-[#F8EAEA] px-4 py-3 text-sm text-[#8E3538]">{dataError}</p>}{toast&&<div role="status" className="mb-4 rounded-lg bg-[#EDF5EF] px-4 py-3 text-sm font-semibold text-[#4D735B]">{toast}</div>}{loading?<Loader/>:content[page]||content.dashboard}</Sidebar>;
}

function AppRoutes() {
  const { userProfile, profileStatus, firebaseUser } = useAuth();
  return <Routes>
    <Route path="/" element={firebaseUser && ['missing','invalid','error'].includes(profileStatus) ? <Navigate to="/account-recovery" replace /> : <Home profile={userProfile} />} />
    <Route path="/login" element={<AuthPage mode="login" profile={userProfile} />} />
    <Route path="/register/:role" element={<AuthPage mode="register" profile={userProfile} />} />
    <Route path="/account-recovery" element={<AccountRecovery />} />
    <Route path="/explore" element={<Navigate to="/learner/explore" replace />} />
    <Route path="/learner/explore" element={<ProtectedRoute allowedRoles={['learner']}><ExploreSkills key={userProfile?.uid} profile={userProfile} /></ProtectedRoute>} />
    <Route path="/learner/ai-assistant" element={<ProtectedRoute allowedRoles={['learner']}><LearnerAiAssistantPage key={userProfile?.uid} profile={userProfile} /></ProtectedRoute>} />
    {['dashboard','bookings','classes','profile'].map((page) => <Route key={page} path={`/learner/${page}`} element={<ProtectedRoute allowedRoles={['learner']}><LearnerDashboard key={userProfile?.uid} profile={userProfile} page={page} /></ProtectedRoute>} />)}
    <Route path="/learner" element={<ProtectedRoute allowedRoles={['learner']}><LearnerDashboard key={userProfile?.uid} profile={userProfile} /></ProtectedRoute>} />
    {['dashboard','profile','skills','availability','requests','sessions'].map((page) => <Route key={page} path={`/teacher/${page}`} element={<ProtectedRoute allowedRoles={['teacher']}><TeacherDashboard key={userProfile?.uid} profile={userProfile} page={page} /></ProtectedRoute>} />)}
    <Route path="/teacher/bookings" element={<ProtectedRoute allowedRoles={['teacher']}><TeacherDashboard key={userProfile?.uid} profile={userProfile} page="requests" /></ProtectedRoute>} />
    <Route path="/teacher" element={<ProtectedRoute allowedRoles={['teacher']}><TeacherDashboard key={userProfile?.uid} profile={userProfile} /></ProtectedRoute>} />
    {['dashboard','profile','create','classes','enrollments'].map((page) => <Route key={page} path={`/alumni/${page}`} element={<ProtectedRoute allowedRoles={['alumni']}><AlumniDashboard key={userProfile?.uid} profile={userProfile} page={page} /></ProtectedRoute>} />)}
    <Route path="/alumni" element={<ProtectedRoute allowedRoles={['alumni']}><AlumniDashboard key={userProfile?.uid} profile={userProfile} /></ProtectedRoute>} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>;
}

function App() {
  return <BrowserRouter><AuthProvider><AppRoutes /></AuthProvider></BrowserRouter>;
}

export default App;