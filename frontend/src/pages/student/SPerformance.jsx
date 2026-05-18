// frontend/src/pages/student/SPerformance.jsx
import { useState, useEffect, useRef } from 'react';
import { ActivitySquare, TrendingUp, TrendingDown, Target, Award, BrainCircuit, Loader2 } from 'lucide-react';
import gsap from 'gsap';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  ReferenceLine, Dot,
  Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
} from 'recharts';
import { AnimatedCounter } from '../../components/Animations';
import api from '../../utils/api';

const COMPETENCY_COLORS = {
  Excellent:          'text-success bg-success/10 border-success/20',
  Good:               'text-ai bg-ai-pale border-ai/20',
  Average:            'text-info bg-info-pale border-info/20',
  'Needs Improvement':'text-accent bg-accent-pale border-accent/20',
};

export default function SPerformance() {
  const containerRef = useRef(null);

  const [rawCgpaHistory, setRawCgpaHistory]   = useState([]);   // [{semester_number, cgpa, recorded_at}]
  const [competency,     setCompetency]        = useState([]);
  const [currentCgpa,    setCurrentCgpa]       = useState(0);
  const [creditsCleared, setCreditsCleared]    = useState(0);
  const [trajectory,     setTrajectory]        = useState(0);
  const [latestPrediction, setLatestPrediction]= useState(null);
  const [isLoading,      setIsLoading]         = useState(true);

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const savedUserStr = localStorage.getItem('user');
        if (!savedUserStr) return;
        const user    = JSON.parse(savedUserStr);
        const identifier = user.enrollment_no || user.id || user.email;
        if (!identifier) return;

        const [predRes, cgpaRes, compRes] = await Promise.allSettled([
          api.get(`/predict/history/${identifier}`),
          api.get(`/users/student/${identifier}/cgpa-history`),
          api.get(`/users/student/${identifier}/competency`),
        ]);

        // ── Latest prediction ───────────────────────────────────────────────
        if (predRes.status === 'fulfilled' && predRes.value.data) {
          setLatestPrediction(predRes.value.data.latest_prediction);
        }

        // ── CGPA history (semester-wise) ────────────────────────────────────
        if (cgpaRes.status === 'fulfilled' && cgpaRes.value.data?.length > 0) {
          const hist = cgpaRes.value.data;          // [{semester_number, cgpa, recorded_at}]
          setRawCgpaHistory(hist);
          const last = hist[hist.length - 1];
          setCurrentCgpa(last.cgpa);
          if (hist.length >= 2) {
            const diff = last.cgpa - hist[hist.length - 2].cgpa;
            setTrajectory(parseFloat(diff.toFixed(2)));
          }
        } else if (predRes.status === 'fulfilled') {
          // Fallback: derive from prediction run history
          const histArr = predRes.value.data?.history || [];
          if (histArr.length > 0) {
            const synthetic = histArr.map((h, i) => ({
              semester_number: i + 1,
              cgpa: h.past_cgpa || 0,
              recorded_at: h.predicted_at || null,
            }));
            setRawCgpaHistory(synthetic);
            setCurrentCgpa(synthetic[synthetic.length - 1].cgpa);
          }
        }

        // ── Competency ──────────────────────────────────────────────────────
        if (compRes.status === 'fulfilled' && compRes.value.data?.length > 0) {
          setCompetency(compRes.value.data);
        }

        // Credits estimate
        const sem = user.semester || 1;
        setCreditsCleared((parseInt(sem) - 1) * 20 || 0);

      } catch (err) {
        console.error('Failed to load performance data:', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchAll();
  }, []);

  useEffect(() => {
    if (!isLoading) {
      let ctx = gsap.context(() => {
        gsap.from('.stagger-item', { y: 20, opacity: 0, duration: 0.6, stagger: 0.1, ease: 'power2.out' });
        gsap.from('.chart-reveal', { opacity: 0, scale: 0.98, duration: 1, ease: 'power2.out', delay: 0.4 });
      }, containerRef);
      return () => ctx.revert();
    }
  }, [isLoading]);

  // ── Chart data derived from rawCgpaHistory ─────────────────────────────────
  const cgpaChartData = rawCgpaHistory.map(h => ({
    sem:  `Semester ${h.semester_number}`,
    cgpa:  h.cgpa,
  }));
  const latestCgpaVal = rawCgpaHistory.length > 0
    ? rawCgpaHistory[rawCgpaHistory.length - 1].cgpa
    : 0;
  const lineColor = latestCgpaVal >= 7 ? 'var(--color-success)' : 'var(--color-accent)';

  // Radar data
  const radarData = competency.map(c => ({
    subject: c.subject,
    student: c.student_pct,
    avg:     c.class_avg_pct,
  }));

  // Custom tooltips
  const CgpaTooltip = ({ active, payload, label }) => {
    if (active && payload?.length) {
      return (
        <div className="bg-surface border border-rule p-3 rounded-[6px] shadow-xl font-mono text-[11px] z-50">
          <p className="text-ink font-sans font-semibold mb-1">{label}</p>
          <p style={{ color: lineColor }}>CGPA: {payload[0].value}</p>
        </div>
      );
    }
    return null;
  };

  const RadarTooltip = ({ active, payload, label }) => {
    if (active && payload?.length) {
      return (
        <div className="bg-surface border border-rule p-3 rounded-[6px] shadow-xl font-mono text-[11px] z-50">
          <p className="text-ink font-sans font-semibold mb-2">{label}</p>
          {payload.map((e, i) => (
            <p key={i} style={{ color: e.color }} className="flex justify-between gap-4">
              <span>{e.name}:</span><span>{e.value}%</span>
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  const TrajIcon = trajectory >= 0 ? TrendingUp : TrendingDown;

  if (isLoading) {
    return (
      <div className="p-10 max-w-[1100px] mx-auto animate-fade-in">
        <div className="mb-8 border-b border-rule pb-6">
          <div className="h-9 w-72 bg-rule rounded-[4px] animate-pulse mb-3" />
          <div className="h-4 w-80 bg-rule/60 rounded-[4px] animate-pulse" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="editorial-card p-5 h-28 bg-rule/20 animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-8">
          <div className="editorial-card p-6 h-[380px] bg-rule/20 animate-pulse" />
          <div className="editorial-card p-6 h-[380px] bg-rule/20 animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="p-10 max-w-[1100px] mx-auto animate-fade-in" ref={containerRef}>

      {/* Header */}
      <div className="stagger-item flex justify-between items-end mb-8 border-b border-rule pb-6">
        <div>
          <h1 className="font-serif text-[36px] text-ink mb-2">Performance Analytics</h1>
          <p className="font-sans text-[15px] text-ink-2">Longitudinal tracking and competency mapping.</p>
        </div>
        <div className="text-right">
          <div className="meta-label mb-1">Cohort Percentile</div>
          <div className="font-serif text-[28px] text-ai leading-none">
            Top {currentCgpa >= 8.0 ? '12' : currentCgpa >= 7.0 ? '30' : '50'}%
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Current CGPA',     value: currentCgpa,  icon: Target,        color: 'text-ink', decimal: true  },
          { label: 'Trajectory',       value: trajectory > 0 ? `+${trajectory}` : trajectory, icon: TrajIcon, color: trajectory >= 0 ? 'text-success' : 'text-accent', decimal: false },
          { label: 'Credits Cleared',  value: creditsCleared, icon: Award,        color: 'text-ink', decimal: false },
          { label: 'Model Confidence', value: latestPrediction ? `${latestPrediction.confidence_score}%` : 'N/A', icon: ActivitySquare, color: 'text-ai', decimal: false },
        ].map((stat, i) => {
          const Icon  = stat.icon;
          const isNum = typeof stat.value === 'number';
          return (
            <div key={i} className="stagger-item editorial-card p-5 flex flex-col border-t-2" style={{ borderTopColor: 'var(--color-rule)' }}>
              <div className="meta-label mb-3 flex items-center justify-between">
                {stat.label} <Icon className="w-4 h-4 text-ink-3" />
              </div>
              <div className={`font-serif text-[32px] leading-none ${stat.color}`}>
                {isNum ? <AnimatedCounter value={stat.value} isDecimal={stat.decimal} /> : stat.value}
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-8 mb-8">

        {/* ── CGPA Trend Chart ──────────────────────────────────────────────── */}
        <div className="stagger-item editorial-card p-6 flex flex-col">
          <div className="meta-label mb-6 border-b border-rule pb-3">
            CGPA Trend Across Semesters
          </div>

          <div className="flex-1 min-h-[300px] chart-reveal">
            {cgpaChartData.length === 0 && (
              <div className="h-full flex flex-col items-center justify-center gap-3 py-10">
                <div className="w-10 h-10 rounded-full bg-rule/30 flex items-center justify-center">
                  <Target className="w-5 h-5 text-ink-3" />
                </div>
                <p className="font-sans text-[14px] text-ink-2 font-medium">No CGPA history yet</p>
                <p className="font-mono text-[11px] text-ink-3 text-center max-w-[240px]">
                  CGPA data will appear here once your teacher enters semester records.
                </p>
              </div>
            )}

            {cgpaChartData.length === 1 && (
              <div className="h-full flex flex-col items-center justify-center gap-3 py-10">
                <div className="font-serif text-[52px] leading-none" style={{ color: lineColor }}>
                  {cgpaChartData[0].cgpa}
                </div>
                <p className="font-mono text-[11px] text-ink-3">CGPA · {cgpaChartData[0].sem}</p>
                <p className="font-sans text-[12px] text-ink-3 text-center max-w-[260px] mt-2 border border-rule rounded-[4px] p-3">
                  Chart will appear once more semester data is added.
                </p>
              </div>
            )}

            {cgpaChartData.length >= 2 && (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={cgpaChartData} margin={{ top: 10, right: 20, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-rule)" vertical={false} />
                  <XAxis
                    dataKey="sem"
                    stroke="var(--color-ink-3)"
                    fontSize={10}
                    fontFamily="var(--font-mono)"
                    tickLine={false}
                    axisLine={false}
                    dy={10}
                  />
                  <YAxis
                    domain={[0, 10]}
                    ticks={[0, 2, 4, 6, 7, 8, 10]}
                    stroke="var(--color-ink-3)"
                    fontSize={10}
                    fontFamily="var(--font-mono)"
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip content={<CgpaTooltip />} cursor={{ stroke: 'var(--color-rule)', strokeWidth: 1, strokeDasharray: '4 4' }} />
                  <ReferenceLine
                    y={7.0}
                    stroke="var(--color-ai)"
                    strokeDasharray="6 3"
                    label={{ value: 'Target CGPA', position: 'insideTopRight', fill: 'var(--color-ai)', fontSize: 10, fontFamily: 'var(--font-mono)' }}
                  />
                  <Line
                    type="monotone"
                    dataKey="cgpa"
                    stroke={lineColor}
                    strokeWidth={2.5}
                    dot={{ r: 5, fill: 'var(--color-bg)', stroke: lineColor, strokeWidth: 2 }}
                    activeDot={{ r: 7, fill: lineColor, stroke: 'var(--color-bg)', strokeWidth: 2 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* ── Competency Radar ─────────────────────────────────────────────── */}
        <div className="stagger-item editorial-card p-6 flex flex-col">
          <div className="meta-label mb-2 border-b border-rule pb-3 flex items-center justify-between">
            <span>Competency Mapping</span>
            <span className="flex gap-4 font-mono text-[10px]">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-ai inline-block" /> You</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-ink-3 inline-block" /> Class Avg</span>
            </span>
          </div>
          <div className="flex-1 min-h-[280px] w-full chart-reveal">
            {radarData.length === 0 ? (
              <div className="h-full flex items-center justify-center font-mono text-[12px] text-ink-3">
                No performance data available.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="70%" data={radarData}>
                  <PolarGrid stroke="var(--color-rule)" />
                  <PolarAngleAxis dataKey="subject" tick={{ fill: 'var(--color-ink-2)', fontSize: 10, fontFamily: 'var(--font-mono)' }} />
                  <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                  <Tooltip content={<RadarTooltip />} />
                  <Radar name="Class Avg"  dataKey="avg"     stroke="var(--color-ink-3)" fill="var(--color-ink-3)" fillOpacity={0.1} />
                  <Radar name="Your Score" dataKey="student" stroke="var(--color-ai)"    strokeWidth={2} fill="var(--color-ai)" fillOpacity={0.2} />
                </RadarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* ── Competency Detail Table ───────────────────────────────────────────── */}
      {competency.length > 0 && (
        <div className="stagger-item editorial-card overflow-hidden mb-8">
          <div className="meta-label p-4 border-b border-rule">Competency Breakdown</div>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-bg">
                <th className="meta-label p-3 border-b border-rule">Subject</th>
                <th className="meta-label p-3 border-b border-rule text-right">Your Score</th>
                <th className="meta-label p-3 border-b border-rule text-right">Class Avg</th>
                <th className="meta-label p-3 border-b border-rule text-right">Max</th>
                <th className="meta-label p-3 border-b border-rule">Level</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {competency.map((c, i) => (
                <tr key={i} className="hover:bg-rule/5 transition-colors">
                  <td className="p-3 font-sans text-[13px] text-ink">{c.subject}</td>
                  <td className="p-3 font-mono text-[12px] text-ink text-right">{c.student_score}</td>
                  <td className="p-3 font-mono text-[12px] text-ink-3 text-right">{c.class_average}</td>
                  <td className="p-3 font-mono text-[12px] text-ink-3 text-right">{c.max_marks}</td>
                  <td className="p-3">
                    <span className={`font-mono text-[10px] px-2 py-0.5 rounded-[3px] border ${COMPETENCY_COLORS[c.competency_level] || 'text-ink-3 bg-bg border-rule'}`}>
                      {c.competency_level}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Neural Synthesis ─────────────────────────────────────────────────── */}
      <div className="stagger-item editorial-card p-6 border-l-[3px] border-l-ai bg-surface/50">
        <div className="flex gap-4 items-start">
          <BrainCircuit className="w-5 h-5 text-ai shrink-0 mt-1" />
          <div>
            <h3 className="font-sans text-[15px] font-semibold text-ink mb-2">Neural Synthesis</h3>
            <p className="font-sans text-[13px] text-ink-2 leading-relaxed">
              {trajectory >= 0
                ? 'Your performance displays a positive divergence from the cohort mean. The competency radar indicates strength in core modules. Maintain your current study habits to secure your predicted tier.'
                : 'Your academic trajectory shows a deceleration. Allocating more targeted study time to your weaker subjects (as highlighted above) will help balance your competency profile and improve your overall prediction.'}
            </p>
          </div>
        </div>
      </div>

    </div>
  );
}
