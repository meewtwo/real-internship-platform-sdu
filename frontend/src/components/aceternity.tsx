import { motion, useScroll, useSpring, useReducedMotion } from 'motion/react';
import type { CSSProperties, ReactNode } from 'react';
import { cn } from '../lib/utils';

/** Lightweight Aceternity-inspired motion primitives with reduced-motion support. */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 180, damping: 30, restDelta: 0.001 });
  return <motion.div aria-hidden className="fixed inset-x-0 top-0 z-[100] h-[3px] origin-left bg-gradient-to-r from-brand via-[#8b7cf6] to-orange" style={{ scaleX }} />;
}

export function Spotlight({ className }: { className?: string }) {
  return <div aria-hidden className={cn('hero-spotlight pointer-events-none absolute rounded-full bg-brand/35 blur-[100px]', className)} />;
}

export function Reveal({ children, className, delay = 0, y = 24 }: { children: ReactNode; className?: string; delay?: number; y?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.div className={className} initial={reduce ? false : { opacity: 0, y }} whileInView={reduce ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.14 }} transition={{ duration: 0.65, delay, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </motion.div>
  );
}

export function BorderBeam({ className, style }: { className?: string; style?: CSSProperties }) {
  return <span aria-hidden className={cn('border-beam pointer-events-none absolute inset-0 rounded-[inherit]', className)} style={style} />;
}

export function FloatingCard({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.div className={className} initial={reduce ? false : { opacity: 0, scale: 0.9, y: 18 }} animate={reduce ? undefined : { opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.65, delay, ease: [0.22, 1, 0.36, 1] }}>
      <motion.div animate={reduce ? undefined : { y: [0, -7, 0] }} transition={{ duration: 5, delay: delay + 0.7, repeat: Infinity, ease: 'easeInOut' }}>{children}</motion.div>
    </motion.div>
  );
}
