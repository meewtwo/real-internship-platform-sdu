/** Company review counts shared between the admin Companies page and the "Companies" nav badge (header). */
export type ReviewCounts = { all: number; pending: number; approved: number; rejected: number };

const EVT = 'sdu:admin-review-counts';

/** The Companies page publishes fresh counts after every approve/reject (and every load), so the header badge updates at once. */
export const publishReviewCounts = (counts: ReviewCounts) => window.dispatchEvent(new CustomEvent<ReviewCounts>(EVT, { detail: counts }));

export function onReviewCounts(fn: (c: ReviewCounts) => void): () => void {
  const h = (e: Event) => fn((e as CustomEvent<ReviewCounts>).detail);
  window.addEventListener(EVT, h);
  return () => window.removeEventListener(EVT, h);
}
