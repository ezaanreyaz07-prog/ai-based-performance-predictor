// frontend/src/pages/student/SSchedule.jsx
import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Calendar as CalendarIcon, Clock, MapPin, BrainCircuit, BookOpen, Loader2 } from 'lucide-react';
import gsap from 'gsap';
import api from '../../utils/api'; // Using secure interceptor

const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

// Static Schedule (Classes)
const BASE_SCHEDULE = {
  'Mon': [
    { id: 'c1', time: '09:00 AM', title: 'Data Structures', type: 'lecture', location: 'Room 101', duration: '1.5h' },
    { id: 'c2', time: '11:00 AM', title: 'Mathematics', type: 'lecture', location: 'Room 205', duration: '1h' },
  ],
  'Tue': [
    { id: 'c3', time: '10:00 AM', title: 'Java / OOP Lab', type: 'lab', location: 'Computer Center 1', duration: '2h' },
    { id: 'c4', time: '02:00 PM', title: 'Software Engineering', type: 'lecture', location: 'Room 101', duration: '1.5h' },
  ],
  'Wed': [
    { id: 'c5', time: '09:00 AM', title: 'Database Management Systems', type: 'lecture', location: 'Room 302', duration: '1.5h' },
    { id: 'c6', time: '12:30 PM', title: 'Operating Systems Lab', type: 'lab', location: 'Computer Center 2', duration: '2h' },
  ],
  'Thu': [
    { id: 'c7', time: '11:00 AM', title: 'Web Development', type: 'lecture', location: 'Room 105', duration: '1.5h' },
  ],
  'Fri': [
    { id: 'c8', time: '09:00 AM', title: 'Data Structures Lab', type: 'lab', location: 'Computer Center 1', duration: '2h' },
  ]
};

const PLAN_CACHE_TTL = 30 * 60 * 1000; // 30 minutes

