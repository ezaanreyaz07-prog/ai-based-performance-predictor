// frontend/src/pages/student/SPredictions.jsx
import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { BrainCircuit, Info, TrendingUp, AlertTriangle, Loader2 } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, ReferenceLine,
  Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
} from 'recharts';
import api from '../../utils/api';

const COMPETENCY_COLORS = {
  Excellent: 'text-success bg-success/10 border-success/20',
  Good: 'text-ai bg-ai-pale border-ai/20',
  Average: 'text-info bg-info-pale border-info/20',
  'Needs Improvement': 'text-accent bg-accent-pale border-accent/20',
};

// Synthesise rule-based feature importance when SHAP data is absent.
// Uses the student's actual record values vs known "good" thresholds.
const buildSyntheticXai = (record) => {
  if (!record) return [];
  const factors = [
    { factor: 'attendance_percentage', value: record.attendance_pct,  threshold: 75,  max: 100, weight: 0.25 },
    { factor: 'internal_mark_1',       value: record.internal_1,      threshold: 20,  max: 30,  weight: 0.20 },
    { factor: 'internal_mark_2',       value: record.internal_2,      threshold: 20,  max: 30,  weight: 0.20 },
    { factor: 'internal_mark_3',       value: record.internal_3,      threshold: 20,  max: 30,  weight: 0.20 },
    { factor: 'past_semester_cgpa',    value: record.past_cgpa,       threshold: 7.0, max: 10,  weight: 0.15 },
    { factor: 'study_hours_per_week',  value: record.study_hours,     threshold: 15,  max: 30,  weight: 0.10 },
  ].filter(f => f.value != null);

  return factors
    .map(f => {
      const raw    = ((f.value - f.threshold) / f.max) * f.weight * 2;
      const impact = parseFloat(Math.abs(raw).toFixed(3));
      return { factor: f.factor, impact, direction: raw >= 0 ? 'positive' : 'negative' };
    })
    .sort((a, b) => b.impact - a.impact);
};

