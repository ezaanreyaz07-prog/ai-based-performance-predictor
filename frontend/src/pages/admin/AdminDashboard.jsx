// frontend/src/pages/admin/AdminDashboard.jsx
import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Users, UserPlus, Shield, CheckCircle2, Search,
  Loader2, Upload, Download, AlertTriangle, FileText, X
} from 'lucide-react';
import gsap from 'gsap';
import api from '../../utils/api';

// ── Helpers ────────────────────────────────────────────────────────────────

const generateRandomPassword = (length = 10) => {
  const charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%&*";
  let password = "";
  for (let i = 0; i < length; i++) password += charset[Math.floor(Math.random() * charset.length)];
  return password;
};

const downloadCredentials = (id, password, name, role, email) => {
  const content = `=== EduPredict Secure Credentials ===\n\nName: ${name}\nRole: ${role.toUpperCase()}\nEntity ID: ${id}\nLogin Email: ${email}\nTemporary Passkey: ${password}\n\n* Keep this file secure. The system does not store passkeys in plain text.`;
  const blob = new Blob([content], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `${id}_credentials.txt`;
  document.body.appendChild(a); a.click();
  document.body.removeChild(a); URL.revokeObjectURL(url);
};

function parseCSVText(text) {
  const lines = text.trim().split('\n').filter(l => l.trim());
  if (lines.length < 2) return [];
  const headers = lines[0].split(',').map(h => h.trim().replace(/\r/g, ''));
  return lines.slice(1).map(line => {
    const values = line.split(',').map(v => v.trim().replace(/\r/g, ''));
    return Object.fromEntries(headers.map((h, i) => [h, values[i] ?? '']));
  });
}

const BULK_INIT = { file: null, loading: false, rows: [], blobUrl: null, error: null };

// ── Component ──────────────────────────────────────────────────────────────

export default function AdminDashboard() {
  const containerRef = useRef(null);
  const studentFileRef = useRef(null);
  const teacherFileRef = useRef(null);

  const [activeTab, setActiveTab] = useState('directory');

  // Directory state
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Single-admit state
  const [formData, setFormData] = useState({ name: '', role: 'teacher', department: 'BCA', email: '' });
  const [successMessage, setSuccessMessage] = useState('');

  // Bulk admit state
  const [studentBulk, setStudentBulk] = useState(BULK_INIT);
  const [teacherBulk, setTeacherBulk] = useState(BULK_INIT);

  const updateStudentBulk = (patch) => setStudentBulk(prev => ({ ...prev, ...patch }));
  const updateTeacherBulk = (patch) => setTeacherBulk(prev => ({ ...prev, ...patch }));

  // ── Data fetching ────────────────────────────────────────────────────────

  const fetchAllUsers = async () => {
    setIsLoading(true);
    try {
      const res = await api.get('/users/all');
      setUsers(res.data);
    } catch (err) {
      console.error("Failed to fetch directory:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'directory') fetchAllUsers();
  }, [activeTab]);

  useEffect(() => {
    let ctx = gsap.context(() => {
      gsap.from('.stagger-item', { y: 20, opacity: 0, duration: 0.6, stagger: 0.1, ease: 'power2.out' });
    }, containerRef);
    return () => ctx.revert();
  }, [activeTab]);

  // ── Single admit ─────────────────────────────────────────────────────────

  const handleAdmitUser = async (e) => {
    e.preventDefault();
    let newId = '';
    let finalEmail = '';
    if (formData.role === 'student') {
      newId = `BCA${new Date().getFullYear()}${Math.floor(Math.random() * 1000)}`;
      finalEmail = `${newId.toLowerCase()}@university.edu`;
    } else {
      newId = formData.name.split(' ')[0].toLowerCase();
      finalEmail = `${newId}@edupredict.com`;
    }
    const defaultPassword = generateRandomPassword(10);
    try {
      await api.post('/auth/register', {
        email: finalEmail, password: defaultPassword,
        full_name: formData.name, role: formData.role,
        enrollment_no: newId, department: formData.department
      });
      downloadCredentials(newId, defaultPassword, formData.name, formData.role, finalEmail);
      setSuccessMessage(`Success! User created. ID: ${newId} | Credentials Downloaded.`);
      setFormData({ name: '', role: 'student', department: 'BCA', email: '' });
      setTimeout(() => setSuccessMessage(''), 8000);
      fetchAllUsers();
    } catch (err) {
      console.error("Failed to admit user:", err);
      alert(err.response?.data?.detail || "Database error: Could not admit user.");
    }
  };

  // ── Bulk admit ───────────────────────────────────────────────────────────

  const downloadTemplate = async (type) => {
    try {
      const res = await api.get(`/admin/template/${type}s`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${type}_bulk_template.csv`;
      document.body.appendChild(a); a.click();
      document.body.removeChild(a); URL.revokeObjectURL(url);
    } catch (err) {
      alert('Could not download template.');
    }
  };

  const handleBulkAdmit = async (type) => {
    const isStudent = type === 'student';
    const bulk     = isStudent ? studentBulk : teacherBulk;
    const update   = isStudent ? updateStudentBulk : updateTeacherBulk;

    if (!bulk.file) return;

    update({ loading: true, rows: [], blobUrl: null, error: null });

    const formPayload = new FormData();
    formPayload.append('file', bulk.file);

    try {
      const endpoint = isStudent ? '/admin/bulk-admit-students' : '/admin/bulk-admit-teachers';
      const res = await api.post(endpoint, formPayload, { responseType: 'blob' });

      const text = await res.data.text();
      const rows = parseCSVText(text);
      const blobUrl = URL.createObjectURL(res.data);
      update({ loading: false, rows, blobUrl });
    } catch (err) {
      update({ loading: false, error: 'Upload failed. Check your CSV format and try again.' });
    }
  };

  const resetBulk = (type) => {
    if (type === 'student') {
      setStudentBulk(BULK_INIT);
      if (studentFileRef.current) studentFileRef.current.value = '';
    } else {
      setTeacherBulk(BULK_INIT);
      if (teacherFileRef.current) teacherFileRef.current.value = '';
    }
  };

  // ── Shared sub-component for one bulk panel ──────────────────────────────

  const BulkPanel = ({ type, bulk, update, fileRef }) => {
    const isStudent = type === 'student';
    const label     = isStudent ? 'Students' : 'Teachers';
    const columns   = isStudent
      ? ['name', 'enrollment_number', 'email', 'status']
      : ['name', 'email', 'status'];

    const successCount = bulk.rows.filter(r => r.status === 'Success').length;
    const failCount    = bulk.rows.filter(r => r.status !== 'Success' && r.status).length;

    return (
      <div className="editorial-card p-8 flex flex-col gap-6">
        {/* Panel header */}
        <div className="flex items-center gap-3 border-b border-rule pb-4">
          <Users className="w-5 h-5 text-ai" />
          <h2 className="font-serif text-[22px] text-ink">Bulk Admit {label}</h2>
        </div>

        {/* Step 1 — Download template */}
        <div className="flex flex-col gap-2">
          <p className="meta-label">Step 1 — Download Template</p>
          <button
            onClick={() => downloadTemplate(type)}
            className="flex items-center gap-2 w-fit h-[38px] px-4 border border-rule rounded-[4px] font-sans text-[13px] text-ink-2 hover:border-ink hover:text-ink transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download {label} CSV Template
          </button>
        </div>

        {/* Step 2 — Upload file */}
        <div className="flex flex-col gap-2">
          <p className="meta-label">Step 2 — Upload Filled CSV</p>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 h-[38px] px-4 border border-rule rounded-[4px] font-sans text-[13px] text-ink-2 hover:border-ink hover:text-ink transition-colors cursor-pointer">
              <FileText className="w-4 h-4" />
              {bulk.file ? bulk.file.name : 'Choose CSV file...'}
              <input
                ref={fileRef}
                type="file"
                accept=".csv"
                className="hidden"
                onChange={e => update({ file: e.target.files[0] || null, rows: [], blobUrl: null, error: null })}
              />
            </label>
            {bulk.file && (
              <button onClick={() => resetBulk(type)} className="text-ink-3 hover:text-ink transition-colors cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            disabled={!bulk.file || bulk.loading}
            onClick={() => handleBulkAdmit(type)}
            className="flex items-center gap-2 w-fit h-[38px] px-5 bg-ai text-white font-sans text-[13px] font-semibold rounded-[4px] hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            {bulk.loading
              ? <><Loader2 className="w-4 h-4 animate-spin" /> Processing...</>
              : <><Upload className="w-4 h-4" /> Upload &amp; Generate Passwords</>
            }
          </button>
        </div>

        {/* Error */}
        {bulk.error && (
          <div className="flex items-start gap-2 p-3 bg-danger-pale border border-danger/20 rounded-[4px]">
            <AlertTriangle className="w-4 h-4 text-danger shrink-0 mt-0.5" />
            <p className="font-sans text-[13px] text-danger">{bulk.error}</p>
          </div>
        )}

        {/* Results */}
        {bulk.rows.length > 0 && (
          <div className="flex flex-col gap-4">
            {/* Warning */}
            <div className="flex items-start gap-2 p-3 bg-warning-pale border border-warning/30 rounded-[4px]">
              <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
              <p className="font-sans text-[13px] text-warning font-medium">
                Save the credentials CSV immediately. Passwords cannot be retrieved again once this page is closed.
              </p>
            </div>

            {/* Summary */}
            <div className="flex items-center gap-4 font-mono text-[12px]">
              <span className="text-success">{successCount} admitted</span>
              {failCount > 0 && <span className="text-danger">{failCount} failed</span>}
            </div>

            {/* Table */}
            <div className="overflow-x-auto border border-rule rounded-[4px]">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-rule bg-rule/5">
                    {columns.map(col => (
                      <th key={col} className="p-3 meta-label capitalize">{col.replace(/_/g, ' ')}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {bulk.rows.map((row, i) => {
                    const ok = row.status === 'Success';
                    return (
                      <tr key={i} className={`border-b border-rule/50 ${ok ? '' : 'bg-danger-pale/30'}`}>
                        {columns.map(col => (
                          <td key={col} className={`p-3 font-sans text-[13px] ${col === 'status' ? (ok ? 'text-success' : 'text-danger') : 'text-ink'}`}>
                            {row[col] ?? '—'}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Download credentials */}
            <a
              href={bulk.blobUrl}
              download={isStudent ? 'student_credentials.csv' : 'teacher_credentials.csv'}
              className="flex items-center gap-2 w-fit h-[38px] px-5 bg-success text-white font-sans text-[13px] font-semibold rounded-[4px] hover:opacity-90 transition-opacity"
            >
              <Download className="w-4 h-4" />
              Download Credentials CSV
            </a>
          </div>
        )}
      </div>
    );
  };

  // ── Filtered users ───────────────────────────────────────────────────────

  const filteredUsers = users.filter(u =>
    u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.id.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-bg p-6 md:p-12 animate-fade-in" ref={containerRef}>
      <div className="max-w-[1200px] mx-auto">

        {/* Header */}
        <div className="stagger-item flex justify-between items-end mb-10 border-b border-rule pb-6">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <Shield className="w-8 h-8 text-ai" />
              <h1 className="font-serif text-[36px] text-ink">System Administration</h1>
            </div>
            <p className="font-sans text-[15px] text-ink-2">Manage personnel, role-based access, and department assignments.</p>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="stagger-item flex gap-4 mb-8 border-b border-rule pb-px">
          {[
            { id: 'directory', label: 'User Directory' },
            { id: 'admit',     label: 'Admit New Entity' },
            { id: 'bulk',      label: 'Bulk Admit' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`pb-3 px-2 font-sans text-[14px] font-medium border-b-2 transition-colors cursor-pointer ${
                activeTab === tab.id ? 'border-ai text-ai' : 'border-transparent text-ink-3 hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="stagger-item relative min-h-[400px]">
          <AnimatePresence mode="wait">

            {/* ── DIRECTORY TAB ── */}
            {activeTab === 'directory' && (
              <motion.div key="directory" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="editorial-card overflow-hidden">
                <div className="p-4 border-b border-rule bg-surface/50 flex justify-between items-center">
                  <div className="relative w-[300px]">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
                    <input
                      type="text"
                      placeholder="Search ID or Name..."
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      className="input-mock w-full h-[36px] pl-9 pr-4 font-sans text-[13px]"
                    />
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-rule bg-rule/5">
                        <th className="p-4 meta-label">Entity ID</th>
                        <th className="p-4 meta-label">Full Name</th>
                        <th className="p-4 meta-label">Role</th>
                        <th className="p-4 meta-label">Department</th>
                        <th className="p-4 meta-label">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {isLoading ? (
                        <tr><td colSpan="5" className="p-10 text-center text-ink-3"><Loader2 className="w-6 h-6 animate-spin mx-auto" /></td></tr>
                      ) : filteredUsers.length > 0 ? (
                        filteredUsers.map((user, idx) => (
                          <tr key={idx} className="border-b border-rule/50 hover:bg-rule/5 transition-colors">
                            <td className="p-4 font-mono text-[13px] text-ink">{user.id}</td>
                            <td className="p-4 font-sans text-[14px] font-medium text-ink">{user.name}</td>
                            <td className="p-4">
                              <span className={`font-mono text-[10px] px-2 py-1 rounded-[3px] uppercase ${user.role === 'teacher' ? 'bg-info-pale text-info border border-info/20' : 'bg-surface border border-rule text-ink-2'}`}>
                                {user.role}
                              </span>
                            </td>
                            <td className="p-4 font-sans text-[13px] text-ink-2">{user.dept}</td>
                            <td className="p-4 font-sans text-[13px] text-success flex items-center gap-1.5 mt-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-success" /> {user.status}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr><td colSpan="5" className="p-10 text-center text-ink-3 font-mono text-[12px]">No entities found in database.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            )}

            {/* ── SINGLE ADMIT TAB ── */}
            {activeTab === 'admit' && (
              <motion.div key="admit" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="grid grid-cols-1 lg:grid-cols-[2fr_1fr] gap-8">
                <div className="editorial-card p-8">
                  <div className="flex items-center gap-3 mb-6 border-b border-rule pb-4">
                    <UserPlus className="w-5 h-5 text-ai" />
                    <h2 className="font-serif text-[24px] text-ink">Entity Registration Form</h2>
                  </div>
                  {successMessage && (
                    <div className="mb-6 p-4 bg-success-pale border border-success/20 rounded-[6px] flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-success shrink-0 mt-0.5" />
                      <p className="font-mono text-[12px] text-success">{successMessage}</p>
                    </div>
                  )}
                  <form onSubmit={handleAdmitUser} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="flex flex-col gap-2">
                        <label className="meta-label">Full Legal Name</label>
                        <input type="text" required value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} className="input-mock h-[44px] px-3 font-sans text-[14px]" placeholder="e.g. John Doe" />
                      </div>
                      <div className="flex flex-col gap-2">
                        <label className="meta-label">System Role</label>
                        <select value={formData.role} onChange={e => setFormData({ ...formData, role: e.target.value })} className="input-mock h-[44px] px-3 font-sans text-[14px] bg-transparent">
                          <option value="student">Student</option>
                          <option value="teacher">Teacher / Faculty</option>
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="flex flex-col gap-2">
                        <label className="meta-label">Department / Cohort</label>
                        <select value={formData.department} onChange={e => setFormData({ ...formData, department: e.target.value })} className="input-mock h-[44px] px-3 font-sans text-[14px] bg-transparent">
                          <option value="BCA">Bachelor of Computer Applications (BCA)</option>
                          <option value="BBA">Bachelor of Business Admin (BBA)</option>
                          <option value="BTech CS">B.Tech Computer Science</option>
                        </select>
                      </div>
                    </div>
                    <div className="pt-4 border-t border-rule flex justify-end">
                      <button type="submit" className="h-[44px] px-8 bg-ai text-white font-sans text-[13px] font-semibold rounded-[4px] hover:opacity-90 transition-opacity cursor-pointer">
                        Generate Credentials &amp; Admit
                      </button>
                    </div>
                  </form>
                </div>
                <div className="editorial-card p-6 bg-surface/50 h-fit">
                  <h3 className="meta-label mb-4">Admissions Protocol</h3>
                  <ul className="space-y-4 font-sans text-[13px] text-ink-2">
                    <li className="flex gap-2"><span className="text-ai">•</span> The system will auto-generate an Entity ID upon admission.</li>
                    <li className="flex gap-2"><span className="text-ai">•</span> A highly secure, unique password will be randomly generated.</li>
                    <li className="flex gap-2"><span className="text-ai">•</span> <b>A .txt file will automatically download</b> with the user's credentials.</li>
                  </ul>
                </div>
              </motion.div>
            )}

            {/* ── BULK ADMIT TAB ── */}
            {activeTab === 'bulk' && (
              <motion.div key="bulk" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="flex flex-col gap-8">
                <BulkPanel type="student" bulk={studentBulk} update={updateStudentBulk} fileRef={studentFileRef} />
                <BulkPanel type="teacher" bulk={teacherBulk} update={updateTeacherBulk} fileRef={teacherFileRef} />
              </motion.div>
            )}

          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
