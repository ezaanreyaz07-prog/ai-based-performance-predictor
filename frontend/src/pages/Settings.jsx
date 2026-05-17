// frontend/src/pages/Settings.jsx
import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Save, User, Lock, Mail, Building2, BellRing, CheckCircle2, AlertCircle } from 'lucide-react';
import api from '../utils/api';

export default function Settings() {
  const [activeTab, setActiveTab] = useState('profile');
  const [userData, setUserData] = useState({ full_name: '', department: '', identifier: '', role: '' });
  const [passwords, setPasswords] = useState({ old: '', new: '', confirm: '' });
  const [message, setMessage] = useState(null);

  useEffect(() => {
    const savedUser = JSON.parse(localStorage.getItem('user') || '{}');
    setUserData({
      full_name: savedUser.full_name || 'System User',
      department: savedUser.department || 'N/A',
      identifier: savedUser.identifier || 'N/A',
      role: savedUser.role || 'user'
    });
  }, []);

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (passwords.new !== passwords.confirm) {
      setMessage({ type: 'error', text: 'New passwords do not match.' });
      return;
    }
    try {
      await api.post('/auth/change-password', {
        identifier: userData.identifier,
        old_password: passwords.old,
        new_password: passwords.new
      });
      setMessage({ type: 'success', text: 'Password successfully updated.' });
      setPasswords({ old: '', new: '', confirm: '' });
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.detail || 'Failed to update password.' });
    }
  };

  const containerVars = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.1 } } };
  const itemVars = { hidden: { opacity: 0, y: 15 }, show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: "easeOut" } } };

  return (
    <div className="p-10 max-w-[900px] mx-auto animate-fade-in">
      <div className="flex justify-between items-end mb-8 border-b border-rule pb-6">
        <div>
          <h1 className="font-serif text-[36px] text-ink mb-2">System Preferences</h1>
          <p className="font-sans text-[15px] text-ink-2">Manage your academic profile and security settings.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-10">
        <aside>
          <nav className="flex flex-col gap-2">
            {[
              { id: 'profile', label: 'Profile Identity', icon: User },
              { id: 'security', label: 'Access & Security', icon: Lock },
              { id: 'notifications', label: 'Alert Preferences', icon: BellRing }
            ].map((tab) => (
              <button
                key={tab.id} onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-3 px-4 py-3 rounded-[6px] font-sans text-[13px] font-medium transition-colors text-left cursor-pointer ${
                  activeTab === tab.id ? 'bg-surface border border-rule text-ink' : 'text-ink-3 hover:text-ink hover:bg-surface/50 border border-transparent'
                }`}
              >
                <tab.icon className="w-4 h-4" /> {tab.label}
              </button>
            ))}
          </nav>
        </aside>

        <motion.div key={activeTab} variants={containerVars} initial="hidden" animate="show" className="flex flex-col gap-6">
          {activeTab === 'profile' && (
            <motion.div variants={itemVars} className="editorial-card p-8">
              <div className="meta-label mb-6 border-b border-rule pb-4">Academic Record</div>
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <label className="meta-label block mb-2 text-ink">Full Name</label>
                    <div className="relative">
                      <User className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
                      <input type="text" value={userData.full_name} className="input-mock w-full h-[44px] pl-10 pr-4" readOnly />
                    </div>
                  </div>
                  <div>
                    <label className="meta-label block mb-2 text-ink">Department</label>
                    <div className="relative">
                      <Building2 className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
                      <input type="text" value={userData.department} className="input-mock w-full h-[44px] pl-10 pr-4" readOnly />
                    </div>
                  </div>
                </div>
                <div>
                  <label className="meta-label block mb-2 text-ink">Institutional ID / Email</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
                    <input type="text" value={userData.identifier} className="input-mock w-full h-[44px] pl-10 pr-4 font-mono text-[13px]" readOnly />
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'security' && (
            <motion.div variants={itemVars} className="editorial-card p-8">
              <div className="meta-label mb-6 border-b border-rule pb-4 text-warn">Authentication Protocols</div>
              
              {message && (
                <div className={`p-4 mb-6 rounded-lg flex items-center gap-2 text-sm ${message.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                  {message.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                  {message.text}
                </div>
              )}

              <form onSubmit={handlePasswordChange}>
                <div className="space-y-6">
                  <div>
                    <label className="meta-label block mb-2 text-ink">Current Passkey</label>
                    <input type="password" required value={passwords.old} onChange={e => setPasswords({...passwords, old: e.target.value})} className="input-mock w-full h-[44px] px-4 font-sans tracking-widest max-w-[400px]" />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-[800px]">
                    <div>
                      <label className="meta-label block mb-2 text-ink">New Passkey</label>
                      <input type="password" required minLength="6" value={passwords.new} onChange={e => setPasswords({...passwords, new: e.target.value})} className="input-mock w-full h-[44px] px-4 font-sans tracking-widest" />
                    </div>
                    <div>
                      <label className="meta-label block mb-2 text-ink">Confirm Passkey</label>
                      <input type="password" required minLength="6" value={passwords.confirm} onChange={e => setPasswords({...passwords, confirm: e.target.value})} className="input-mock w-full h-[44px] px-4 font-sans tracking-widest" />
                    </div>
                  </div>
                </div>
                <div className="mt-8 pt-6 border-t border-rule flex justify-end">
                  <button type="submit" className="px-6 py-2.5 bg-warn-pale text-warn border border-warn/20 font-sans text-[13px] font-semibold rounded-[4px] hover:bg-warn hover:text-bg transition-colors flex items-center gap-2 cursor-pointer">
                    <Lock className="w-4 h-4" /> Update Security Protocol
                  </button>
                </div>
              </form>
            </motion.div>
          )}

          {activeTab === 'notifications' && (
            <motion.div variants={itemVars} className="editorial-card p-8">
               <div className="meta-label mb-6 border-b border-rule pb-4">Alert Configurations</div>
               <p className="font-sans text-[14px] text-ink-3">Notification toggles will be implemented in future builds.</p>
            </motion.div>
          )}
        </motion.div>
      </div>
    </div>
  );
}