// frontend/src/Login.jsx
import { useState, useEffect, useRef, memo } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float } from '@react-three/drei';
import gsap from 'gsap';
import { motion } from 'framer-motion';

// --- 3D BACKGROUND COMPONENT ---
function AbstractGeometry() {
  const meshRef = useRef();

  useFrame((_state, delta) => {
    if (meshRef.current) {
      meshRef.current.rotation.x += delta * 0.15;
      meshRef.current.rotation.y += delta * 0.2;
    }
  });

  return (
    <Float speed={2} rotationIntensity={0.5} floatIntensity={1}>
      <mesh ref={meshRef} scale={1.5}>
        <icosahedronGeometry args={[2, 0]} />
        <meshBasicMaterial color="#8a8780" wireframe={true} transparent opacity={0.15} />
      </mesh>
    </Float>
  );
}

// Memoised so the WebGL context is never destroyed when the parent Login
// re-renders from state changes (typing identifier/password, error messages).
const SceneBackground = memo(function SceneBackground() {
  return (
    <div className="absolute inset-0 z-0 pointer-events-none">
      <Canvas camera={{ position: [0, 0, 5], fov: 45 }}>
        <AbstractGeometry />
      </Canvas>
    </div>
  );
});

const THEMES = [
  { id: 'theme-editorial-light', label: 'Paper' },
  { id: 'theme-editorial-dark', label: 'Terminal' },
  { id: 'theme-classic-light', label: 'Classic Light' },
  { id: 'theme-classic-dark', label: 'Classic Dark' }
];

