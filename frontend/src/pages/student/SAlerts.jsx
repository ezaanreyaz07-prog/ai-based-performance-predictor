// frontend/src/pages/student/SAlerts.jsx
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, Info, BrainCircuit, Activity, Check } from 'lucide-react';

const INITIAL_ALERTS = [
  { id: 1, type: 'AI', title: 'New Trajectory Found', message: 'Your latest internal marks have positively shifted your CGPA trajectory. New study plan generated.', time: '1h ago', read: false },
  { id: 2, type: 'WARNING', title: 'Attendance Nearing Threshold', message: 'You are at 76% attendance in Operating Systems. Minimum requirement is 75%.', time: '1d ago', read: false },
  { id: 3, type: 'INFO', title: 'IT-3 Schedule Posted', message: 'The dates for Internal Test 3 have been finalized by the BCA department.', time: '2d ago', read: true },
];

export default function SAlerts() {
  const [alerts, setAlerts] = useState(INITIAL_ALERTS);

  const markAsRead = (id) => setAlerts(alerts.map(a => a.id === id ? { ...a, read: true } : a));
  const markAllAsRead = () => setAlerts(alerts.map(a => ({ ...a, read: true })));

  const unreadCount = alerts.filter(a => !a.read).length;

  return (
    <div className="p-10 max-w-[800px] mx-auto animate-fade-in">
      
      <div className="flex justify-between items-end mb-8 border-b border-rule pb-6">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h1 className="font-serif text-[36px] text-ink">Notifications</h1>
            {unreadCount > 0 && <span className="bg-ai text-white font-mono text-[11px] px-2 py-0.5 rounded-full">{unreadCount} New</span>}
          </div>
          <p className="font-sans text-[15px] text-ink-2">Updates regarding your academic standing and AI model inferences.</p>
        </div>
        <button 
          onClick={markAllAsRead} disabled={unreadCount === 0}
          className="text-[13px] font-sans font-medium text-ink-3 hover:text-ink transition-colors disabled:opacity-50 flex items-center gap-2 cursor-pointer"
        >
          <CheckCircle2 className="w-4 h-4" /> Mark all as read
        </button>
      </div>

      <div className="editorial-card overflow-hidden bg-surface">
        <AnimatePresence mode="popLayout">
          {alerts.length > 0 ? (
            alerts.map((alert) => (
              <motion.div 
                key={alert.id} layout initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}
                className={`p-6 border-b border-rule last:border-b-0 flex gap-4 transition-colors ${!alert.read ? 'bg-rule/5' : ''}`}
              >
                <div className="mt-1">
                  {alert.type === 'AI' ? <BrainCircuit className="w-5 h-5 text-ai" /> :
                   alert.type === 'WARNING' ? <Activity className="w-5 h-5 text-warn" /> :
                   <Info className="w-5 h-5 text-info" />}
                </div>

                <div className="flex-1">
                  <div className="flex justify-between items-start mb-1">
                    <h3 className="font-sans text-[14px] font-semibold text-ink">{alert.title}</h3>
                    <span className="font-mono text-[11px] text-ink-3">{alert.time}</span>
                  </div>
                  <div className="font-sans text-[13px] text-ink-2 mb-1">{alert.message}</div>
                </div>

                <div className="flex items-start ml-4">
                  {!alert.read && (
                    <button onClick={() => markAsRead(alert.id)} className="text-ink-3 hover:text-success transition-colors p-1 cursor-pointer" title="Mark as read">
                      <Check className="w-5 h-5" />
                    </button>
                  )}
                </div>
              </motion.div>
            ))
          ) : (
            <div className="p-16 text-center">
              <p className="font-sans text-[14px] text-ink-3">You have no new notifications.</p>
            </div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}