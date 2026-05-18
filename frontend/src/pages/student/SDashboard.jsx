// frontend/src/pages/student/SDashboard.jsx
import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BrainCircuit, CheckCircle2, Clock } from 'lucide-react';
import gsap from 'gsap';
import api from '../../utils/api';
import { AnimatedCounter, RiskBadge } from '../../components/Animations';

export default function SDashboard() {
  const containerRef = useRef(null);
  const greetingRef = useRef(null);
  
  const [realUser, setRealUser] = useState({ full_name: 'Student', department: 'BCA', current_cgpa: 'N/A' });
  const [greeting, setGreeting] = useState('');
  
  const [aiData, setAiData] = useState({ predicted_grade: '-', confidence_score: 0, risk_level: 'LOW' });
  const [recordData, setRecordData] = useState({ attendance_pct: 0, study_hours: 0 });

  const [tasks, setTasks] = useState([
    { id: 1, text: "Review latest lecture notes", done: false },
    { id: 2, text: "Complete pending assignments", done: false }
  ]);

  useEffect(() => {
    // 1. Dynamic Time Greeting
    const hour = new Date().getHours();
    if (hour < 12) setGreeting('Good morning');
    else if (hour < 18) setGreeting('Good afternoon');
    else setGreeting('Good evening');

    // 2. Fetch User and Real AI Data
    const savedUser = JSON.parse(localStorage.getItem('user') || '{}');
    if (savedUser.full_name) {
      setRealUser({
        full_name: savedUser.full_name,
        department: savedUser.department || 'BCA',
        current_cgpa: savedUser.current_cgpa || 'N/A'
      });

      // Use the API interceptor to get actual stats from DB
      const fetchHistory = async () => {
        try {
          const identifier = savedUser.enrollment_no || savedUser.identifier || savedUser.email;
          if (identifier && !identifier.includes('admin.')) {
            const res = await api.get(`/predict/history/${identifier}`);
            if (res.data.latest_prediction) {
              setAiData(res.data.latest_prediction);
            }
            if (res.data.latest_record) {
              setRecordData(res.data.latest_record);
            }
          }
        } catch (err) {
          console.error("Failed fetching AI stats", err);
        }
      };
      fetchHistory();
    }
  }, []);

  useEffect(() => {
    if (!greeting || !realUser.full_name) return;
    
    let ctx = gsap.context(() => {
      gsap.from('.stagger-item', { y: 20, opacity: 0, duration: 0.6, stagger: 0.1, ease: 'power2.out', delay: 0.2 });
      
      const text = `${greeting}, ${realUser.full_name.split(' ')[0]}.`;
      if(greetingRef.current) {
          greetingRef.current.innerText = '';
          const chars = text.split('');
          chars.forEach((char, i) => {
            const span = document.createElement('span');
            span.innerText = char === ' ' ? '\u00A0' : char;
            span.style.opacity = 0;
            greetingRef.current.appendChild(span);
            gsap.to(span, { opacity: 1, duration: 0.1, delay: i * 0.04, ease: "none" });
          });
      }
    }, containerRef);
    return () => ctx.revert();
  }, [greeting, realUser.full_name]);

  const toggleTask = (taskId) => {
    setTasks(tasks.map(t => t.id === taskId ? { ...t, done: !t.done } : t));
  };

  return (
    <div className="p-10 max-w-[900px] mx-auto animate-fade-in" ref={containerRef}>
      
      <div className="mb-10 border-b border-rule pb-6">
        <h1 ref={greetingRef} className="font-serif text-[42px] text-ink mb-2"></h1>
        <p className="font-sans text-[15px] text-ink-2">Department of {realUser.department} · Current Term</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
        <div className="stagger-item editorial-card p-5 border-t-2 border-t-ink hover:bg-surface/80 transition-colors">
          <div className="meta-label mb-2">Past CGPA</div>
          <div className="font-serif text-[32px] text-ink leading-none">
             {recordData.past_cgpa ? <AnimatedCounter value={parseFloat(recordData.past_cgpa)} isDecimal={true} /> : '--'}
          </div>
        </div>
        <div className="stagger-item editorial-card p-5 border-t-2 border-t-info hover:bg-surface/80 transition-colors">
          <div className="meta-label mb-2 text-info">Projected</div>
          <div className="font-serif text-[32px] text-info leading-none">{aiData.predicted_grade}</div>
        </div>
        <div className="stagger-item editorial-card p-5 border-t-2 border-t-success hover:bg-surface/80 transition-colors">
          <div className="meta-label mb-2 text-success">Attendance</div>
          <div className="font-serif text-[32px] text-ink leading-none"><AnimatedCounter value={recordData.attendance_pct || 0} suffix="%" /></div>
        </div>
        <div className="stagger-item editorial-card p-5 border-t-2 border-t-ai hover:bg-surface/80 transition-colors">
          <div className="meta-label mb-2 text-ai">Study Hrs</div>
          <div className="font-serif text-[32px] text-ink leading-none"><AnimatedCounter value={recordData.study_hours || 0} suffix="h" /></div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[1.5fr_1fr] gap-6">
        <div className="stagger-item editorial-card p-8 border-l-[4px] border-l-ai relative overflow-hidden" style={{ background: 'linear-gradient(135deg, var(--color-surface) 0%, rgba(160, 112, 232, 0.06) 100%)' }}>
          <div className="flex justify-between items-start mb-6">
            <div className="meta-label text-ai flex items-center gap-2"><BrainCircuit className="w-4 h-4" /> Latest Neural Inference</div>
            <span className="font-mono text-[10px] text-ink-3 flex items-center gap-1"><Clock className="w-3 h-3" /> Live Data</span>
          </div>
          
          <div className="mb-6 flex items-end justify-between">
            <div>
              <div className="font-serif text-[56px] leading-none text-ink mb-2">Grade {aiData.predicted_grade}</div>
              <p className="font-sans text-[14px] text-ink-2 max-w-[280px]">AI prediction based on your recent inputs and historical data trends.</p>
            </div>
            <RiskBadge risk={aiData.risk_level} />
          </div>

          <div className="pt-6 border-t border-ai/10">
            <div className="flex justify-between font-mono text-[11px] mb-2"><span className="text-ink-2">Prediction Confidence</span><span className="text-ai">{aiData.confidence_score}%</span></div>
            <div className="w-full bg-ai/10 rounded-full h-1.5 overflow-hidden">
              <div className="h-full bg-ai transition-all duration-1000" style={{ width: `${aiData.confidence_score}%` }}></div>
            </div>
          </div>
          
          <Link to="/s/predictions" className="mt-8 inline-flex items-center gap-2 font-sans text-[13px] font-semibold text-ai hover:text-ink transition-colors">
            View deep XAI analysis <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="stagger-item editorial-card p-6 flex flex-col">
          <div className="meta-label mb-6 border-b border-rule pb-3">AI Suggested Focus</div>
          
          <ul className="space-y-4 flex-1">
            {tasks.map((task) => (
              <li key={task.id} className="flex gap-3 items-start group cursor-pointer" onClick={() => toggleTask(task.id)}>
                <button className={`mt-0.5 shrink-0 w-4 h-4 rounded-[3px] border flex items-center justify-center transition-colors ${task.done ? 'bg-success-pale border-success/40 text-success' : 'border-rule hover:border-ink-3'}`}>
                  {task.done && <CheckCircle2 className="w-3 h-3" />}
                </button>
                <span className={`font-sans text-[13px] transition-all ${task.done ? 'line-through text-ink-3' : 'text-ink group-hover:text-ai'}`}>{task.text}</span>
              </li>
            ))}
          </ul>
          
          <Link to="/s/study-plan" className="mt-6 pt-4 border-t border-rule inline-flex items-center justify-between font-sans text-[12px] text-ink-3 hover:text-ink transition-colors">
            Open full generated study plan <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      </div>
    </div>
  );
}