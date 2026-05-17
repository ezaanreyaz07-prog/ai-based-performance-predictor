// frontend/src/pages/student/SStudyPlan.jsx
import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { BrainCircuit, CheckCircle2, Circle, Clock, Target, Loader2 } from 'lucide-react';
import gsap from 'gsap';
import api from '../../utils/api'; // <--- CRITICAL: Using secure interceptor

export default function SStudyPlan() {
  const containerRef = useRef(null);
  const [plan, setPlan] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  // --- FETCH VECTOR DB STUDY PLAN ---
  useEffect(() => {
    const fetchStudyPlan = async () => {
      try {
        const savedUserStr = localStorage.getItem('user');
        if (!savedUserStr) return;
        
        const user = JSON.parse(savedUserStr);
        const identifier = user.enrollment_no || user.id || user.email;
        
        if (identifier) {
          // CRITICAL FIX: Changed from axios.get(...)
          const response = await api.get(`/study-plan/generate/${identifier}`);
          
          // --- CRITICAL FIX: Parse plan safely based on HTML reference docs ---
          const rawPlan = response.data.study_plan;
          const parsedPlan = typeof rawPlan === 'string' ? JSON.parse(rawPlan) : rawPlan;
          
          // Ensure it's an array before setting
          if (Array.isArray(parsedPlan)) {
              setPlan(parsedPlan);
          } else {
              // Fallback if the AI returned a weird format
              setPlan([]);
              setError("The AI generated an invalid study plan format.");
          }
        }
      } catch (err) {
        console.error("Failed to fetch study plan:", err);
        setError("Could not generate study plan based on your current data.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchStudyPlan();
  }, []);

  // Calculate global progress safely
  const totalTasks = plan.reduce((acc, day) => acc + (day.tasks ? day.tasks.length : 0), 0);
  const completedTasks = plan.reduce((acc, day) => acc + (day.tasks ? day.tasks.filter(t => t.done).length : 0), 0);
  const progressPercent = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

  // GSAP Initial Reveal (Runs only after loading is complete)
  useEffect(() => {
    if (!isLoading && plan.length > 0) {
      let ctx = gsap.context(() => {
        gsap.from('.stagger-item', { y: 20, opacity: 0, duration: 0.6, stagger: 0.1, ease: 'power2.out' });
      }, containerRef);
      return () => ctx.revert();
    }
  }, [isLoading, plan.length]);

  const toggleTask = (dayId, taskId) => {
    setPlan(currentPlan => 
      currentPlan.map(day => {
        if (day.id === dayId) {
          return {
            ...day,
            tasks: day.tasks.map(task => 
              task.id === taskId ? { ...task, done: !task.done } : task
            )
          };
        }
        return day;
      })
    );
  };

  return (
    <div className="p-10 max-w-[900px] mx-auto animate-fade-in" ref={containerRef}>
      
      {/* Header */}
      <div className="stagger-item flex justify-between items-end mb-8 border-b border-rule pb-6">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h1 className="font-serif text-[36px] text-ink">Adaptive Study Plan</h1>
            <span className="font-mono text-[10px] px-2 py-1 bg-ai-pale text-ai border border-ai/20 rounded-[3px]">VECTOR RAG ENGINE</span>
          </div>
          <p className="font-sans text-[15px] text-ink-2">Micro-tasks engineered from your weakest subject vectors.</p>
        </div>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 text-ai">
          <Loader2 className="w-10 h-10 animate-spin mb-4" />
          <p className="font-mono text-[12px] uppercase tracking-widest text-ink-3">Retrieving Vector Embeddings...</p>
        </div>
      ) : error || plan.length === 0 ? (
        <div className="p-6 bg-warn-pale border border-warn/20 rounded-[4px] text-warn text-[14px]">
          {error || "No study plan available. Please ensure you have a recent prediction."}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-10">
          
          {/* Main Task List */}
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
                    {day.tasks && day.tasks.map((task, tIndex) => (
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

          {/* Sidebar Sticky Tracker */}
          <div className="relative">
            <div className="stagger-item sticky top-[100px] flex flex-col gap-6">
              
              {/* Progress Card */}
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
                    transition={{ duration: 0.8, ease: "easeOut" }}
                  />
                </div>

                <p className="font-sans text-[13px] text-ink-2 leading-relaxed pb-4 border-b border-rule">
                  You are exactly on track to hit your predicted grade. Maintain this pace for the next 3 days.
                </p>

                <button 
                  onClick={() => window.location.reload()}
                  className="w-full mt-4 flex items-center justify-between font-sans text-[12px] text-ink-3 hover:text-ai transition-colors group cursor-pointer"
                >
                  Regenerate Schedule <BrainCircuit className="w-3 h-3 group-hover:animate-pulse" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}