// frontend/src/pages/student/SAlerts.jsx
import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, Info, BrainCircuit, Activity, Check, Loader2 } from 'lucide-react';
import gsap from 'gsap';
import api from "../utils/api";

export default function SAlerts() {
  const containerRef = useRef(null);
  const [alerts, setAlerts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchAlerts = async () => {
      try {
        const response = await api.get('/alerts');
        // Map database alert format to UI format
        const mappedAlerts = response.data.map(alert => {
            let type = 'INFO';
            let title = 'System Notification';
            
            // Derive type and title from priority and alert_type
            if (alert.priority === 'HIGH' || alert.alert_type === 'failing_risk' || alert.alert_type === 'attendance') {
                type = 'WARNING';
                title = 'Academic Risk Detected';
            } else if (alert.message.toLowerCase().includes('plan') || alert.message.toLowerCase().includes('model')) {
                type = 'AI';
                title = 'New AI Analysis Available';
            }

            // Simple relative time (Just visual)
            const date = new Date(alert.created_at);
            const now = new Date();
            const diffMs = now - date;
            const diffDays = Math.floor(diffMs / 86400000);
            const diffHours = Math.floor(diffMs / 3600000);
            
            const timeStr = diffDays > 0 ? `${diffDays}d ago` : diffHours > 0 ? `${diffHours}h ago` : 'Just now';

            return {
                id: alert.id,
                type: type,
                title: title,
                message: alert.message,
                time: timeStr,
                read: alert.is_read
            };
        });
        
        setAlerts(mappedAlerts);
      } catch (error) {
        console.error("Failed to fetch alerts:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchAlerts();
  }, []);

  useEffect(() => {
    if (!isLoading) {
        let ctx = gsap.context(() => {
          gsap.from('.stagger-item', { y: 20, opacity: 0, duration: 0.6, stagger: 0.1, ease: 'power2.out' });
        }, containerRef);
        return () => ctx.revert();
    }
  }, [isLoading]);

  const markAsRead = async (id) => {
    // Optimistic UI update
    setAlerts(alerts.map(a => a.id === id ? { ...a, read: true } : a));
    
    try {
      await api.patch(`/alerts/${id}/read`);
    } catch (error) {
      // Revert on failure
      setAlerts(alerts.map(a => a.id === id ? { ...a, read: false } : a));
      console.error("Failed to mark read:", error);
    }
  };

  const markAllAsRead = async () => {
    // Optimistic UI update
    setAlerts(alerts.map(a => ({ ...a, read: true })));
    
    try {
      await api.patch('/alerts/read-all');
    } catch (error) {
      console.error("Failed to mark all read:", error);
    }
  };

  const unreadCount = alerts.filter(a => !a.read).length;

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center">
        <Loader2 className="w-8 h-8 text-ai animate-spin mb-4" />
        <p className="font-mono text-[12px] text-ink-3">Fetching notifications...</p>
      </div>
    );
  }

  return (
    <div className="p-10 max-w-[800px] mx-auto animate-fade-in" ref={containerRef}>
      
      <div className="stagger-item flex justify-between items-end mb-8 border-b border-rule pb-6">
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

      <div className="stagger-item editorial-card overflow-hidden bg-surface">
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
              <p className="font-sans text-[14px] text-ink-3">You have no notifications.</p>
            </div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}