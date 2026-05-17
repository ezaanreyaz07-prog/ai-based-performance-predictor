// frontend/src/components/PageTransition.jsx
import { motion } from 'framer-motion';

// ANIMATION: framer-motion — Page route transitions (fade + slide)
export default function PageTransition({ children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      className="min-h-full"
    >
      {children}
    </motion.div>
  );
}