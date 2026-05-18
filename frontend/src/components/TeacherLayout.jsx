// frontend/src/components/TeacherLayout.jsx
import { useState, useEffect } from 'react';
import { Outlet, useNavigate, useLocation, Link } from 'react-router-dom';
import { LayoutDashboard, Users, FileEdit, Bell, Settings as SettingsIcon, LogOut } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLenis } from '../lib/lenis';

export default function TeacherLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState(null);

  useLenis();

  // Listen for local storage updates to refresh the header name automatically
  useEffect(() => {
    const fetchUser = () => {
      const userData = localStorage.getItem('user');
      if (!userData) navigate('/login');
      else setUser(JSON.parse(userData));
    };
    
    fetchUser();
    window.addEventListener('storage', fetchUser);
    return () => window.removeEventListener('storage', fetchUser);
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  const navItems = [
    { path: '/teacher-dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { path: '/teacher-dashboard/students', icon: Users, label: 'Students' },
    // THE FIX: Updated the path to match App.jsx
    { path: '/teacher-dashboard/enter-marks', icon: FileEdit, label: 'Enter Marks' },
  ];

  return (
    <div className="flex min-h-screen bg-bg text-ink">
      
      {/* Sidebar */}
      <aside className="w-[60px] border-r border-rule flex flex-col items-center py-6 bg-surface z-50 shrink-0 sticky top-0 h-screen">
        <div className="font-serif text-xl text-ink font-bold mb-8">E.</div>
        
        <nav className="flex flex-col gap-6 flex-1 relative w-full items-center">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path || (location.pathname === '/teacher-dashboard/' && item.path === '/teacher-dashboard');
            const Icon = item.icon;
            return (
              <Link key={item.path} to={item.path} className={`relative p-2 transition-colors z-10 ${isActive ? 'text-accent' : 'text-ink-3 hover:text-ink'}`} title={item.label}>
                <Icon className="w-5 h-5 relative z-10" />
                {isActive && (
                  <motion.div 
                    layoutId="activeNavIndicator" 
                    className="absolute inset-0 bg-rule rounded-[4px] border border-rule z-0"
                    transition={{ type: "spring", stiffness: 300, damping: 30 }}
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Bottom Actions (Alerts, SETTINGS, Logout) */}
        <div className="flex flex-col gap-6 items-center">
          <Link to="/teacher-dashboard/alerts" className={`relative p-2 transition-colors z-10 ${location.pathname.includes('alerts') ? 'text-accent' : 'text-ink-3 hover:text-ink'}`} title="Alerts">
            <Bell className="w-5 h-5 relative z-10" />
            <span className="absolute top-2 right-2 w-2 h-2 bg-accent rounded-full z-20"></span>
            {location.pathname.includes('alerts') && (
               <motion.div layoutId="teacherBottomIndicator" className="absolute inset-0 bg-rule rounded-[4px] border border-rule z-0" transition={{ type: "spring", stiffness: 300, damping: 30 }} />
            )}
          </Link>

          <Link to="/teacher-dashboard/settings" className={`relative p-2 transition-colors z-10 ${location.pathname.includes('settings') ? 'text-accent' : 'text-ink-3 hover:text-ink'}`} title="Settings">
             <SettingsIcon className="w-5 h-5 relative z-10" />
             {location.pathname.includes('settings') && (
               <motion.div layoutId="teacherBottomIndicator" className="absolute inset-0 bg-rule rounded-[4px] border border-rule z-0" transition={{ type: "spring", stiffness: 300, damping: 30 }} />
             )}
          </Link>

          <button onClick={handleLogout} className="p-2 text-ink-3 hover:text-warn transition-colors" title="Logout">
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="h-[50px] border-b border-rule bg-surface flex items-center justify-between px-8 sticky top-0 z-40">
          <div className="meta-label">Department Overview</div>
          <div className="meta-label flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-success"></span>
            {user ? `${user.full_name} · ${user.department || 'Faculty'}` : 'Loading...'}
          </div>
        </header>

        <div className="flex-1">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}