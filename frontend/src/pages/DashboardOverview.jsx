// frontend/src/pages/DashboardOverview.jsx
import { useState, useEffect, useRef } from 'react';
import { Search, ChevronDown, FilterX, Loader2 } from 'lucide-react';
import gsap from 'gsap';
import { motion } from 'framer-motion';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { AnimatedCounter, RiskBadge } from '../components/Animations';
import api from '../utils/api'; // Using the secure interceptor

const CHART_DATA = [
  { name: 'Week 1', avgScore: 65, attendance: 85 },
  { name: 'Week 2', avgScore: 68, attendance: 82 },
  { name: 'Week 3', avgScore: 72, attendance: 84 },
  { name: 'Week 4', avgScore: 71, attendance: 79 },
  { name: 'Week 5', avgScore: 76, attendance: 77 },
  { name: 'Week 6', avgScore: 82, attendance: 79 },
];

export default function DashboardOverview() {
  const containerRef = useRef(null);
  const [searchTerm, setSearchTerm] = useState('');

  // --- LIVE DATA STATES ---
  const [stats, setStats] = useState(null);
  const [students, setStudents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // FETCH LIVE DATA
  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        // Fetch the aggregated KPIs we built in the backend
        const statsResponse = await api.get('/users/stats');
        setStats(statsResponse.data);

        // Fetch the live list of students for the table
        const studentsResponse = await api.get('/users/students');
        setStudents(studentsResponse.data);
      } catch (error) {
        console.error("Failed to load dashboard data:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  // ANIMATION LOGIC (Runs only after data is loaded)
  useEffect(() => {
    if (!isLoading && stats) {
      let ctx = gsap.context(() => {
        gsap.from('.stagger-item', { y: 20, opacity: 0, duration: 0.6, stagger: 0.08, ease: 'power2.out' });
        gsap.from('.chart-anim', { opacity: 0, duration: 1, ease: 'power2.out', delay: 0.3 });
      }, containerRef);
      return () => ctx.revert();
    }
  }, [isLoading, stats]);

  const filteredStudents = students.filter(s => 
    s.full_name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    s.enrollment_no.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Loading State
  if (isLoading) {
    return (
      <div className="min-h-screen bg-bg flex flex-col items-center justify-center p-8">
         <Loader2 className="w-8 h-8 text-ai animate-spin mb-4" />
         <p className="font-mono text-[12px] text-ink-3">Aggregating live cohort telemetry...</p>
      </div>
    );
  }

  // Fallback if DB is empty
  const highRiskCount = stats?.risk_distribution?.find(r => r.name === "High Risk")?.value || 0;
  const mediumRiskCount = stats?.risk_distribution?.find(r => r.name === "Medium Risk")?.value || 0;

  return (
    <div className="p-10 max-w-[1200px] mx-auto" ref={containerRef}>
      
      {/* Header */}
      <div className="mb-6 stagger-item border-b border-rule pb-4 flex justify-between items-end">
        <div>
          <h1 className="font-serif text-[32px] text-ink mb-1 font-normal leading-tight">Class Performance & Risk</h1>
          <p className="font-sans text-[15px] text-ink-2">Semester 5 Analytics • Real-time AI Inference</p>
        </div>
        <div className="font-mono text-[11px] text-success flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-success animate-pulse"></span>
            SYS.UPTIME: {stats?.kpis?.system_health || 99.9}%
        </div>
      </div>

      {/* 4-Column Stat Cards (NOW LIVE) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
        <motion.div whileHover={{ scale: 1.02 }} className="stagger-item editorial-card p-4 border-l-[3px] border-l-accent hover:border-rule transition-colors cursor-default">
          <div className="meta-label mb-2">High Risk Students</div>
          <div className="font-serif text-[32px] leading-none mb-1 text-ink"><AnimatedCounter value={highRiskCount} /></div>
          <div className="font-sans text-[12px] text-accent mt-2 font-medium">Requires Intervention</div>
        </motion.div>
        
        <motion.div whileHover={{ scale: 1.02 }} className="stagger-item editorial-card p-4 border-l-[3px] border-l-success hover:border-rule transition-colors cursor-default">
          <div className="meta-label mb-2">Avg Attendance</div>
          <div className="font-serif text-[32px] leading-none mb-1 text-ink"><AnimatedCounter value={stats?.kpis?.average_attendance || 0} isDecimal={true} suffix="%" /></div>
          <div className="font-sans text-[12px] text-success mt-2 font-medium">System Wide Average</div>
        </motion.div>
        
        <motion.div whileHover={{ scale: 1.02 }} className="stagger-item editorial-card p-4 border-l-[3px] border-l-warn hover:border-rule transition-colors cursor-default">
          <div className="meta-label mb-2">Borderline (Med)</div>
          <div className="font-serif text-[32px] leading-none mb-1 text-ink"><AnimatedCounter value={mediumRiskCount} /></div>
          <div className="font-sans text-[12px] text-ink-3 mt-2">Monitor closely</div>
        </motion.div>
        
        <motion.div whileHover={{ scale: 1.02 }} className="stagger-item editorial-card p-4 border-l-[3px] border-l-info bg-info-pale hover:border-rule transition-colors cursor-default">
          <div className="meta-label mb-2 text-info">Total Entities</div>
          <div className="font-serif text-[32px] leading-none mb-1 text-info"><AnimatedCounter value={stats?.kpis?.total_students || 0} /></div>
          <div className="font-sans text-[12px] text-info mt-2">Active Students</div>
        </motion.div>
      </div>

      {/* Structured Chart Area (Currently static, will wire to DB later if needed) */}
      <div className="stagger-item editorial-card p-6 mb-10 chart-anim">
        <div className="meta-label mb-6 border-b border-rule pb-3">Prediction Confidence vs Actual Performance</div>
        <div className="h-[280px] w-full mt-4">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={CHART_DATA}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-rule)" vertical={false} />
              <XAxis dataKey="name" stroke="var(--color-ink-3)" fontSize={11} fontFamily="var(--font-mono)" tickLine={false} axisLine={false} dy={10} />
              <YAxis stroke="var(--color-ink-3)" fontSize={11} fontFamily="var(--font-mono)" tickLine={false} axisLine={false} dx={-10} />
              <Tooltip 
                contentStyle={{ backgroundColor: 'var(--color-surface)', border: '0.5px solid var(--color-rule)', borderRadius: '6px', fontFamily: 'var(--font-mono)', fontSize: '11px' }}
                itemStyle={{ color: 'var(--color-ink)' }}
              />
              <Area type="monotone" dataKey="avgScore" stroke="var(--color-info)" strokeWidth={2} fillOpacity={0.1} fill="var(--color-info)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* High-Density Data Table (NOW LIVE) */}
      <div className="stagger-item editorial-card overflow-hidden">
        <div className="px-4 py-3 border-b border-rule flex justify-between items-center bg-bg">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
            <input type="text" placeholder="Search ID or name..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="input-mock h-[32px] pl-9 pr-4 text-[13px] font-sans w-[280px] bg-surface" />
          </div>
        </div>
        <div className="overflow-x-auto min-h-[300px]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-bg">
                <th className="meta-label p-4 border-b border-rule">Entity ID</th>
                <th className="meta-label p-4 border-b border-rule">Full Name</th>
                <th className="meta-label p-4 border-b border-rule">Risk Status</th>
                <th className="meta-label p-4 border-b border-rule">Att %</th>
                <th className="meta-label p-4 border-b border-rule">AI Grade</th>
              </tr>
            </thead>
            <tbody>
              {filteredStudents.length > 0 ? (
                filteredStudents.map((student) => (
                  <tr key={student.enrollment_no} className="hover:bg-bg/50 transition-colors border-b border-rule last:border-b-0">
                    <td className="p-4 font-mono text-[13px] text-ink-2">{student.enrollment_no}</td>
                    <td className="p-4 font-sans text-[14px] text-ink font-medium">{student.full_name}</td>
                    <td className="p-4"><RiskBadge risk={student.latest_risk} /></td>
                    <td className="p-4 font-mono text-[13px] text-ink-2">{student.latest_attendance}%</td>
                    <td className="p-4">
                      <span className="font-mono text-[12px] px-2.5 py-1 rounded-[4px] bg-info-pale text-info font-medium border border-info/20">
                        {student.latest_grade}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                    <td colSpan="5" className="p-10 text-center font-mono text-[12px] text-ink-3">No matching records found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}