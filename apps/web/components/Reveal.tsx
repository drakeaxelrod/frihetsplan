"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

/**
 * Lets a section below the fold rise into place the first time it is scrolled to. With reduced
 * motion, or without JavaScript (see the noscript rule in the layout), it is simply there.
 */
export function Reveal(props: { children: ReactNode; className?: string; id?: string }) {
  const reduced = useReducedMotion();
  if (reduced) {
    return (
      <section className={props.className} id={props.id}>
        {props.children}
      </section>
    );
  }
  return (
    <motion.section
      data-reveal
      className={props.className}
      id={props.id}
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -12% 0px" }}
      transition={{ duration: 0.5, ease: [0.22, 0.7, 0.2, 1] }}
    >
      {props.children}
    </motion.section>
  );
}

/** A value that settles into place when it changes, for the headline of a result. */
export function Settle(props: { children: ReactNode; value: string | number; className?: string }) {
  const reduced = useReducedMotion();
  if (reduced) return <p className={props.className}>{props.children}</p>;
  return (
    <motion.p
      key={props.value}
      className={props.className}
      initial={{ opacity: 0.35, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: "easeOut" }}
    >
      {props.children}
    </motion.p>
  );
}
