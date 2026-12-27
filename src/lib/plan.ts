/**
 * Whether this person has Faithcom Pro. Payments are not connected yet, so nobody does.
 * When they are, the answer has to come from the server: anything kept here can be edited by the user.
 */
export const isPro = () => localStorage.getItem('faithcom-plan') === 'pro';

/** Own sounds anyone can add before Pro. Removing one does not give the upload back. */
export const FREE_UPLOADS = 3;
const UPLOADS_KEY = 'faithcom-uploads';

/** `kept` is how many are on this device now, which covers sounds added before uploads were counted. */
export const uploadsLeft = (kept: number) =>
  isPro() ? Infinity : Math.max(0, FREE_UPLOADS - Math.max(kept, Number(localStorage.getItem(UPLOADS_KEY)) || 0));

export const countUpload = (keptBefore: number) =>
  localStorage.setItem(UPLOADS_KEY, String(Math.max(keptBefore, Number(localStorage.getItem(UPLOADS_KEY)) || 0) + 1));
