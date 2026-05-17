// frontend/src/pages/student/SPredictions.jsx
import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { BrainCircuit, Info, TrendingUp, AlertTriangle, ArrowRight, Loader2 } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, ReferenceLine } from 'recharts';
import api from '../../utils/api'; // Using secure interceptor

export default function SPredictions() {
  const containerRef = useRef(null);
  
  const [predictions, setPredictions] = useState([]);
  const [latest, setLatest] = useState(null);
  const [xaiFactors, setXaiFactors] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  // FETCH REAL DATA
  useEffect(() => {
    const fetchMyPredictions = async () => {
      try {
        const userStr = localStorage.getItem('user');
        if (!userStr) return;
        const user = JSON.parse(userStr);
        
        // Ensure we handle both ID formats
        const myId = user.enrollment_no || user.id || user.email;
        
        const response = await api.get(`/predict/history/${myId}`);
        
        if (response.data && response.data.history && response.data.history.length > 0) {
          setPredictions(response.data.history);
          setLatest(response.data.latest_prediction);
          
          // PARSE XAI FACTORS SAFELY (Crucial Bug Fix from Reference Docs)
          const rawXai = response.data.latest_prediction.xai_factors;
          const parsed = parseXaiFactors(rawXai);
          
          // Sort by impact magnitude (largest absolute impact first)
          const sortedXai = parsed.sort((a,b) => Math.abs(b.impact) - Math.abs(a.impact));
          setXaiFactors(sortedXai);
        }
      } catch (err) {
        console.error("Failed to load predictions:", err);
        setError("Could not load prediction history. Please try again.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchMyPredictions();
  }, []);

  // Safe JSON Parsing Function
  const parseXaiFactors = (raw) => {
    if (!raw) return [];
    if (typeof raw === 'object') return raw; 
    try { 
      return JSON.parse(raw); 
    } catch { 
      return []; 
    }
  };

  // Feature Name Formatter for UI (Makes DB names human-readable)
  const formatFeature = (name) => ({
    'attendance_percentage': 'Attendance Rate',
    'internal_mark_1': 'Internal Test 1',
    'internal_mark_2': 'Internal Test 2',
    'internal_mark_3': 'Internal Test 3',
    'past_semester_cgpa': 'Previous CGPA',
    'study_hours_per_week': 'Study Hours/Week',
    'num_backlogs': 'Backlogs',
    'assignment_completion': 'Assignment Score'
  }[name] || name);

  // Map the raw XAI data to Recharts format
  const chartData = xaiFactors.map(factor => ({
    factor: formatFeature(factor.feature),
    impact: factor.impact
  }));

  const containerVars = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.1 } }
  };
  
  const itemVars = {
    hidden: { opacity: 0, y: 15 },
    show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" } }
  };

  // Custom Tooltip for the XAI Chart
  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      const isPositive = data.impact > 0;
      return (
        <div className="bg-surface border border-rule p-3 rounded-[6px] shadow-xl z-50">
          <p className="font-sans text-[12px] font-semibold text-ink mb-1">{data.factor}</p>
          <p className={`font-mono text-[11px] ${isPositive ? 'text-success' : 'text-accent'}`}>
            {isPositive ? '+' : ''}{data.impact.toFixed(3)} Impact Score
          </p>
        </div>
      );
    }
    return null;
  };

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center">
        <Loader2 className="w-8 h-8 text-ai animate-spin mb-4" />
        <p className="font-mono text-[12px] text-ink-3">Analyzing neural network weights...</p>
      </div>
    );
  }

  // EMPTY STATE: If no predictions exist for this student yet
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

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-8">
          
          {/* Main Chart Area */}
          <motion.div variants={itemVars} className="flex flex-col gap-8">
            <div className="editorial-card p-6">
              <div className="flex justify-between items-end mb-6 border-b border-rule pb-4">
                <div className="meta-label">SHAP Feature Importance Analysis</div>
                <div className="flex gap-4 font-mono text-[10px]">
                  <span className="flex items-center gap-1 text-success"><span className="w-2 h-2 rounded-full bg-success"></span> Positive Driver</span>
                  <span className="flex items-center gap-1 text-accent"><span className="w-2 h-2 rounded-full bg-accent"></span> Risk Factor</span>
                </div>
              </div>
              
              <div className="h-[340px] w-full">
                {chartData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} layout="vertical" margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-rule)" horizontal={true} vertical={false} />
                        <XAxis type="number" stroke="var(--color-ink-3)" fontSize={11} fontFamily="var(--font-mono)" tickLine={false} axisLine={false} />
                        <YAxis dataKey="factor" type="category" stroke="var(--color-ink-2)" fontSize={11} fontFamily="var(--font-sans)" tickLine={false} axisLine={false} width={150} />
                        <Tooltip content={<CustomTooltip />} cursor={{ fill: 'var(--color-rule)', opacity: 0.2 }} />
                        <ReferenceLine x={0} stroke="var(--color-ink-3)" />
                        <Bar dataKey="impact" radius={[0, 4, 4, 0]} barSize={24}>
                        {chartData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.impact > 0 ? 'var(--color-success)' : 'var(--color-accent)'} />
                        ))}
                        </Bar>
                    </BarChart>
                    </ResponsiveContainer>
                ) : (
                    <div className="h-full flex items-center justify-center font-mono text-[12px] text-ink-3">
                        Detailed XAI factors are unavailable for this prediction.
                    </div>
                )}
              </div>
            </div>

            {/* Natural Language Explanation */}
            <div className="editorial-card p-6 border-l-[3px] border-l-ai bg-surface/50">
               <div className="flex gap-3 items-start">
                 <Info className="w-5 h-5 text-ai shrink-0 mt-0.5" />
                 <div>
                   <h3 className="font-sans text-[14px] font-semibold text-ink mb-1">Model Interpretation</h3>
                   <p className="font-sans text-[13px] text-ink-2 leading-relaxed">
                     {chartData.length > 0 
                        ? `The model's primary driver for your grade prediction is your ${chartData[0].factor.toLowerCase()}, which has the largest magnitude of impact. Focus on addressing any metrics categorized as 'Risk Factors' above to improve your trajectory.`
                        : `Your predicted grade is ${latest.predicted_grade}. Focus on maintaining strong attendance and internal marks to secure this result.`}
                   </p>
                 </div>
               </div>
            </div>
          </motion.div>

          {/* Sidebar / Summary */}
          <motion.div variants={itemVars} className="flex flex-col gap-6">
            
            {/* The Prediction Box */}
            <div className="editorial-card p-6 text-center bg-surface">
              <BrainCircuit className="w-6 h-6 text-ai mx-auto mb-3" />
              <div className="meta-label text-ink-3 mb-1">Final Layer Output</div>
              <div className="font-serif text-[64px] leading-none text-ink mb-2">{latest.predicted_grade}</div>
              <div className="font-mono text-[11px] text-ai bg-ai-pale py-1 px-3 rounded-full inline-block border border-ai/20">
                {latest.confidence_score}% Confidence
              </div>
            </div>

            {/* Quick Actions */}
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
      </motion.div>
    </div>
  );
}