export default function SSchedule() {
  const containerRef = useRef(null);
  const [activeDay, setActiveDay] = useState('Wed');

  const [mergedSchedule, setMergedSchedule] = useState(BASE_SCHEDULE);
  const [aiTasksLoading, setAiTasksLoading] = useState(true);

  useEffect(() => {
    const fetchAndMergeStudyPlan = async () => {
      try {
        const savedUserStr = localStorage.getItem('user');
        if (!savedUserStr) return;
        const user = JSON.parse(savedUserStr);
        const identifier = user.enrollment_no || user.id || user.email;

        if (identifier) {
          let parsedPlan;

          // Use sessionStorage cache to avoid re-hitting the slow Groq endpoint
          const cacheKey = `studyPlan_${identifier}`;
          const cacheTsKey = `studyPlan_ts_${identifier}`;
          const cached = sessionStorage.getItem(cacheKey);
          const cachedTs = sessionStorage.getItem(cacheTsKey);

          if (cached && cachedTs && (Date.now() - parseInt(cachedTs)) < PLAN_CACHE_TTL) {
            parsedPlan = JSON.parse(cached).plan;
          } else {
            const response = await api.get(`/study-plan/generate/${identifier}`);
            parsedPlan = response.data.study_plan;
            if (typeof parsedPlan === 'string') {
              try { parsedPlan = JSON.parse(parsedPlan); } catch (e) { parsedPlan = []; }
            }
          }

          if (Array.isArray(parsedPlan) && parsedPlan.length > 0) {
            const newSchedule = { ...BASE_SCHEDULE };

            parsedPlan.forEach((aiDay, dayIndex) => {
               const dayKey = WEEK_DAYS[dayIndex % 5];

               if (aiDay.tasks && Array.isArray(aiDay.tasks)) {
                   const aiTasks = aiDay.tasks.map((task, i) => ({
                       id: `ai_${dayKey}_${i}`,
                       time: task.time || '04:00 PM',
                       title: `AI Suggested: ${task.title}`,
                       type: 'ai-focus',
                       location: 'Library / Remote',
                       duration: '45m'
                   }));

                   newSchedule[dayKey] = [...newSchedule[dayKey], ...aiTasks].sort((a, b) => {
                       const aHour = parseInt(a.time.split(':')[0]) + (a.time.includes('PM') && !a.time.startsWith('12') ? 12 : 0);
                       const bHour = parseInt(b.time.split(':')[0]) + (b.time.includes('PM') && !b.time.startsWith('12') ? 12 : 0);
                       return aHour - bHour;
                   });
               }
            });
            setMergedSchedule(newSchedule);
          }
        }
      } catch (error) {
        console.error("Could not fetch study plan to merge:", error);
      } finally {
        setAiTasksLoading(false);
      }
    };

    fetchAndMergeStudyPlan();
  }, []);

  useEffect(() => {
    let ctx = gsap.context(() => {
      gsap.from('.stagger-item', { y: 20, opacity: 0, duration: 0.6, stagger: 0.1, ease: 'power2.out' });
    }, containerRef);
    return () => ctx.revert();
  }, [activeDay]);

  const todaySchedule = mergedSchedule[activeDay] || [];

  return (
    <div className="p-10 max-w-[900px] mx-auto animate-fade-in" ref={containerRef}>
      
      {/* Header */}
      <div className="stagger-item flex justify-between items-end mb-8 border-b border-rule pb-6">
        <div>
          <h1 className="font-serif text-[36px] text-ink mb-2">Academic Timetable</h1>
          <p className="font-sans text-[15px] text-ink-2">Lectures, labs, and AI-optimized study blocks.</p>
        </div>
        <div className="flex items-center gap-3">
          {aiTasksLoading && (
            <div className="flex items-center gap-1.5 font-mono text-[11px] text-ink-3">
              <Loader2 className="w-3 h-3 animate-spin" /> Loading AI tasks...
            </div>
          )}
          <div className="font-mono text-[12px] px-3 py-1.5 border border-rule rounded-[4px] bg-surface flex items-center gap-2">
            <CalendarIcon className="w-4 h-4 text-ink-3" /> Week 11, Semester 5
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[250px_1fr] gap-10">
        
        {/* Sidebar: Day Selector */}
        <div className="stagger-item flex flex-col gap-2">
          <div className="meta-label mb-2">Select Day</div>
          {WEEK_DAYS.map((day) => (
            <button
              key={day}
              onClick={() => setActiveDay(day)}
              className={`text-left px-4 py-3 rounded-[6px] font-sans text-[14px] transition-colors cursor-pointer ${
                activeDay === day 
                ? 'bg-ink text-bg font-medium' 
                : 'text-ink-3 hover:text-ink hover:bg-surface/50 border border-transparent'
              }`}
            >
              {day}
              {day === 'Wed' && <span className="float-right w-1.5 h-1.5 rounded-full bg-accent mt-1.5"></span>}
            </button>
          ))}
        </div>

        {/* Main Content: Timeline */}
        <div className="stagger-item">
          <div className="editorial-card p-8 min-h-[500px]">
            <div className="meta-label mb-8 border-b border-rule pb-3">Agenda for {activeDay}</div>
            
            <AnimatePresence mode="wait">
              {todaySchedule.length > 0 ? (
                <motion.div 
                  key={activeDay}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.3 }}
                  className="relative before:absolute before:inset-0 before:ml-4 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-rule before:to-transparent"
                >
                  {todaySchedule.map((item, index) => {
                    const isAI = item.type === 'ai-focus';
                    return (
                      <div key={item.id} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active mb-8">
                        
                        <div className={`flex items-center justify-center w-8 h-8 rounded-full border-4 border-surface shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 shadow absolute left-0 md:left-1/2 -translate-x-1/2 ${isAI ? 'bg-ai' : 'bg-ink-2'}`}>
                           {isAI ? <BrainCircuit className="w-3 h-3 text-bg" /> : <BookOpen className="w-3 h-3 text-bg" />}
                        </div>
                        
                        <div className={`w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] p-4 rounded-[6px] border transition-colors ${isAI ? 'bg-ai-pale/50 border-ai/20 hover:border-ai/40' : 'bg-bg border-rule hover:border-ink-3'}`}>
                          <div className="flex items-center justify-between mb-1">
                            <span className={`font-mono text-[10px] uppercase tracking-widest ${isAI ? 'text-ai' : 'text-ink-3'}`}>{item.type}</span>
                            <span className="font-mono text-[11px] text-ink-2 flex items-center gap-1"><Clock className="w-3 h-3"/> {item.time} ({item.duration})</span>
                          </div>
                          <h3 className="font-sans text-[14px] font-semibold text-ink mb-2">{item.title}</h3>
                          <div className="font-sans text-[12px] text-ink-3 flex items-center gap-1">
                            <MapPin className="w-3 h-3" /> {item.location}
                          </div>
                        </div>
                        
                      </div>
                    );
                  })}
                </motion.div>
              ) : (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center justify-center h-40 text-center">
                  <p className="font-sans text-[14px] text-ink-3">No scheduled events for this day.</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}