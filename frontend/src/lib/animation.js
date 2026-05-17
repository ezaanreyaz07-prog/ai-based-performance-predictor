// frontend/src/lib/animations.js
import gsap from 'gsap';
import * as animejs from 'animejs';
const anime = animejs.default || animejs;

// ANIMATION: gsap — Stagger reveal on all .reveal-item children
export const pageReveal = (containerRef) => {
  let ctx = gsap.context(() => {
    gsap.from('.reveal-item', {
      y: 20,
      opacity: 0,
      duration: 0.6,
      stagger: 0.08,
      ease: 'power2.out'
    });
  }, containerRef);
  return ctx;
};

// ANIMATION: animejs — Metric counter
export const countUp = (elementRef, targetValue, duration = 1200, decimals = 0) => {
  const obj = { val: 0 };
  return anime({
    targets: obj,
    val: targetValue,
    round: decimals === 0 ? 1 : 10 ** decimals,
    duration: duration,
    easing: 'easeOutExpo',
    update: () => {
      if (elementRef.current) {
        elementRef.current.innerHTML = decimals ? (obj.val).toFixed(decimals) : Math.round(obj.val);
      }
    }
  });
};

// ANIMATION: animejs — Bar fill
export const fillBar = (elementRef, targetPercent, delay = 0) => {
  return anime({
    targets: elementRef.current,
    width: ['0%', `${targetPercent}%`],
    duration: 800,
    easing: 'easeOutCubic',
    delay: delay
  });
};

// ANIMATION: animejs — Stagger bars for XAI Chart
export const staggerBars = (containerRef) => {
  return anime({
    targets: containerRef.current.querySelectorAll('.bar'),
    width: (el) => [`0%`, el.dataset.width],
    duration: 600,
    delay: anime.stagger(120),
    easing: 'easeOutCubic'
  });
};

// ANIMATION: gsap — 4-step prediction reveal sequence
export const predictionTimeline = (refs) => {
  const { gradeRef, confidenceRef, riskRef, planRef } = refs;
  const tl = gsap.timeline();
  
  tl.from(gradeRef.current, { scale: 0.3, opacity: 0, duration: 0.8, ease: "elastic.out(1, 0.5)" }, 0)
    .fromTo(confidenceRef.current, { width: "0%" }, { width: confidenceRef.current.dataset.width, duration: 0.8, ease: "power3.out" }, 0.4)
    .from(riskRef.current, { opacity: 0, scale: 0.8, duration: 0.4 }, 0.8)
    .to(riskRef.current, { scale: 1.05, duration: 0.15, yoyo: true, repeat: 1 }, 1.0)
    .from(planRef.current.children, { x: 20, opacity: 0, duration: 0.4, stagger: 0.1, ease: "power2.out" }, 1.2);
    
  return tl;
};