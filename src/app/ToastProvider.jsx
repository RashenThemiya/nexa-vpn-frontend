import { useCallback, useEffect, useRef, useState } from 'react';
import { ToastContext } from './ToastContext.js';
export function ToastProvider({ children }) {
  const [message, setMessage] = useState('');
  const timer = useRef(null);
  const notify = useCallback((text) => {
    clearTimeout(timer.current);
    setMessage(text);
    timer.current = setTimeout(() => setMessage(''), 5000);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div
        aria-live="polite"
        role="status"
        className={`fixed bottom-16 left-1/2 z-50 w-max max-w-[90vw] -translate-x-1/2 rounded-xl border border-violet-300/20 bg-surface-raised px-5 py-3 text-sm text-violet-100 shadow-2xl ${message ? '' : 'sr-only'}`}
      >
        {message}
      </div>
    </ToastContext.Provider>
  );
}
