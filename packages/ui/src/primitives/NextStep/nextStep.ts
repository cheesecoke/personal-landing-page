import styles from './NextStep.module.css';

/**
 * Marks an action as one of the page's next steps. `true` or a number: its place in the page's
 * order (`true` is 1; equal numbers go in page order). `false` or absent: not a step.
 */
export type NextStepOrder = boolean | number;

/** The `data-next-step` value for an order: the place as text, or nothing when it is not a step. */
export const nextStepAttr = (step: NextStepOrder | undefined): string | undefined =>
  step === undefined || step === false ? undefined : String(step === true ? 1 : step);

/**
 * The hint's classes, for a step that is not one of the primitives (a header link): `target` on
 * the step, `edge` for the light running under its edge, `underline` for a light drawing in under
 * its word (a tall link without an arrow), `arrow` on an arrow inside it, `lit` to light a quiet
 * arrow while it is forward.
 */
export const nextStepClass = {
  target: styles.target,
  edge: styles.edge,
  underline: styles.underline,
  arrow: styles.arrow,
  reachLong: styles.reachLong,
  lit: styles.lit,
} as const;
