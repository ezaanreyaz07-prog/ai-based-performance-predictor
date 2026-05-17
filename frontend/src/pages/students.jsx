// frontend/src/pages/Students.jsx
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Filter, ChevronRight, UserPlus, X, Loader2, Download } from 'lucide-react';
import axios from 'axios';
import api from '../utils/api';
import { RiskBadge } from '../components/Animations';

// --- NEW: Secure Auto-Download Function ---
const downloadCredentials = (id, password, name, role) => {
  const fileContent = `=== EduPredict Secure Credentials ===\n\nName: ${name}\nRole: ${role.toUpperCase()}\nEntity ID: ${id}\nLogin Email: ${id.toLowerCase()}@university.edu\nTemporary Passkey: ${password}\n\n* Keep this file secure. The system does not store passkeys in plain text.`;
  const blob = new Blob([fileContent], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${id}_credentials.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export default function Students() {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [riskFilter, setRiskFilter] = useState('ALL');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  
  const [studentsList, setStudentsList] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [newStudent, setNewStudent] = useState({ full_name: '', enrollment_no: '' });
  const [isAdding, setIsAdding] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  const fetchStudents = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('http://127.0.0.1:8000/users/students', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const formatted = response.data.map(s => ({
        id: s.enrollment_no,
        name: s.full_name,
        dept: s.department || 'BCA',
        attendance: s.latest_attendance || 0,
        risk: s.latest_risk || 'MEDIUM',
        grade: s.latest_grade || '-'
      }));
      setStudentsList(formatted);
    } catch (error) {
      console.error("Failed to fetch students. Ensure backend route exists.", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, []);

  const handleAddStudent = async () => {
    if (!newStudent.full_name || !newStudent.enrollment_no) return;
    setIsAdding(true);
    try {
      const generatedPassword = `Pass@${newStudent.enrollment_no}`;
      const payload = {
        email: `${newStudent.enrollment_no.toLowerCase()}@university.edu`,
        password: generatedPassword,
        full_name: newStudent.full_name,
        role: "student",
        enrollment_no: newStudent.enrollment_no,
        department: "BCA"
      };
      
      await axios.post('http://127.0.0.1:8000/auth/register', payload);
      
      // --- TRIGGER AUTO-DOWNLOAD ---
      downloadCredentials(newStudent.enrollment_no, generatedPassword, newStudent.full_name, 'student');
      
      await fetchStudents();
      setIsAddModalOpen(false);
      setNewStudent({ full_name: '', enrollment_no: '' });
    } catch (error) {
      console.error("Failed to add student:", error);
      alert(error.response?.data?.detail || "Failed to add student.");
    } finally {
      setIsAdding(false);
    }
  };

  const handleDownloadReport = async () => {
    setIsDownloading(true);
    try {
      const response = await api.get('/users/download-report', { responseType: 'blob' });
      const url = URL.createObjectURL(response.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `students_report_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to download report:', err);
      alert('Could not download report. Please try again.');
    } finally {
      setIsDownloading(false);
    }
  };

  const filteredStudents = studentsList.filter(student => {
    const matchesSearch = student.name.toLowerCase().includes(searchTerm.toLowerCase()) || student.id.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRisk = riskFilter === 'ALL' || student.risk === riskFilter;
    return matchesSearch && matchesRisk;
  });

  return (
    <div className="p-10 max-w-[1200px] mx-auto relative min-h-[80vh] animate-fade-in">
      
      {/* HEADER */}
      <div className="flex justify-between items-end mb-8 border-b border-rule pb-6">
        <div>
          <h1 className="font-serif text-[36px] text-ink mb-2">Student Directory</h1>
          <p className="font-sans text-[15px] text-ink-2">Manage cohort records and individual performance tracking.</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleDownloadReport}
            disabled={isDownloading}
            className="h-[44px] px-5 border border-rule font-sans text-[13px] text-ink-2 rounded-[6px] flex items-center gap-2 hover:border-ink hover:text-ink transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isDownloading
              ? <><Loader2 className="w-4 h-4 animate-spin" /> Generating...</>
              : <><Download className="w-4 h-4" /> Download Report</>
            }
          </button>
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="h-[44px] px-6 bg-accent text-white font-sans text-[13px] font-semibold rounded-[6px] flex items-center gap-2 hover:bg-orange-700 transition-colors cursor-pointer relative z-20"
          >
            <UserPlus className="w-4 h-4" /> Add Student
          </button>
        </div>
      </div>

      {/* FILTERS */}
      <div className="editorial-card p-4 mb-8 flex gap-4 items-center bg-surface relative z-10">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
          <input 
            type="text" 
            placeholder="Search by Name or ID..." 
            value={searchTerm} 
            onChange={(e) => setSearchTerm(e.target.value)} 
            className="input-mock h-[40px] pl-10 pr-4 text-[13px] w-full" 
          />
        </div>
        <div className="flex gap-2 items-center border-l border-rule pl-4">
          <Filter className="w-4 h-4 text-ink-3 mr-2" />
          {['ALL', 'HIGH', 'MEDIUM', 'LOW'].map((filter) => (
            <button
              key={filter} 
              onClick={() => setRiskFilter(filter)}
              className={`px-4 py-1.5 rounded-[4px] font-mono text-[10px] tracking-widest transition-all cursor-pointer ${
                riskFilter === filter 
                ? 'bg-accent-pale text-accent border-accent/20 border' 
                : 'text-ink-3 hover:text-ink border border-transparent'
              }`}
            >
              {filter}
            </button>
          ))}
        </div>
      </div>

      {/* TABLE */}
      <div className="editorial-card overflow-hidden bg-surface relative z-10">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-bg">
              <th className="meta-label p-4 border-b border-rule">Enrollment ID</th>
              <th className="meta-label p-4 border-b border-rule">Full Name</th>
              <th className="meta-label p-4 border-b border-rule">Risk Status</th>
              <th className="meta-label p-4 border-b border-rule">Attendance</th>
              <th className="meta-label p-4 border-b border-rule">AI Grade</th>
              <th className="meta-label p-4 border-b border-rule text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {isLoading ? (
              <tr><td colSpan="6" className="p-8 text-center text-ink-3"><Loader2 className="w-6 h-6 animate-spin mx-auto"/></td></tr>
            ) : filteredStudents.length > 0 ? (
              filteredStudents.map((student) => (
                <tr 
                  key={student.id} 
                  className="hover:bg-rule/5 transition-colors group cursor-pointer"
                  onClick={() => navigate(`/teacher-dashboard/students/${student.id}`)}
                >
                  <td className="p-4 font-mono text-[13px] text-ink-2">{student.id}</td>
                  <td className="p-4 font-sans text-[14px] text-ink font-medium">{student.name}</td>
                  <td className="p-4"><RiskBadge risk={student.risk} /></td>
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-16 h-1 bg-rule rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${student.attendance < 75 ? 'bg-accent' : 'bg-success'}`} style={{ width: `${student.attendance}%` }}></div>
                      </div>
                      <span className={`font-mono text-[12px] ${student.attendance < 75 ? 'text-accent' : 'text-ink-2'}`}>{student.attendance}%</span>
                    </div>
                  </td>
                  <td className="p-4"><span className="font-mono text-[12px] px-2 py-0.5 rounded-[3px] bg-info-pale text-info border border-info/20 font-medium">{student.grade}</span></td>
                  <td className="p-4 text-right"><button className="p-2 text-ink-3 group-hover:text-accent transition-colors cursor-pointer"><ChevronRight className="w-4 h-4" /></button></td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="6" className="p-8 text-center text-ink-3 font-sans text-[14px]">
                  No students found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* MODAL */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-bg/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="editorial-card w-full max-w-[500px] p-8 relative shadow-2xl animate-fade-in">
            <button 
              onClick={() => setIsAddModalOpen(false)} 
              className="absolute top-4 right-4 text-ink-3 hover:text-ink cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <h2 className="font-serif text-[24px] text-ink mb-6 border-b border-rule pb-4">Register New Entity</h2>
            <div className="space-y-4 mb-8">
              <div>
                <label className="meta-label block mb-2 text-ink">Full Name</label>
                <input 
                  type="text" 
                  value={newStudent.full_name}
                  onChange={(e) => setNewStudent({...newStudent, full_name: e.target.value})}
                  className="input-mock w-full h-[40px] px-3" 
                  placeholder="e.g. John Doe" 
                />
              </div>
              <div>
                <label className="meta-label block mb-2 text-ink">Enrollment ID</label>
                <input 
                  type="text" 
                  value={newStudent.enrollment_no}
                  onChange={(e) => setNewStudent({...newStudent, enrollment_no: e.target.value.toUpperCase()})}
                  className="input-mock w-full h-[40px] px-3 font-mono" 
                  placeholder="e.g. CS2024..." 
                />
              </div>
            </div>
            <div className="flex justify-end gap-3">
              <button 
                onClick={() => setIsAddModalOpen(false)} 
                className="px-4 py-2 font-sans text-[13px] text-ink-3 hover:text-ink cursor-pointer"
              >
                Cancel
              </button>
              <button 
                onClick={handleAddStudent} 
                disabled={isAdding}
                className="px-6 py-2 bg-ink text-bg font-sans text-[13px] font-semibold rounded-[4px] hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
              >
                {isAdding ? 'Ingesting...' : 'Ingest Record'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}