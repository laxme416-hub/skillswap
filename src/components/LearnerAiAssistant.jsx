import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight, BookOpen, CalendarDays, MessageCircle, Send, Sparkles, WandSparkles, X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { createClassEnrollment } from '../services/enrollmentService';
import {
  analyzeLearningGoal, generateLearningRoadmap, matchAlumniClasses, matchTeachers, recommendSkills,
} from '../utils/aiRecommendation';
import { friendlyAuthError } from '../utils/authHelpers';

const suggestedPrompts = [
  'Recommend a skill for me.',
  'Create a career roadmap.',
  'I want to become a developer.',
  'Find Python teachers.',
  'Show me beginner-friendly classes.',
  'What should I learn after JavaScript?',
];
let messageSequence = 0;

function nextMessageId(role) {
  messageSequence += 1;
  return `${role}-${messageSequence}`;
}

function formatFee(value) {
  const fee = Number(value);
  return value !== null && value !== undefined && value !== '' && Number.isFinite(fee) && fee >= 0
    ? `₹${fee.toLocaleString('en-IN')}`
    : 'Fee not listed';
}

function formatDate(value) {
  if (!value) return '';
  const parsed = new Date(`${value}T12:00:00`);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function timestamp() {
  return new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function recommendationMessage(question, analysis, skills, teachers, classes) {
  if (!skills.length && !teachers.length && !classes.length) {
    return 'I couldn’t find a close match in the current skill catalog. Try a skill or goal such as Python, UI/UX design, data science, or full-stack development.';
  }
  if (analysis.intent === 'teachers') {
    return teachers.length
      ? `I found ${teachers.length} teacher${teachers.length === 1 ? '' : 's'} in the current teacher listings whose skills match your request.`
      : 'I couldn’t find a teacher listing for that skill right now. You can try another skill or check Explore Skills again later.';
  }
  if (analysis.intent === 'classes') {
    return classes.length
      ? `Here are ${classes.length} published alumni class${classes.length === 1 ? '' : 'es'} that match.`
      : 'I couldn’t find a published alumni class for that request right now. Try another skill or check back later.';
  }
  const goals = analysis.careerGoal ? ` for your ${analysis.careerGoal} goal` : '';
  return `Based on “${question},” here are relevant skills${goals}. I’ve included matching teachers and currently published alumni classes from Skill Swap.`;
}

function TeacherCard({ teacher, navigate }) {
  const skill = (teacher.skills || []).find((item) => item.name === teacher.matchedSkill)
    || (teacher.skills || [])[0];
  const available = (teacher.availability || [])
    .filter((entry) => entry.date >= new Date().toISOString().slice(0, 10) && entry.slots?.length)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  const search = new URLSearchParams({
    q: teacher.matchedSkill || skill?.name || '',
    skill: teacher.matchedSkill || skill?.name || '',
  });
  return <article className="rounded-xl border border-[#E8E0D3] bg-white p-4">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="truncate font-bold">{teacher.fullName || 'Teacher profile'}</p>
        <p className="mt-1 text-sm text-[#756F68]">{teacher.matchedSkill || skill?.name}</p>
      </div>
      <span className="shrink-0 rounded-full bg-[#EDF3EF] px-2.5 py-1 text-xs font-bold text-[#527061]">{teacher.matchScore}% match</span>
    </div>
    <p className="mt-3 flex items-center gap-2 text-xs text-[#817970]"><CalendarDays size={14} />{available ? `Next availability: ${formatDate(available.date)} · ${available.slots.length} slot${available.slots.length === 1 ? '' : 's'}` : 'No upcoming availability listed'}</p>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#EEE7DB] pt-3">
      <span className="text-sm font-bold">{formatFee(skill?.fee)}<span className="font-normal text-[#817970]"> / hour</span></span>
      <div className="flex gap-2">
        <button onClick={() => navigate(`/learner/explore?q=${encodeURIComponent(teacher.fullName || teacher.matchedSkill || '')}`)} className="rounded-lg border border-[#DDD4C6] px-3 py-2 text-xs font-bold">View Teacher</button>
        <button disabled={!teacher.uid || !teacher.fullName} onClick={() => navigate(`/learner/explore?${search.toString()}&teacher=${encodeURIComponent(teacher.uid)}`)} className="rounded-lg bg-[#A63D40] px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Book Session</button>
      </div>
    </div>
  </article>;
}

function ClassCard({ item, navigate, profile, onNotice }) {
  const [joining, setJoining] = useState(false);
  const searchTerm = item.skill || item.title || '';
  const join = async () => {
    setJoining(true);
    onNotice('');
    try {
      await createClassEnrollment({ learner: profile, classId: item.classId });
      onNotice(`You’re enrolled in ${item.title || 'the class'}.`);
    } catch (error) {
      onNotice(friendlyAuthError(error) || 'Could not join this class.', true);
    } finally {
      setJoining(false);
    }
  };
  return <article className="rounded-xl border border-[#E8E0D3] bg-white p-4">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="font-bold">{item.title || 'Alumni class'}</p>
        <p className="mt-1 text-sm text-[#756F68]">{item.skill || 'Skill not listed'} · {item.alumniName || 'Name not listed'}</p>
      </div>
      <span className="shrink-0 rounded-full bg-[#EDF3EF] px-2.5 py-1 text-xs font-bold text-[#527061]">{item.matchScore}% match</span>
    </div>
    <p className="mt-3 flex items-center gap-2 text-xs text-[#817970]"><CalendarDays size={14} />{formatDate(item.date) || 'Schedule not listed'}{item.startTime ? ` · ${item.startTime}` : ''}{item.duration ? ` · ${item.duration}` : ''}</p>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#EEE7DB] pt-3">
      <span className="text-sm font-bold">{formatFee(item.fee)}</span>
      <div className="flex gap-2">
        <button onClick={() => navigate(`/learner/explore?q=${encodeURIComponent(searchTerm)}`)} className="rounded-lg border border-[#DDD4C6] px-3 py-2 text-xs font-bold">View Class</button>
        <button onClick={join} disabled={joining || !item.classId} className="rounded-lg bg-[#A63D40] px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{joining ? 'Joining…' : 'Join Class'}</button>
      </div>
    </div>
  </article>;
}

function RoadmapCard({ roadmap }) {
  if (!roadmap) return null;
  return <section className="mt-4 rounded-xl border border-[#E8E0D3] bg-[#FFFEFC] p-4">
    <div className="flex items-start justify-between gap-3">
      <div>
        <p className="font-bold">Your learning roadmap</p>
        <p className="mt-1 text-xs text-[#817970]">{roadmap.goal} · {roadmap.level} · about {roadmap.estimatedWeeks} weeks</p>
      </div>
      <BookOpen size={18} className="shrink-0 text-[#A63D40]" />
    </div>
    {roadmap.completedSkills.length > 0 && <p className="mt-3 text-xs text-[#527061]">Already familiar with: {roadmap.completedSkills.join(', ')}</p>}
    {roadmap.phases.length ? <ol className="mt-3 space-y-3">
      {roadmap.phases.map((phase, index) => <li key={`${phase.title}-${index}`} className="flex gap-3">
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#F1E7E4] text-xs font-bold text-[#A63D40]">{index + 1}</span>
        <div>
          <p className="text-sm font-semibold">{phase.schedule}: {phase.title}</p>
          <p className="mt-1 text-xs leading-5 text-[#756F68]">{phase.learningObjectives.join(' · ')}</p>
          <p className="mt-1 text-xs font-medium text-[#527061]">Next: {phase.recommendedNextStep}</p>
        </div>
      </li>)}
    </ol> : <p className="mt-3 text-sm text-[#756F68]">You already cover the suggested skills. Choose a project to practice and deepen them.</p>}
  </section>;
}

function MessageRecommendations({ message, navigate, profile, onNotice }) {
  const { recommendations, roadmap } = message;
  if (!recommendations && !roadmap) return null;
  return <div className="mt-3 space-y-4">
    {recommendations?.skills?.length > 0 && <section>
      <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[#817970]">Recommended skills</p>
      <div className="flex flex-wrap gap-2">{recommendations.skills.map((skill) => <span key={skill.name} className="rounded-full bg-[#F5F1E9] px-3 py-1.5 text-xs font-semibold">{skill.name} · {skill.matchScore}%</span>)}</div>
    </section>}
    {recommendations?.teachers?.length > 0 && <section>
      <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[#817970]">Matching teachers</p>
      <div className="space-y-2">{recommendations.teachers.slice(0, 3).map((teacher) => <TeacherCard key={teacher.uid} teacher={teacher} navigate={navigate} />)}</div>
    </section>}
    {recommendations?.classes?.length > 0 && <section>
      <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[#817970]">Published alumni classes</p>
      <div className="space-y-2">{recommendations.classes.slice(0, 3).map((item) => <ClassCard key={item.classId} item={item} navigate={navigate} profile={profile} onNotice={onNotice} />)}</div>
    </section>}
    <RoadmapCard roadmap={roadmap} />
  </div>;
}

export default function LearnerAiAssistant({ profile, teachers = [], classes = [], loading = false, dataError = '' }) {
  const navigate = useNavigate();
  const profileSkills = [
    ...(Array.isArray(profile?.currentSkills) ? profile.currentSkills : []),
    ...(Array.isArray(profile?.skills) ? profile.skills : []),
  ].map((skill) => typeof skill === 'string' ? skill : skill?.name).filter(Boolean);
  const [messages, setMessages] = useState(() => [{
    id: 'welcome',
    role: 'assistant',
    text: 'Hi! I’m your Skill Swap learning assistant. Tell me what you’d like to learn or where you want your skills to take you. I’ll suggest a learning path and show relevant teachers and published classes available on Skill Swap.',
    time: timestamp(),
  }]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const [noticeState, setNotice] = useState({ text: '', error: false });
  const [showRoadmapForm, setShowRoadmapForm] = useState(false);
  const [roadmapForm, setRoadmapForm] = useState({
    goal: '',
    level: 'Beginner',
    currentSkills: profileSkills.join(', '),
    dailyHours: '1',
  });
  const [roadmapError, setRoadmapError] = useState('');
  const endRef = useRef(null);
  const notice = noticeState.text;
  const previousAnalysis = [...messages].reverse().find((message) => message.analysis)?.analysis;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, typing]);

  const sendMessage = (prompt = input) => {
    const question = prompt.trim();
    if (!question || typing || loading) return;
    setInput('');
    setNotice({ text: '', error: false });
    const userMessage = { id: nextMessageId('user'), role: 'user', text: question, time: timestamp() };
    setMessages((current) => [...current, userMessage]);
    setTyping(true);
    window.setTimeout(() => {
      const currentSkills = profileSkills;
      const analysis = analyzeLearningGoal(question, currentSkills);
      if (!analysis.matchedSkills.length && !analysis.careerGoal && previousAnalysis) {
        analysis.matchedSkills = previousAnalysis.matchedSkills;
        analysis.targetSkills = previousAnalysis.targetSkills;
        analysis.careerGoal = previousAnalysis.careerGoal;
        analysis.currentSkills = [...new Set([...analysis.currentSkills, ...(previousAnalysis.currentSkills || [])])];
        analysis.contextual = true;
      }
      const skills = recommendSkills(analysis, [], 5);
      const teacherMatches = matchTeachers(teachers, analysis, currentSkills);
      const classMatches = matchAlumniClasses(classes, analysis, currentSkills);
      const assistantMessage = {
        id: nextMessageId('assistant'),
        role: 'assistant',
        text: recommendationMessage(question, analysis, skills, teacherMatches, classMatches),
        time: timestamp(),
        analysis,
        recommendations: {
          skills,
          teachers: analysis.intent === 'classes' ? [] : teacherMatches,
          classes: analysis.intent === 'teachers' ? [] : classMatches,
        },
        roadmap: analysis.intent === 'roadmap' && analysis.targetSkills.length ? generateLearningRoadmap({
          goal: analysis.careerGoal || question,
          level: analysis.level || profile?.learningLevel || 'Beginner',
          currentSkills,
          dailyHours: 1,
          targetSkills: analysis.targetSkills,
        }) : null,
      };
      setMessages((current) => [...current, assistantMessage]);
      setTyping(false);
    }, 420);
  };

  const clearChat = () => {
    setMessages([{
      id: nextMessageId('welcome'),
      role: 'assistant',
      text: 'Chat cleared. What would you like to learn next?',
      time: timestamp(),
    }]);
    setNotice({ text: '', error: false });
  };

  const generateRoadmap = (event) => {
    event.preventDefault();
    setRoadmapError('');
    if (!roadmapForm.goal.trim()) {
      setRoadmapError('Enter a career or learning goal to create your roadmap.');
      return;
    }
    const currentSkills = roadmapForm.currentSkills.split(',').map((skill) => skill.trim()).filter(Boolean);
    const roadmap = generateLearningRoadmap({
      goal: roadmapForm.goal,
      level: roadmapForm.level,
      currentSkills,
      dailyHours: Number(roadmapForm.dailyHours),
    });
    if (roadmap.phases.length === 0 && roadmap.completedSkills.length === 0) {
      setRoadmapError('I couldn’t find a matching skill path for that goal. Try a goal like full-stack developer, data science, or UI/UX design.');
      return;
    }
    setMessages((current) => [...current, {
      id: nextMessageId('roadmap'),
      role: 'assistant',
      text: `I built a learning roadmap for ${roadmap.goal} based on your ${roadmap.level.toLowerCase()} level and ${roadmap.dailyHours} daily learning hour${roadmap.dailyHours === 1 ? '' : 's'}.`,
      time: timestamp(),
      roadmap,
    }]);
    setShowRoadmapForm(false);
    setRoadmapForm((current) => ({ ...current, goal: '' }));
  };

  const showNotice = (text, error = false) => setNotice({ text, error });

  return <div>
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-[#F1E7E4] px-3 py-1.5 text-xs font-bold text-[#A63D40]"><Sparkles size={14} /> Skill Swap AI · Your Personal Learning Assistant</p>
        <h1 className="text-3xl font-bold tracking-tight">Meet Your Learning Assistant</h1>
        <p className="mt-2 text-sm text-[#7A746D]">Tell us what you want to learn. We'll help you find the right path.</p>
      </div>
      <button onClick={clearChat} disabled={typing} className="inline-flex items-center gap-2 rounded-lg border border-[#DDD4C6] bg-white px-3 py-2 text-sm font-semibold text-[#716B65] disabled:opacity-50"><X size={15} /> Clear chat</button>
    </header>

    {dataError && <p role="alert" className="mb-4 rounded-lg bg-[#F8EAEA] px-4 py-3 text-sm text-[#8E3538]">{dataError}</p>}
    {notice && <p role={noticeState.error ? 'alert' : 'status'} className={`mb-4 rounded-lg px-4 py-3 text-sm ${noticeState.error ? 'bg-[#F8EAEA] text-[#8E3538]' : 'bg-[#EDF5EF] text-[#4D735B]'}`}>{notice}</p>}

    <div className="overflow-hidden rounded-2xl border border-[#E5DDD0] bg-white shadow-sm">
      <div className="flex items-center gap-3 border-b border-[#EEE7DB] bg-[#FFFEFC] px-4 py-3 sm:px-6">
        <span className="grid h-10 w-10 place-items-center rounded-full bg-[#F1E7E4] text-[#A63D40]"><Sparkles size={20} /></span>
        <div><p className="text-sm font-bold">Skill Swap Learning Assistant</p><p className="text-xs text-[#817970]">Local skill matching · No external AI service</p></div>
        <span className="ml-auto flex items-center gap-1.5 text-xs text-[#527061]"><span className="h-2 w-2 rounded-full bg-[#6E9A7B]" /> Ready</span>
      </div>

      <div className="soft-scroll max-h-[58vh] min-h-[360px] space-y-5 overflow-y-auto bg-[#FCFAF6] px-3 py-5 sm:px-6">
        {messages.map((message) => <div key={message.id} className={`flex gap-2.5 sm:gap-3 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
          {message.role === 'assistant' && <span className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#F1E7E4] text-[#A63D40]"><Sparkles size={16} /></span>}
          <div className={`min-w-0 max-w-[92%] sm:max-w-[85%] ${message.role === 'user' ? 'order-first' : ''}`}>
            <div className={`rounded-2xl px-4 py-3 text-sm leading-6 ${message.role === 'user' ? 'rounded-br-md bg-[#A63D40] text-white' : 'rounded-bl-md border border-[#E8E0D3] bg-white text-[#393633]'}`}>
              {message.text}
              <p className={`mt-1.5 text-[10px] ${message.role === 'user' ? 'text-white/70' : 'text-[#9A9288]'}`}>{message.time}</p>
            </div>
            <MessageRecommendations message={message} navigate={navigate} profile={profile} onNotice={showNotice} />
          </div>
          {message.role === 'user' && <span className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#EAE4D9] text-xs font-bold text-[#716B65]">{(profile?.fullName || 'You').slice(0, 1).toUpperCase()}</span>}
        </div>)}
        {typing && <div className="flex items-center gap-2.5"><span className="grid h-8 w-8 place-items-center rounded-full bg-[#F1E7E4] text-[#A63D40]"><Sparkles size={16} /></span><div className="flex items-center gap-1 rounded-xl border border-[#E8E0D3] bg-white px-4 py-3" role="status" aria-label="Assistant is thinking"><span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#A63D40]" /><span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#A63D40] [animation-delay:120ms]" /><span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#A63D40] [animation-delay:240ms]" /></div></div>}
        {loading && <p className="text-center text-xs text-[#817970]">Loading current teachers and published classes…</p>}
        <div ref={endRef} />
      </div>

      <div className="border-t border-[#EEE7DB] bg-white p-3 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="text-xs font-bold uppercase tracking-wide text-[#817970]">Try asking</p>
          <button onClick={() => setShowRoadmapForm((open) => !open)} className="inline-flex items-center gap-1.5 text-xs font-bold text-[#A63D40]"><WandSparkles size={14} /> Generate My Learning Roadmap</button>
        </div>
        <div className="soft-scroll mb-4 flex gap-2 overflow-x-auto pb-1">
          {suggestedPrompts.map((prompt) => <button key={prompt} onClick={() => sendMessage(prompt)} disabled={typing || loading} className="shrink-0 rounded-full border border-[#E5DDD0] bg-[#FFFEFC] px-3 py-2 text-xs font-medium text-[#625D57] hover:border-[#A63D40] hover:text-[#A63D40] disabled:opacity-50">{prompt}</button>)}
        </div>
        {showRoadmapForm && <form onSubmit={generateRoadmap} className="mb-4 rounded-xl border border-[#E5DDD0] bg-[#FCFAF6] p-4">
          <div className="mb-3 flex items-center justify-between"><p className="font-bold">Personalize your roadmap</p><button type="button" onClick={() => setShowRoadmapForm(false)} aria-label="Close roadmap form"><X size={16} /></button></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-[#625D57] sm:col-span-2">What do you want to become?
              <input value={roadmapForm.goal} onChange={(event) => setRoadmapForm({ ...roadmapForm, goal: event.target.value })} placeholder="e.g. Full-stack developer" className="mt-1.5 w-full rounded-lg border border-[#DDD4C6] bg-white px-3 py-2.5 text-sm" />
            </label>
            <label className="text-xs font-semibold text-[#625D57]">Current knowledge level
              <select value={roadmapForm.level} onChange={(event) => setRoadmapForm({ ...roadmapForm, level: event.target.value })} className="mt-1.5 w-full rounded-lg border border-[#DDD4C6] bg-white px-3 py-2.5 text-sm">
                {['Beginner', 'Intermediate', 'Advanced'].map((level) => <option key={level}>{level}</option>)}
              </select>
            </label>
            <label className="text-xs font-semibold text-[#625D57]">Daily learning time
              <select value={roadmapForm.dailyHours} onChange={(event) => setRoadmapForm({ ...roadmapForm, dailyHours: event.target.value })} className="mt-1.5 w-full rounded-lg border border-[#DDD4C6] bg-white px-3 py-2.5 text-sm">
                {[['0.5', '30 minutes'], ['1', '1 hour'], ['2', '2 hours'], ['3', '3 hours'], ['4', '4 hours']].map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="text-xs font-semibold text-[#625D57] sm:col-span-2">Skills you already know <span className="font-normal">(comma separated)</span>
              <input value={roadmapForm.currentSkills} onChange={(event) => setRoadmapForm({ ...roadmapForm, currentSkills: event.target.value })} placeholder="e.g. JavaScript, SQL" className="mt-1.5 w-full rounded-lg border border-[#DDD4C6] bg-white px-3 py-2.5 text-sm" />
            </label>
          </div>
          {roadmapError && <p role="alert" className="mt-3 text-xs text-[#8E3538]">{roadmapError}</p>}
          <button className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#A63D40] px-4 py-2.5 text-sm font-bold text-white">Create roadmap <ArrowRight size={15} /></button>
        </form>}
        <form onSubmit={(event) => { event.preventDefault(); sendMessage(); }} className="flex items-center gap-2 rounded-xl border border-[#DDD4C6] bg-[#FCFAF6] p-2 focus-within:border-[#A63D40]">
          <MessageCircle size={18} className="ml-1 shrink-0 text-[#9A9288]" />
          <input value={input} onChange={(event) => setInput(event.target.value)} disabled={typing || loading} aria-label="Ask your learning assistant" placeholder="Tell me what you want to learn…" className="min-w-0 flex-1 bg-transparent px-1 py-2 text-sm outline-none placeholder:text-[#9A9288]" />
          <button type="submit" disabled={!input.trim() || typing || loading} aria-label="Send message" className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[#A63D40] text-white disabled:cursor-not-allowed disabled:opacity-45"><Send size={17} /></button>
        </form>
        <p className="mt-2 text-center text-[10px] text-[#9A9288]">Recommendations use skill keywords and current Skill Swap listings. No external AI model is processing your messages.</p>
      </div>
    </div>
  </div>;
}
