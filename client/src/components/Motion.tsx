import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useReducedMotion,
} from "motion/react";
export function AnimatedNumber({ value }: { value: number }) {
  const [shown, setShown] = useState(value),
    last = useRef(value),
    reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) {
      setShown(value);
      last.current = value;
      return;
    }
    const control = animate(last.current, value, {
      duration: 0.45,
      ease: "easeOut",
      onUpdate: (v) => setShown(Math.round(v)),
    });
    last.current = value;
    return () => control.stop();
  }, [value, reduce]);
  return (
    <span className="animated-number" aria-label={String(value)}>
      {shown}
    </span>
  );
}
export function Expandable({
  title,
  children,
  defaultOpen = false,
}: {
  title: string;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="expandable">
      <button
        type="button"
        className="expandable-trigger"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {title}
        <motion.span animate={{ rotate: open ? 45 : 0 }}>+</motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            className="expandable-body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