export default function Login() {
  const containerRef = useRef(null);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const [currentThemeIndex, setCurrentThemeIndex] = useState(0);

  // ANIMATION: gsap — Every page load stagger reveal
  useEffect(() => {
    let ctx = gsap.context(() => {
      gsap.from('.stagger-item', {
        y: 20,
        opacity: 0,
        duration: 0.8,
        stagger: 0.1,
        ease: 'power3.out',
        delay: 0.2
      });
    }, containerRef);
    return () => ctx.revert();
  }, []);

  // Check local storage for saved theme preferences on load
  useEffect(() => {
    const savedTheme = localStorage.getItem('theme') || 'theme-editorial-light';
    const index = THEMES.findIndex(t => t.id === savedTheme);
    if (index !== -1) {
      setCurrentThemeIndex(index);
      document.documentElement.className = savedTheme;
    }
  }, []);

  // Function to cycle through color themes
  const cycleTheme = () => {
    const nextIndex = (currentThemeIndex + 1) % THEMES.length;
    const nextTheme = THEMES[nextIndex].id;
    setCurrentThemeIndex(nextIndex);
    document.documentElement.className = nextTheme;
    localStorage.setItem('theme', nextTheme);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError(''); // Clear any previous errors
    setLoading(true); // Trigger the "Processing..." button state

    // --- SECURE REAL BACKEND LOGIC ---
    try {
      // 1. Send the credentials to the FastAPI backend
      const response = await axios.post(`${import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'}/auth/login`, {
        identifier,
        password
      });

      // 2. Extract the secure token and the user's details from the Python response
      const { access_token, user } = response.data;

      // 3. Save the token to the browser. This keeps the user logged in even if they refresh the page.
      localStorage.setItem('token', access_token);
      localStorage.setItem('user', JSON.stringify(user));

      // 4. --- ROLE-BASED ROUTING (RBAC) ---
      // Look at the 'role' the backend assigned to this user and send them to the correct URL.
      if (user.role === 'admin') {
        // Master Key access -> Send to Admin Dashboard
        navigate('/admin-dashboard');
      } else if (user.role === 'teacher') {
        // Professor access -> Send to Teacher view
        navigate('/teacher-dashboard');
      } else {
        // Student access -> Send to Student view
        navigate('/s/dashboard');
      }

    } catch (err) {
      // If the backend returns a 401 Unauthorized, catch it here and show an error.
      console.error("Login failed:", err);
      setError('Unauthorized access. Verify credentials.');
    } finally {
      // Stop the loading animation regardless of success or failure
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between p-6 md:p-12 relative overflow-hidden bg-bg" ref={containerRef}>

      {/* 3D Canvas Background — stable across parent re-renders */}
      <SceneBackground />

      <div className="relative z-10 flex flex-col justify-between h-full min-h-[calc(100vh-6rem)] max-w-[1000px] mx-auto w-full">

        <header className="stagger-item flex justify-between items-baseline border-b border-rule pb-4 mb-16">
          <div className="meta-label text-accent">01 // Access Protocol</div>
          <button onClick={cycleTheme} className="meta-label hover:text-ink transition-colors cursor-pointer select-none">
            Theme: [{THEMES[currentThemeIndex].label}]
          </button>
        </header>

        <main className="flex-1 grid grid-cols-1 md:grid-cols-[1fr_400px] gap-12 lg:gap-24 items-center">
          <div className="border-l border-rule pl-6 py-4 stagger-item">
            <h1 className="font-serif text-[48px] md:text-[64px] leading-[1.05] text-ink mb-6 font-normal">
              Academic<br />Intelligence<br /><span className="italic text-ink-2">System.</span>
            </h1>
            <p className="font-sans text-[15px] text-ink-2 leading-relaxed max-w-sm mb-8">
              Predictive analytics and risk assessment modelling for the Bachelor of Computer Applications (BCA) department.
            </p>

            <div className="flex gap-3">
              <span className="font-mono text-[10px] px-2 py-1 rounded-[2px] border flex items-center gap-1.5" style={{ backgroundColor: 'rgba(90, 58, 138, 0.1)', borderColor: 'rgba(90, 58, 138, 0.2)', color: 'var(--ai, #5a3a8a)' }}>
                <motion.span animate={{ opacity: [1, 0.4, 1] }} transition={{ repeat: Infinity, duration: 1.5 }} className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--ai, #5a3a8a)' }} />
                AI Core Active
              </span>
              <span className="font-mono text-[10px] px-2 py-1 rounded-[2px] border flex items-center gap-1.5" style={{ backgroundColor: 'rgba(200, 80, 10, 0.1)', borderColor: 'rgba(200, 80, 10, 0.2)', color: 'var(--accent)' }}>
                <span className="w-1.5 h-1.5 rounded-full bg-accent" />
                Risk Detection
              </span>
            </div>
          </div>

          <div className="editorial-card p-8 bg-surface shadow-lg">
            <div className="border-b border-rule pb-4 mb-6">
              <h2 className="font-serif text-[24px] text-ink">Authentication</h2>
            </div>

            {error && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="border-l-[3px] border-warn p-3 mb-6" style={{ backgroundColor: 'rgba(160, 96, 16, 0.1)' }}>
                <p className="font-sans text-[13px] text-ink m-0">{error}</p>
              </motion.div>
            )}

            <form onSubmit={handleLogin} className="space-y-6">
              <div className="flex flex-col gap-2">
                <label className="font-sans text-[12px] font-semibold tracking-[0.04em] uppercase text-ink-2">Identifier</label>
                <input type="text" value={identifier} onChange={(e) => setIdentifier(e.target.value)} className="input-mock h-[44px] px-3 font-mono text-[13px] w-full" placeholder="ID / Email" required />
              </div>

              <div className="flex flex-col gap-2">
                <label className="font-sans text-[12px] font-semibold tracking-[0.04em] uppercase text-ink-2">Passkey</label>
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="input-mock h-[44px] px-3 font-sans text-[14px] tracking-widest w-full" placeholder="••••••••" required />
              </div>

              <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} type="submit" disabled={loading} className="w-full h-[48px] mt-4 bg-ink text-bg font-sans text-[13px] font-semibold tracking-wide hover:opacity-90 transition-opacity disabled:opacity-50 rounded-[4px] cursor-pointer">
                {loading ? 'Processing...' : 'Initialize Session'}
              </motion.button>
            </form>
          </div>
        </main>

        <footer className="stagger-item border-t border-rule pt-4 mt-16 flex justify-between">
          <span className="meta-label">BCA Final Year Project</span>
          <span className="meta-label text-accent">Academic Intelligence System</span>
        </footer>
      </div>
    </div>
  );
}
