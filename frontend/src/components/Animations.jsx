// frontend/src/components/Animations.jsx
import { useState, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { motion } from 'framer-motion';

// 1. Animated Counter (GSAP)
export function AnimatedCounter({ value, isDecimal = false, suffix = '' }) {
  const [count, setCount] = useState(0);
  const objRef = useRef({ val: 0 });

  useEffect(() => {
    let ctx = gsap.context(() => {
      gsap.to(objRef.current, {
        val: value,
        duration: 1.5,
        ease: 'expo.out',
        onUpdate: () => {
          setCount(isDecimal ? objRef.current.val.toFixed(1) : Math.round(objRef.current.val));
        }
      });
    });
    return () => ctx.revert();
  }, [value, isDecimal]);

  return <>{count}{suffix}</>;
}

// 2. Animated Bar (GSAP)
export function AnimatedBar({ value, max = 100, color, height = 6 }) {
  const barRef = useRef(null);
  const percent = Math.min((value / max) * 100, 100);
  
  // Auto-color based on document rules if no color provided
  const barColor = color ? color : 
                   percent >= 75 ? 'bg-success' : 
                   percent >= 60 ? 'bg-warn' : 'bg-accent';

  useEffect(() => {
    let ctx = gsap.context(() => {
      gsap.fromTo(barRef.current, 
        { width: '0%' }, 
        { width: `${percent}%`, duration: 0.8, ease: 'power3.out', delay: 0.2 }
      );
    });
    return () => ctx.revert();
  }, [percent]);

  return (
    <div className="w-full bg-rule rounded-full overflow-hidden" style={{ height: `${height}px` }}>
      <div ref={barRef} className={`h-full rounded-full ${barColor}`} style={{ width: '0%' }}></div>
    </div>
  );
}

// 3. Risk Badge (Framer Motion)
export function RiskBadge({ risk }) {
  const isHigh = risk === 'HIGH';
  const isMedium = risk === 'MEDIUM';
  
  // Strict semantic pairings from the dark mode design doc
  const colorClass = isHigh ? 'text-accent bg-accent-pale border-accent/20' : 
                     isMedium ? 'text-warn bg-warn-pale border-warn/20' : 
                     'text-success bg-success-pale border-success/20';
  const dot = isHigh ? '●' : isMedium ? '◐' : '○';

  return (
    <motion.span 
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 300, damping: 20 }}
      className={`font-mono text-[10px] px-2 py-1 border rounded-[3px] flex w-fit items-center gap-1.5 ${colorClass}`}
    >
      {isHigh ? (
        <motion.span 
          animate={{ scale: [1, 1.3, 1], opacity: [1, 0.5, 1] }} 
          transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
          className="w-1.5 h-1.5 rounded-full bg-accent"
        />
      ) : <span>{dot}</span>}
      {risk} RISK
    </motion.span>
  );
}