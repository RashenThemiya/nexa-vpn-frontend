import { useEffect, useRef, useId } from 'react';
import { X } from 'lucide-react';
export function Modal({ title, onClose, children, busy = false, className = '', description }) {
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      className={`m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto rounded-2xl border border-violet-300/20 bg-surface p-6 text-slate-100 shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm ${className}`}
    >
      <div className="mb-5 flex items-center justify-between gap-4">
        <div>
          <h2 id={titleId} className="text-lg font-semibold">
            {title}
          </h2>
          {description && <p className="mt-2 text-xs leading-6 text-muted">{description}</p>}
        </div>
        <button
          aria-label="Close dialog"
          disabled={busy}
          onClick={onClose}
          className="rounded-md p-2 text-muted hover:bg-white/5 disabled:opacity-40"
        >
          <X size={18} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
