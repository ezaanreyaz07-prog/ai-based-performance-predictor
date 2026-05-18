// frontend/src/pages/student/SStudyPlan.jsx
import { useState, useEffect, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  BrainCircuit, CheckCircle2, Circle, Clock, Target, Loader2,
  RefreshCw, Download, TrendingUp, TrendingDown, AlertTriangle,
} from 'lucide-react';
import gsap from 'gsap';
import api from '../../utils/api';

const RISK_COLORS = {
  HIGH: 'text-accent bg-accent-pale border-accent/20',
  MEDIUM: 'text-info bg-info-pale border-info/20',
  LOW: 'text-success bg-success/10 border-success/20',
};

const PLAN_CACHE_TTL = 30 * 60 * 1000; // 30 minutes
const planCacheKey  = (id) => `studyPlan_${id}`;
const planCacheTsKey = (id) => `studyPlan_ts_${id}`;

export default function SStudyPlan() {
  const containerRef = useRef(null);
  const [plan, setPlan] = useState([]);
  const [perfSummary, setPerfSummary] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [error, setError] = useState('');
  const identifierRef = useRef('');

  const fetchPlan = useCallback(async (showRegenSpinner = false) => {
    if (showRegenSpinner) setIsRegenerating(true);
    else setIsLoading(true);
    setError('');
    try {
      const savedUserStr = localStorage.getItem('user');
      if (!savedUserStr) return;
      const user = JSON.parse(savedUserStr);
      const identifier = user.enrollment_no || user.id || user.email;
      identifierRef.current = identifier;

      if (identifier) {
        // Serve from sessionStorage cache on initial load (not on manual regenerate)
        if (!showRegenSpinner) {
          const cached  = sessionStorage.getItem(planCacheKey(identifier));
          const cachedTs = sessionStorage.getItem(planCacheTsKey(identifier));
          if (cached && cachedTs && (Date.now() - parseInt(cachedTs)) < PLAN_CACHE_TTL) {
            const { plan: cachedPlan, perfSummary: cachedSummary } = JSON.parse(cached);
            setPlan(cachedPlan);
            if (cachedSummary) setPerfSummary(cachedSummary);
            setIsLoading(false);
            return;
          }
        }

        const response = await api.get(`/study-plan/generate/${identifier}`);
        const { performance_summary, study_plan } = response.data;
        const parsed = typeof study_plan === 'string' ? JSON.parse(study_plan) : study_plan;
        if (Array.isArray(parsed)) {
          setPlan(parsed);
          // Cache for 30 minutes so SSchedule can also reuse it without a second Groq call
          sessionStorage.setItem(planCacheKey(identifier),   JSON.stringify({ plan: parsed, perfSummary: performance_summary }));
          sessionStorage.setItem(planCacheTsKey(identifier), Date.now().toString());
        } else {
          setPlan([]);
          setError('Invalid study plan format received.');
        }
        if (performance_summary) {
          setPerfSummary(performance_summary);
        }
      }
    } catch (err) {
      console.error('Failed to fetch study plan:', err);
      setError('Could not generate study plan based on your current data.');
    } finally {
      setIsLoading(false);
      setIsRegenerating(false);
    }
  }, []);

  useEffect(() => { fetchPlan(); }, [fetchPlan]);

  const totalTasks = plan.reduce((acc, day) => acc + (day.tasks?.length || 0), 0);
  const completedTasks = plan.reduce((acc, day) => acc + (day.tasks?.filter(t => t.done).length || 0), 0);
  const progressPercent = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

  useEffect(() => {
    if (!isLoading && plan.length > 0) {
      let ctx = gsap.context(() => {
        gsap.from('.stagger-item', { y: 20, opacity: 0, duration: 0.6, stagger: 0.1, ease: 'power2.out' });
      }, containerRef);
      return () => ctx.revert();
    }
  }, [isLoading, plan.length]);

  const toggleTask = (dayId, taskId) => {
    setPlan(cur => cur.map(day =>
      day.id === dayId
        ? { ...day, tasks: day.tasks.map(t => t.id === taskId ? { ...t, done: !t.done } : t) }
        : day
    ));
  };

  const handlePrint = () => window.print();

  const TrendIcon = perfSummary?.trend === 'increasing' ? TrendingUp :
    perfSummary?.trend === 'decreasing' ? TrendingDown : TrendingUp;
  const trendColor = perfSummary?.trend === 'decreasing' ? 'text-accent' : 'text-success';

  return (
    <div className="p-10 max-w-[1000px] mx-auto animate-fade-in" ref={containerRef}>

      {/* Header */}
      <div className="stagger-item flex justify-between items-end mb-8 border-b border-rule pb-6">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h1 className="font-serif text-[36px] text-ink">Adaptive Study Plan</h1>
            <span className="font-mono text-[10px] px-2 py-1 bg-ai-pale text-ai border border-ai/20 rounded-[3px]">VECTOR RAG ENGINE</span>
          </div>
          <p className="font-sans text-[15px] text-ink-2">Micro-tasks engineered from your weakest subject vectors.</p>
        </div>
        <button
          onClick={handlePrint}
          className="h-[38px] px-4 border border-rule font-sans text-[12px] text-ink-2 rounded-[6px] flex items-center gap-2 hover:border-ink hover:text-ink transition-colors cursor-pointer print:hidden"
        >
          <Download className="w-3.5 h-3.5" /> Export PDF
        </button>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 text-ai">
          <Loader2 className="w-10 h-10 animate-spin mb-4" />
          <p className="font-mono text-[12px] uppercase tracking-widest text-ink-3">Retrieving Vector Embeddings...</p>
        </div>
      ) : error || plan.length === 0 ? (
        <div className="p-6 bg-warn-pale border border-warn/20 rounded-[4px] text-warn text-[14px]">
          {error || 'No study plan available. Please ensure you have a recent prediction.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-10">

          {/* Task List */}
          <div className="flex flex-col gap-8">
            {plan.map((day, index) => (
              <div key={day.id || index} className="stagger-item editorial-card p-0 overflow-hidden bg-surface">
                <div className="p-5 border-b border-rule bg-surface/50 flex justify-between items-center">
                  <div>
                    <h2 className="font-serif text-[20px] text-ink">{day.day}</h2>
                    <p className="font-sans text-[13px] text-ai font-medium">Focus: {day.focus}</p>
                  </div>
                </div>
                <div className="p-5">
                  <ul className="space-y-3">
                    {day.tasks?.map((task, tIndex) => (
                      <motion.li
                        key={task.id || tIndex}
                        layout
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="flex gap-4 items-start group cursor-pointer p-2 -mx-2 rounded-[6px] hover:bg-rule/5 transition-colors"
                        onClick={() => toggleTask(day.id, task.id)}
                      >
                        <button className={`mt-0.5 shrink-0 transition-colors ${task.done ? 'text-success' : 'text-ink-3 group-hover:text-ink'}`}>
                          {task.done ? <CheckCircle2 className="w-5 h-5" /> : <Circle className="w-5 h-5" />}
                        </button>
                        <div className="flex-1">
                          <span className={`font-sans text-[14px] transition-all block mb-1 ${task.done ? 'line-through text-ink-3' : 'text-ink'}`}>
                            {task.title}
                          </span>
                          <span className="font-mono text-[11px] text-ink-3 flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {task.time || '45m'}
                          </span>
                        </div>
                      </motion.li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>

          {/* Sidebar */}
          <div className="relative">
            <div className="stagger-item sticky top-[100px] flex flex-col gap-6">

              {/* Performance Summary */}
              {perfSummary && (
                <div className="editorial-card p-6 bg-surface border-t-[4px] border-t-ink">
                  <div className="meta-label mb-4 flex items-center gap-2">
                    <AlertTriangle className="w-3.5 h-3.5" /> Your Performance
                  </div>

                  {/* Risk badge */}
                  <div className="flex items-center justify-between mb-4">
                    <span className="font-sans text-[12px] text-ink-2">Risk Level</span>
                    <span className={`font-mono text-[10px] px-2 py-0.5 rounded-[3px] border ${RISK_COLORS[perfSummary.risk_level] || RISK_COLORS.LOW}`}>
                      {perfSummary.risk_level}
                    </span>
                  </div>

                  {/* Attendance */}
                  <div className="mb-4">
                    <div className="flex justify-between mb-1">
                      <span className="font-sans text-[12px] text-ink-2">Attendance</span>
                      <span className={`font-mono text-[12px] ${perfSummary.attendance < 75 ? 'text-accent' : 'text-success'}`}>
                        {perfSummary.attendance}%
                      </span>
                    </div>
                    <div className="w-full bg-rule rounded-full h-1 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${perfSummary.attendance < 75 ? 'bg-accent' : 'bg-success'}`}
                        style={{ width: `${perfSummary.attendance}%` }}
                      />
                    </div>
                  </div>

                  {/* IA Marks */}
                  {['internal_1', 'internal_2', 'internal_3'].map((key, i) => (
                    <div key={key} className="mb-3">
                      <div className="flex justify-between mb-1">
                        <span className="font-sans text-[12px] text-ink-2">IA {i + 1}</span>
                        <span className="font-mono text-[12px] text-ink">{perfSummary[key]}/30</span>
                      </div>
                      <div className="w-full bg-rule rounded-full h-1 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${perfSummary[key] < 15 ? 'bg-accent' : perfSummary[key] < 22 ? 'bg-info' : 'bg-success'}`}
                          style={{ width: `${(perfSummary[key] / 30) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}

                  {/* CGPA + Trend */}
                  <div className="flex items-center justify-between pt-3 border-t border-rule mt-2">
                    <span className="font-sans text-[12px] text-ink-2">CGPA</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[13px] text-ink font-semibold">{perfSummary.cgpa}</span>
                      <TrendIcon className={`w-3.5 h-3.5 ${trendColor}`} />
                    </div>
                  </div>
                </div>
              )}

              {/* Progress + Regenerate */}
              <div className="editorial-card p-6 border-t-[4px] border-t-ai bg-surface">
                <div className="meta-label mb-6 flex items-center gap-2 text-ai">
                  <Target className="w-4 h-4" /> Weekly Velocity
                </div>
                <div className="flex items-end justify-between mb-2">
                  <div className="font-serif text-[48px] leading-none text-ink">{progressPercent}%</div>
                  <div className="font-mono text-[11px] text-ink-3 mb-2">{completedTasks} of {totalTasks} tasks</div>
                </div>
                <div className="w-full bg-rule rounded-full h-1.5 overflow-hidden mb-6">
                  <motion.div
                    className="h-full bg-ai rounded-full"
                    initial={{ width: 0 }}
                    animate={{ width: `${progressPercent}%` }}
                    transition={{ duration: 0.8, ease: 'easeOut' }}
                  />
                </div>
                <p className="font-sans text-[13px] text-ink-2 leading-relaxed pb-4 border-b border-rule">
                  Focus on your weakest areas to improve your predicted grade.
                </p>
                <button
                  onClick={() => fetchPlan(true)}
                  disabled={isRegenerating}
                  className="w-full mt-4 flex items-center justify-between font-sans text-[12px] text-ink-3 hover:text-ai transition-colors group cursor-pointer disabled:opacity-50"
                >
                  {isRegenerating ? (
                    <><Loader2 className="w-3 h-3 animate-spin mr-1" /> Regenerating...</>
                  ) : (
                    <>Regenerate Schedule <RefreshCw className="w-3 h-3 group-hover:animate-spin" /></>
                  )}
                </button>
              </div>

            </div>
          </div>
        </div>
      )}
    </div>
  );
}
