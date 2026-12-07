import { flushSync } from 'react-dom';
import { useNavigate, type NavigateOptions, type To } from 'react-router-dom';

type VTDocument = Document & { startViewTransition?: (cb: () => void) => unknown };

/** Runs a DOM update inside the View Transitions API when the browser supports it and motion is allowed. */
export function withViewTransition(update: () => void) {
  const doc = document as VTDocument;
  if (!doc.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return update();
  doc.startViewTransition(() => flushSync(update));
}

/** useNavigate() that animates between screens with a view transition. */
export function useViewNavigate() {
  const navigate = useNavigate();
  return (to: To, opts?: NavigateOptions) => withViewTransition(() => navigate(to, opts));
}
