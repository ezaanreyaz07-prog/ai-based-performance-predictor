// frontend/src/pages/StudentDetail.jsx
import { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ChevronLeft, BrainCircuit, Activity, CheckCircle2, AlertTriangle } from 'lucide-react';
import gsap from 'gsap';
import { motion } from 'framer-motion';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { AnimatedCounter, AnimatedBar, RiskBadge } from '../components/Animations';
import api from '../utils/api'; // Using secure interceptor

export default function StudentDetail() {
  const { id } = useParams(); // URL ID
  const navigate = useNavigate();
  
  const containerRef = useRef(null);
  const gradeRef = useRef(null);
  const confidenceRef = useRef(null);
  const riskRef = useRef(null);
  const planRef = useRef(null);
  
  const [student, setStudent] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null); 
  
  const [activeTasks, setActiveTasks] = useState([
    { id: 1, text: "Review database schemas to improve IT-1 score.", done: false },
    { id: 2, text: "Attend all upcoming lectures to boost attendance.", done: false }
  ]);

  useEffect(() => {
    const fetchStudentData = async () => {
      setError(null); 
      try {
        const response = await api.get(`/predict/history/${id}`);
        
        if (response.data && response.data.latest_prediction) {
            const history = response.data.history || [];
            const cgpaHistory = history.length > 1
                ? history.map((h, i) => ({ sem: `Run ${i + 1}`, cgpa: h.past_cgpa || 0 }))
                : [
                    { sem: 'Prev Sem', cgpa: response.data.latest_record?.past_cgpa || 0 },
                    { sem: 'Current',  cgpa: response.data.latest_record?.past_cgpa || 0 },
                  ];
            setStudent({
                id: id,
                name: response.data.student_name || 'Student Name',
                dept: 'BCA Semester 5',
                attendance: response.data.latest_record?.attendance_pct || 0,
                risk: response.data.latest_prediction.risk_level,
                grade: response.data.latest_prediction.predicted_grade,
                confidence: response.data.latest_prediction.confidence_score,
                it1: response.data.latest_record?.internal_1 || 0,
                it2: response.data.latest_record?.internal_2 || 0,
                it3: response.data.latest_record?.internal_3 || 0,
                cgpaHistory,
            });
        } else {
            setStudent({
                id: id, name: 'Awaiting Data', dept: 'BCA', attendance: 0, risk: 'LOW', grade: '-', confidence: 0, it1: 0, it2: 0, it3: 0, cgpaHistory: []
            });
        }
      } catch (err) {
        console.error("Error fetching detail:", err);
        if (err.response && err.response.status === 404) {
           setError("Entity Not Found");
        } else {
           setError("Failed to load student data.");
        }
      } finally {
        setIsLoading(false);
      }
    };
    fetchStudentData();
  }, [id]);

  useEffect(() => {
    if (!isLoading && student && student.grade !== '-' && !error) {
      let ctx = gsap.context(() => {
        const tl = gsap.timeline();
        tl.fromTo('.stagger-item', { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, stagger: 0.08, ease: 'power2.out' }, 0)
          .fromTo(gradeRef.current, { scale: 0.5, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.8, ease: "elastic.out(1, 0.5)" }, 0)
          .fromTo(confidenceRef.current, { width: "0%" }, { width: `${student.confidence}%`, duration: 0.8, ease: "power3.out" }, 0.4)
          .fromTo(riskRef.current, { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1, duration: 0.4 }, 0.8)
          .to(riskRef.current, { scale: 1.05, duration: 0.15, yoyo: true, repeat: 1 }, 1.0)
          .fromTo(planRef.current?.children || [], { x: 20, opacity: 0 }, { x: 0, opacity: 1, duration: 0.4, stagger: 0.1, ease: "power2.out" }, 1.2);
      }, containerRef);
      return () => ctx.revert();
    }
  }, [isLoading, student, error]);

  // THE FIX IS HERE
  const runPredictionSequence = () => {
    navigate(`/teacher-dashboard/enter-marks/${id}`);
  };

  const toggleTask = (taskId) => setActiveTasks(tasks => tasks.map(t => t.id === taskId ? { ...t, done: !t.done } : t));
  
  if (isLoading) return <div className="p-20 text-center font-mono text-ai animate-pulse">Establishing secure connection to Database...</div>;
  
  if (error || !student) {
    return (
        <div className="min-h-screen bg-bg p-8 max-w-[800px] mx-auto animate-fade-in">
            <button 
                onClick={() => navigate('/teacher-dashboard/students')}
                className="flex items-center gap-2 text-ink-3 hover:text-ink font-sans text-[13px] transition-colors mb-8 cursor-pointer"
            >
                <ChevronLeft className="w-4 h-4" /> Return to Directory
            </button>
            <div className="editorial-card p-12 text-center border border-accent/20 bg-accent-pale/10">
                <AlertTriangle className="w-12 h-12 text-accent mx-auto mb-4 opacity-80" />
                <h1 className="font-serif text-[28px] text-ink mb-2">Record Missing</h1>
                <p className="font-sans text-[14px] text-ink-2 mb-6">
                    {error === "Entity Not Found" 
                        ? `The entity ID "${id}" could not be located in the database.` 
                        : "There was a system error retrieving this record."}
                </p>
                <button 
                    onClick={() => navigate('/teacher-dashboard/students')}
                    className="px-6 py-2.5 bg-ink text-bg font-sans text-[13px] font-semibold rounded-[4px] hover:bg-ink-2 transition-colors cursor-pointer"
                >
                    View Active Directory
                </button>
            </div>
        </div>
    );
  }

  const isDanger = student.attendance < 75;

  return (
    <div className="p-10 max-w-[1200px] mx-auto" ref={containerRef}>
      
      <div className="mb-8 stagger-item">
        <Link to="/teacher-dashboard/students" className="flex items-center gap-1 text-[13px] text-ink-3 hover:text-ink transition-colors mb-4 w-fit font-sans">
          <ChevronLeft className="w-4 h-4" /> Back to Directory
        </Link>
        <div className="flex justify-between items-end border-b border-rule pb-6">
          <div>
            <div className="flex items-center gap-3 mb-2"><h1 className="font-serif text-[42px] leading-none text-ink">{student.name}</h1>{student.grade !== '-' && <RiskBadge risk={student.risk} />}</div>
            <div className="flex gap-4 font-mono text-[12px] text-ink-2"><span>ID: {student.id}</span><span>•</span><span>{student.dept}</span></div>
          </div>
          
          <motion.button 
            whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} 
            onClick={runPredictionSequence} 
            className="h-[44px] px-6 bg-accent text-white font-sans text-[13px] font-semibold rounded-[6px] flex items-center gap-2 hover:opacity-90 transition-opacity cursor-pointer shadow-lg"
          >
            <BrainCircuit className="w-4 h-4" /> Input New Marks & Predict
          </motion.button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.8fr_1fr] gap-8">
        <div className="flex flex-col gap-8">
          <div className="grid grid-cols-2 gap-6 stagger-item">
            <div className={`editorial-card p-6 border-l-[3px] ${isDanger ? 'border-l-warn' : 'border-l-success'}`}>
              <div className={`meta-label mb-4 ${isDanger ? 'text-warn' : 'text-success'}`}>Attendance Telemetry</div>
              <div className="flex items-center gap-6">
                <div className={`relative w-[80px] h-[80px] flex items-center justify-center rounded-full border-4 ${isDanger ? 'border-warn/20' : 'border-success/20'}`}>
                   <svg className="absolute inset-0 w-full h-full -rotate-90"><circle cx="40" cy="40" r="36" fill="transparent" stroke={isDanger ? "var(--color-warn)" : "var(--color-success)"} strokeWidth="4" strokeDasharray="226" strokeDashoffset={226 - (226 * student.attendance) / 100} className="transition-all duration-1000 ease-out" /></svg>
                   <span className="font-serif text-[24px] leading-none"><AnimatedCounter value={student.attendance} />%</span>
                </div>
                <div className="font-sans text-[13px] text-ink-2 max-w-[140px]">{isDanger ? 'Critical. Below 75% threshold.' : 'Healthy. Above 75% threshold.'}</div>
              </div>
            </div>

            <div className="editorial-card p-6">
              <div className="meta-label mb-4">Internal Assessments</div>
              <div className="space-y-4">
                <div><div className="flex justify-between font-mono text-[11px] mb-1.5"><span className="text-ink-2">IT-1</span><span className="text-ink">{student.it1}/30</span></div><AnimatedBar value={(student.it1/30)*100} height={4} /></div>
                <div><div className="flex justify-between font-mono text-[11px] mb-1.5"><span className="text-ink-2">IT-2</span><span className="text-ink">{student.it2}/30</span></div><AnimatedBar value={(student.it2/30)*100} height={4} /></div>
                <div><div className="flex justify-between font-mono text-[11px] mb-1.5"><span className="text-ink-2">IT-3</span><span className="text-ink">{student.it3}/30</span></div><AnimatedBar value={(student.it3/30)*100} height={4} /></div>
              </div>
            </div>
          </div>

          <div className="editorial-card p-6 stagger-item">
            <div className="meta-label mb-6 border-b border-rule pb-3">CGPA Trajectory</div>
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={student.cgpaHistory}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-rule)" vertical={false} />
                  <XAxis dataKey="sem" stroke="var(--color-ink-3)" fontSize={11} fontFamily="var(--font-mono)" tickLine={false} axisLine={false} dy={10} />
                  <YAxis domain={[0, 10]} stroke="var(--color-ink-3)" fontSize={11} fontFamily="var(--font-mono)" tickLine={false} axisLine={false} dx={-10} />
                  <Tooltip contentStyle={{ backgroundColor: 'var(--color-surface)', border: '0.5px solid var(--color-rule)', borderRadius: '6px', fontFamily: 'var(--font-mono)', fontSize: '11px' }} />
                  <Line type="monotone" dataKey="cgpa" stroke="var(--color-ink)" strokeWidth={2} dot={{ fill: 'var(--color-bg)', stroke: 'var(--color-ink)', strokeWidth: 2, r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-6 stagger-item">
          <div className="editorial-card p-6 border-l-[4px] border-l-ai relative overflow-hidden" style={{ background: 'linear-gradient(135deg, var(--color-surface) 0%, rgba(160, 112, 232, 0.05) 100%)' }}>
            {student.grade === '-' && (
              <div className="absolute inset-0 flex items-center justify-center bg-surface/80 backdrop-blur-sm z-10">
                <p className="font-mono text-[11px] text-ink-3 text-center px-4">Awaiting Model Inference.<br/>Input marks to generate.</p>
              </div>
            )}
            
            <div className="meta-label text-ai mb-4 flex items-center gap-2"><BrainCircuit className="w-3.5 h-3.5" /> AI PREDICTION</div>
            
            <div className="flex justify-between items-start mb-6">
              <div ref={gradeRef} className="opacity-0"><div className="font-serif text-[56px] leading-none text-ink">Grade {student.grade}</div></div>
              <div ref={riskRef} className="opacity-0"><RiskBadge risk={student.risk} /></div>
            </div>

            <div className="mb-6">
              <div className="flex justify-between font-mono text-[11px] mb-2"><span className="text-ink-2">Model Confidence</span><span className="text-ai">{student.confidence}%</span></div>
              <div className="w-full bg-ai/10 rounded-full h-1.5 overflow-hidden"><div ref={confidenceRef} className="h-full bg-ai" data-width={`${student.confidence}%`}></div></div>
            </div>
          </div>

          <div className="editorial-card p-6 flex-1">
            <div className="meta-label mb-4 border-b border-rule pb-3">Recommended Intervention</div>
            {student.grade === '-' ? (
              <div className="font-mono text-[11px] text-ink-3 opacity-50">Requires prediction generation...</div>
            ) : (
              <ul ref={planRef} className="space-y-3">
                {activeTasks.map((task) => (
                  <li key={task.id} className="flex gap-3 items-start group cursor-pointer" onClick={() => toggleTask(task.id)}>
                    <button className={`mt-0.5 shrink-0 w-4 h-4 rounded-[3px] border flex items-center justify-center transition-colors ${task.done ? 'bg-success-pale border-success text-success' : 'border-rule hover:border-ink-3'}`}>
                      {task.done && <CheckCircle2 className="w-3 h-3" />}
                    </button>
                    <span className={`font-sans text-[13px] transition-all ${task.done ? 'line-through text-ink-3' : 'text-ink'}`}>{task.text}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}