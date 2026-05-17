// frontend/src/pages/EnterMarks.jsx
import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, BrainCircuit, Loader2, ChevronLeft } from 'lucide-react';
import gsap from 'gsap';
import { motion, AnimatePresence } from 'framer-motion';
import api from '../utils/api'; // Secure interceptor

export default function EnterMarks() {
  const { id } = useParams(); // Grab ID from URL if it exists
  const navigate = useNavigate();
  const containerRef = useRef(null);

  // Auto-populate the studentId field IF there is an ID in the URL
  const [marksForm, setMarksForm] = useState({ 
    studentId: id || '', 
    attendance: 82, 
    it1: '', 
    it2: '', 
    it3: '', 
    cgpa: '', 
    studyHours: '', 
    backlogs: '0', 
    assignments: '100' 
  });
  
  const [formErrors, setFormErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [aiResult, setAiResult] = useState(null);

  useEffect(() => {
    let ctx = gsap.context(() => {
      gsap.from('.stagger-item', { y: 20, opacity: 0, duration: 0.6, stagger: 0.08, ease: 'power2.out' });
    }, containerRef);
    return () => ctx.revert();
  }, []);

  const handleFormChange = (field, value) => {
    setMarksForm(prev => ({ ...prev, [field]: value }));
    if (aiResult) setAiResult(null);
    if (formErrors[field]) setFormErrors(prev => ({ ...prev, [field]: null }));
  };

  const handleMarksSubmit = async (e) => {
    e.preventDefault();
    const errors = {};
    
    if (!marksForm.studentId) errors.studentId = "Enrollment Number is required.";
    if (marksForm.it1 === '' || marksForm.it1 > 30) errors.it1 = "0-30 required.";
    if (marksForm.it2 === '' || marksForm.it2 > 30) errors.it2 = "0-30 required.";
    if (marksForm.it3 === '' || marksForm.it3 > 30) errors.it3 = "0-30 required.";
    if (marksForm.cgpa === '' || marksForm.cgpa > 10) errors.cgpa = "0-10 required.";
    
    if (Object.keys(errors).length > 0) return setFormErrors(errors);

    setIsSubmitting(true);

    try {
      const response = await api.post('/predict/generate', {
        enrollment_no: marksForm.studentId,
        attendance_percentage: parseFloat(marksForm.attendance),
        internal_mark_1: parseFloat(marksForm.it1),
        internal_mark_2: parseFloat(marksForm.it2),
        internal_mark_3: parseFloat(marksForm.it3),
        past_semester_cgpa: parseFloat(marksForm.cgpa),
        study_hours_per_week: parseFloat(marksForm.studyHours) || 0,
        num_backlogs: parseInt(marksForm.backlogs),
        assignment_completion: parseFloat(marksForm.assignments)
      });

      setAiResult(response.data);
      
      // Auto-redirect back to student profile after viewing result
      setTimeout(() => {
        navigate(`/teacher-dashboard/students/${marksForm.studentId}`);
      }, 5000);

    } catch (err) {
      console.error("Prediction failed:", err);
      setFormErrors({ studentId: err.response?.data?.detail || "Connection to AI Engine failed." });
    } finally {
      setIsSubmitting(false);
    }
  };

  const isDanger = marksForm.attendance < 75;
  const sliderColorClass = isDanger ? 'bg-accent' : 'bg-success';
  const sliderThumbClass = isDanger ? 'accent-accent' : 'accent-success';

  return (
    <div className="p-8 lg:p-12 max-w-[800px] mx-auto" ref={containerRef}>
      
      {/* Only show the 'Cancel Entry' back button if we came from a specific student profile */}
      {id && (
        <button 
          onClick={() => navigate(`/teacher-dashboard/students/${id}`)}
          className="flex items-center gap-2 text-ink-3 hover:text-ink font-sans text-[13px] transition-colors mb-6 stagger-item cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" /> Cancel Entry
        </button>
      )}

      <div className="stagger-item mb-8 border-b border-rule pb-6">
        <div className="meta-label text-accent mb-3">Neural Ingestion</div>
        <h1 className="font-serif text-[32px] text-ink mb-2">Internal Assessment Entry</h1>
        <p className="font-sans text-[15px] text-ink-2">Input raw academic data to update the neural network.</p>
      </div>

      <AnimatePresence>
        {aiResult && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0 }}
            className="stagger-item mb-8 bg-surface border border-rule shadow-xl overflow-hidden rounded-[4px]"
          >
            <div className={`h-1 w-full ${aiResult.risk_level === 'HIGH' ? 'bg-accent' : 'bg-success'}`}></div>
            <div className="p-6 flex items-start gap-4">
              <div className={`p-3 rounded-full ${aiResult.risk_level === 'HIGH' ? 'bg-accent/10' : 'bg-success/10'}`}>
                {aiResult.risk_level === 'HIGH' ? <AlertCircle className="w-6 h-6 text-accent" /> : <CheckCircle2 className="w-6 h-6 text-success" />}
              </div>
              <div className="flex-1">
                <div className="flex justify-between items-baseline">
                  <h4 className="font-serif text-[20px] text-ink">Inference Successful: {aiResult.student_name}</h4>
                  <span className="font-mono text-[11px] text-ink-3">ID: {aiResult.record_id}</span>
                </div>
                <p className="font-sans text-[14px] text-ink-2 mt-1">
                  The model predicts a final grade of <strong className="text-ink">"{aiResult.predicted_grade}"</strong> with <span className="text-ai font-semibold">{aiResult.confidence_score}% confidence.</span>
                </p>
                <div className="mt-4 flex gap-2">
                  <span className={`px-2 py-0.5 rounded-[2px] font-mono text-[10px] uppercase border ${aiResult.risk_level === 'HIGH' ? 'border-accent/20 text-accent bg-accent/5' : 'border-success/20 text-success bg-success/5'}`}>
                    {aiResult.risk_level} Risk Level
                  </span>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <form onSubmit={handleMarksSubmit} className="stagger-item editorial-card p-8 bg-surface shadow-sm">
        <div className="mb-8 stagger-item">
          <label className="meta-label block mb-2 text-ink">Enrollment Number <span className="text-accent">*</span></label>
          <input 
            type="text" 
            value={marksForm.studentId} 
            onChange={(e) => handleFormChange('studentId', e.target.value)} 
            readOnly={!!id} // THE FIX: Only lock it if we clicked from a profile
            className={`input-mock h-[44px] px-3 font-mono text-[14px] w-full max-w-[300px] ${id ? 'bg-bg/50 opacity-80 cursor-not-allowed' : 'bg-surface'} ${formErrors.studentId ? 'border-accent shadow-[0_0_0_1px_var(--accent)]' : ''}`} 
            placeholder="e.g. BCA2024001"
          />
          {formErrors.studentId && <p className="text-[11px] text-accent mt-1.5 flex items-center gap-1"><AlertCircle className="w-3 h-3"/>{formErrors.studentId}</p>}
        </div>

        <div className="h-[1px] w-full bg-rule mb-8 stagger-item"></div>

        <div className="mb-8 stagger-item">
          <div className="flex justify-between items-baseline mb-3">
            <label className="meta-label text-ink">Attendance Percentage</label>
            <span className={`font-mono text-[14px] font-semibold ${isDanger ? 'text-accent' : 'text-success'}`}>
              {marksForm.attendance}%
            </span>
          </div>
          <div className="relative w-full h-2 bg-rule rounded-full overflow-visible flex items-center">
             <input 
                type="range" 
                min="0" max="100" 
                value={marksForm.attendance}
                onChange={(e) => handleFormChange('attendance', parseInt(e.target.value))}
                className={`absolute w-full h-full appearance-none bg-transparent ${sliderThumbClass} z-20 cursor-pointer`}
              />
              <div className={`absolute left-0 top-0 h-full rounded-full ${sliderColorClass} z-10 pointer-events-none`} style={{ width: `${marksForm.attendance}%` }}></div>
          </div>
          {isDanger && (
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-[12px] text-accent mt-2 flex items-center gap-1.5 font-medium italic">
              <AlertCircle className="w-4 h-4"/> Warning: Below 75% exam eligibility threshold.
            </motion.p>
          )}
        </div>

        <div className="h-[1px] w-full bg-rule mb-8 stagger-item"></div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8 stagger-item">
          {['it1', 'it2', 'it3'].map((item, i) => (
            <div key={item}>
              <label className="meta-label block mb-2">IT-{i+1} (0-30)</label>
              <input type="number" value={marksForm[item]} onChange={(e) => handleFormChange(item, e.target.value)} className={`input-mock h-[40px] px-3 font-mono w-full ${formErrors[item] ? 'border-accent shadow-[0_0_0_1px_var(--accent)]' : ''}`} placeholder="0" />
              {formErrors[item] && <p className="text-[11px] text-accent mt-1.5">{formErrors[item]}</p>}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10 stagger-item">
          <div>
            <label className="meta-label block mb-2">Past CGPA</label>
            <input type="number" step="0.1" value={marksForm.cgpa} onChange={(e) => handleFormChange('cgpa', e.target.value)} className={`input-mock h-[40px] px-3 font-mono w-full ${formErrors.cgpa ? 'border-accent shadow-[0_0_0_1px_var(--accent)]' : ''}`} placeholder="0.0" />
            {formErrors.cgpa && <p className="text-[11px] text-accent mt-1.5">{formErrors.cgpa}</p>}
          </div>
          <div>
            <label className="meta-label block mb-2">Study Hours / Week</label>
            <input type="number" value={marksForm.studyHours} onChange={(e) => handleFormChange('studyHours', e.target.value)} className="input-mock h-[40px] px-3 font-mono w-full" placeholder="14" />
          </div>
        </div>

        <div className="flex justify-end pt-6 border-t border-rule gap-3 stagger-item">
          <button 
            type="submit" 
            disabled={isSubmitting} 
            className="flex items-center gap-2 meta-label bg-ink text-bg px-10 py-3 rounded-[4px] hover:bg-ink-2 transition-all disabled:opacity-50 cursor-pointer shadow-lg"
          >
            {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <BrainCircuit className="w-4 h-4" />}
            {isSubmitting ? 'Generating Prediction...' : 'Run Neural Inference'}
          </button>
        </div>
      </form>
    </div>
  );
}