export default function SPredictions() {
  const containerRef = useRef(null);

  const [predictions, setPredictions] = useState([]);
  const [latest, setLatest] = useState(null);
  const [latestRecord, setLatestRecord] = useState(null);
  const [xaiFactors, setXaiFactors] = useState([]);
  const [xaiIsEstimated, setXaiIsEstimated] = useState(false);
  const [competency, setCompetency] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const userStr = localStorage.getItem('user');
        if (!userStr) return;
        const user = JSON.parse(userStr);
        const myId = user.enrollment_no || user.id || user.email;

        const [predRes, compRes] = await Promise.allSettled([
          api.get(`/predict/history/${myId}`),
          api.get(`/users/student/${myId}/competency`),
        ]);

        if (predRes.status === 'fulfilled' && predRes.value.data?.history?.length > 0) {
          const data = predRes.value.data;
          setPredictions(data.history);
          setLatest(data.latest_prediction);
          setLatestRecord(data.latest_record || null);

          const rawXai = data.latest_prediction?.xai_factors;
          const parsed = parseXaiFactors(rawXai);
          if (parsed.length > 0) {
            setXaiFactors(parsed.sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact)));
            setXaiIsEstimated(false);
          } else {
            // SHAP data absent — fall back to rule-based estimate
            const synthetic = buildSyntheticXai(data.latest_record);
            setXaiFactors(synthetic);
            setXaiIsEstimated(true);
          }
        }

        if (compRes.status === 'fulfilled' && compRes.value.data?.length > 0) {
          setCompetency(compRes.value.data);
        }
      } catch (err) {
        console.error('Failed to load predictions:', err);
        setError('Could not load prediction history. Please try again.');
      } finally {
        setIsLoading(false);
      }
    };
    fetchAll();
  }, []);

  const parseXaiFactors = (raw) => {
    if (!raw) return [];
    if (typeof raw === 'object') return Array.isArray(raw) ? raw : [];
    try { return JSON.parse(raw); } catch { return []; }
  };

  const formatFeature = name => ({
    attendance_percentage: 'Attendance Rate',
    internal_mark_1: 'Internal Test 1',
    internal_mark_2: 'Internal Test 2',
    internal_mark_3: 'Internal Test 3',
    past_semester_cgpa: 'Previous CGPA',
    study_hours_per_week: 'Study Hours/Week',
    num_backlogs: 'Backlogs',
    assignment_completion: 'Assignment Score',
  }[name] || name);

  const chartData = xaiFactors.map(f => ({
    factor: formatFeature(f.factor),
    impact: f.impact,
    direction: f.direction,
  }));

  const radarData = competency.map(c => ({
    subject: c.subject,
    student: c.student_pct,
    avg: c.class_avg_pct,
  }));

  const containerVars = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.1 } },
  };
  const itemVars = {
    hidden: { opacity: 0, y: 15 },
    show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: 'easeOut' } },
  };

  const XaiTooltip = ({ active, payload }) => {
    if (active && payload?.length) {
      const data = payload[0].payload;
      const isPos = data.direction === 'positive';
      return (
        <div className="bg-surface border border-rule p-3 rounded-[6px] shadow-xl z-50">
          <p className="font-sans text-[12px] font-semibold text-ink mb-1">{data.factor}</p>
          <p className={`font-mono text-[11px] ${isPos ? 'text-success' : 'text-accent'}`}>
            {isPos ? '+' : ''}{data.impact.toFixed(3)} Impact Score
          </p>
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
              <span>{e.name}:</span> <span>{e.value}%</span>
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  if (isLoading) {
    return (
      <div className="p-10 max-w-[1000px] mx-auto animate-fade-in">
        <div className="mb-8 border-b border-rule pb-6">
          <div className="h-9 w-72 bg-rule rounded-[4px] animate-pulse mb-3" />
          <div className="h-4 w-[480px] max-w-full bg-rule/60 rounded-[4px] animate-pulse" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-8 mb-8">
          <div className="editorial-card p-6 h-[420px] bg-rule/20 animate-pulse" />
          <div className="flex flex-col gap-6">
            <div className="editorial-card p-6 h-44 bg-rule/20 animate-pulse" />
            <div className="editorial-card p-6 h-44 bg-rule/20 animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (!latest) {
    return (
      <div className="p-10 max-w-[1000px] mx-auto text-center mt-20">
        <BrainCircuit className="w-16 h-16 text-ai/50 mx-auto mb-6" />
        <h2 className="font-serif text-[28px] text-ink mb-2">No Prediction Data Found</h2>
        <p className="font-sans text-[15px] text-ink-2 max-w-[500px] mx-auto">
          Your profile has not yet been processed by the AI engine. Please ask your professor to input your latest marks and run a prediction.
        </p>
      </div>
    );
  }

  return (
    <div className="p-10 max-w-[1000px] mx-auto" ref={containerRef}>
      <motion.div variants={containerVars} initial="hidden" animate="show">

        {/* Header */}
        <motion.div variants={itemVars} className="mb-8 border-b border-rule pb-6">
          <div className="flex items-center gap-3 mb-2">
            <h1 className="font-serif text-[36px] text-ink">Model Inference</h1>
            <span className="font-mono text-[10px] px-2 py-1 bg-ai-pale text-ai border border-ai/20 rounded-[3px]">XAI ACTIVE</span>
          </div>
          <p className="font-sans text-[15px] text-ink-2 max-w-[600px]">
            Transparent breakdown of the neural network's grade prediction, highlighting exactly which factors are influencing your trajectory.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-8 mb-8">

          {/* XAI Chart */}
          <motion.div variants={itemVars} className="flex flex-col gap-8">
            <div className="editorial-card p-6">
              <div className="flex justify-between items-end mb-6 border-b border-rule pb-4">
                <div className="flex items-center gap-2">
                  <div className="meta-label">
                    {xaiIsEstimated ? 'Feature Importance Analysis' : 'SHAP Feature Importance Analysis'}
                  </div>
                  {xaiIsEstimated && (
                    <span className="font-mono text-[9px] px-2 py-0.5 bg-info-pale text-info border border-info/20 rounded-[3px] uppercase tracking-wider">
                      Rule-Based Estimate
                    </span>
                  )}
                </div>
                <div className="flex gap-4 font-mono text-[10px]">
                  <span className="flex items-center gap-1 text-success"><span className="w-2 h-2 rounded-full bg-success" /> Positive Driver</span>
                  <span className="flex items-center gap-1 text-accent"><span className="w-2 h-2 rounded-full bg-accent" /> Risk Factor</span>
                </div>
              </div>
              <div className="h-[340px] w-full">
                {chartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} layout="vertical" margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--color-rule)" horizontal vertical={false} />
                      <XAxis type="number" stroke="var(--color-ink-3)" fontSize={11} fontFamily="var(--font-mono)" tickLine={false} axisLine={false} />
                      <YAxis dataKey="factor" type="category" stroke="var(--color-ink-2)" fontSize={11} fontFamily="var(--font-sans)" tickLine={false} axisLine={false} width={150} />
                      <Tooltip content={<XaiTooltip />} cursor={{ fill: 'var(--color-rule)', opacity: 0.2 }} />
                      <ReferenceLine x={0} stroke="var(--color-ink-3)" />
                      <Bar dataKey="impact" radius={[0, 4, 4, 0]} barSize={24}>
                        {chartData.map((entry, i) => (
                          <Cell key={`cell-${i}`} fill={entry.direction === 'positive' ? 'var(--color-success)' : 'var(--color-accent)'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center font-mono text-[12px] text-ink-3">
                    No performance record available to analyze.
                  </div>
                )}
              </div>
              {xaiIsEstimated && (
                <p className="font-mono text-[10px] text-ink-3 mt-3 pt-3 border-t border-rule">
                  Full SHAP analysis will appear after your teacher runs a new prediction for your profile.
                </p>
              )}
            </div>

            {/* Model Interpretation */}
            <div className="editorial-card p-6 border-l-[3px] border-l-ai bg-surface/50">
              <div className="flex gap-3 items-start">
                <Info className="w-5 h-5 text-ai shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-sans text-[14px] font-semibold text-ink mb-1">Model Interpretation</h3>
                  <p className="font-sans text-[13px] text-ink-2 leading-relaxed">
                    {chartData.length > 0
                      ? `Your ${chartData[0].factor.toLowerCase()} is the ${chartData[0].direction === 'positive' ? 'strongest positive driver' : 'biggest risk factor'} in your predicted grade of ${latest.predicted_grade}. Focus on addressing any metrics shown as 'Risk Factors' to improve your trajectory.`
                      : `Your predicted grade is ${latest.predicted_grade}. Focus on maintaining strong attendance and internal marks to secure this result.`}
                  </p>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Sidebar */}
          <motion.div variants={itemVars} className="flex flex-col gap-6">
            <div className="editorial-card p-6 text-center bg-surface">
              <BrainCircuit className="w-6 h-6 text-ai mx-auto mb-3" />
              <div className="meta-label text-ink-3 mb-1">Final Layer Output</div>
              <div className="font-serif text-[64px] leading-none text-ink mb-2">{latest.predicted_grade}</div>
              <div className="font-mono text-[11px] text-ai bg-ai-pale py-1 px-3 rounded-full inline-block border border-ai/20">
                {latest.confidence_score}% Confidence
              </div>
            </div>

            <div className="editorial-card p-5">
              <div className="meta-label mb-4">Recommended Actions</div>
              <div className="space-y-3">
                <button className="w-full text-left p-3 rounded-[4px] border border-success/20 bg-success-pale hover:bg-success/20 transition-colors group cursor-pointer">
                  <div className="flex items-center gap-2 mb-1">
                    <TrendingUp className="w-4 h-4 text-success" />
                    <span className="font-sans text-[13px] font-medium text-success">Maintain Momentum</span>
                  </div>
                  <p className="font-sans text-[11px] text-ink-2 ml-6">Keep attendance metrics stable.</p>
                </button>
                <button className="w-full text-left p-3 rounded-[4px] border border-accent/20 bg-accent-pale hover:bg-accent/20 transition-colors group cursor-pointer">
                  <div className="flex items-center gap-2 mb-1">
                    <AlertTriangle className="w-4 h-4 text-accent" />
                    <span className="font-sans text-[13px] font-medium text-accent">Target Weakness</span>
                  </div>
                  <p className="font-sans text-[11px] text-ink-2 ml-6">Focus revision on lowest-scoring modules.</p>
                </button>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Competency Radar Section */}
        {(radarData.length > 0 || competency.length > 0) && (
          <motion.div variants={itemVars} className="mt-2">
            <div className="meta-label mb-4 border-b border-rule pb-3">Competency Mapping</div>
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_1fr] gap-8">

              {/* Radar Chart */}
              <div className="editorial-card p-6">
                <div className="flex justify-between items-center mb-4 border-b border-rule pb-3">
                  <span className="meta-label">Skill Radar</span>
                  <span className="flex gap-4 font-mono text-[10px]">
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-ai inline-block" /> You</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-ink-3 inline-block" /> Class Avg</span>
                  </span>
                </div>
                <div className="h-[280px]">
                  {radarData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart cx="50%" cy="50%" outerRadius="70%" data={radarData}>
                        <PolarGrid stroke="var(--color-rule)" />
                        <PolarAngleAxis dataKey="subject" tick={{ fill: 'var(--color-ink-2)', fontSize: 10, fontFamily: 'var(--font-mono)' }} />
                        <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                        <Tooltip content={<RadarTooltip />} />
                        <Radar name="Class Avg" dataKey="avg" stroke="var(--color-ink-3)" fill="var(--color-ink-3)" fillOpacity={0.1} />
                        <Radar name="Your Score" dataKey="student" stroke="var(--color-ai)" strokeWidth={2} fill="var(--color-ai)" fillOpacity={0.2} />
                      </RadarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center font-mono text-[12px] text-ink-3">
                      No competency data available.
                    </div>
                  )}
                </div>
              </div>

              {/* Competency Table */}
              <div className="editorial-card overflow-hidden">
                <div className="meta-label p-4 border-b border-rule">Competency Levels</div>
                <div className="divide-y divide-rule">
                  {competency.map((c, i) => (
                    <div key={i} className="p-4 flex items-center justify-between hover:bg-rule/5 transition-colors">
                      <div>
                        <div className="font-sans text-[13px] text-ink font-medium">{c.subject}</div>
                        <div className="font-mono text-[11px] text-ink-3 mt-0.5">
                          {c.student_score}/{c.max_marks} · Class avg: {c.class_average}
                        </div>
                      </div>
                      <span className={`font-mono text-[10px] px-2 py-0.5 rounded-[3px] border shrink-0 ml-3 ${COMPETENCY_COLORS[c.competency_level] || 'text-ink-3 bg-bg border-rule'}`}>
                        {c.competency_level}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}

      </motion.div>
    </div>
  );
}
