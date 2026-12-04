import { useCallback, useContext, useId, useLayoutEffect, useRef, useEffect } from 'react';
import { UnsavedChangesContext } from './UnsavedChangesContext.js';
export function useUnsavedChanges(dirty) {
  const registry = useContext(UnsavedChangesContext);
  const id = useId();
  const dirtyRef = useRef(false);
  useLayoutEffect(() => {
    dirtyRef.current = dirty;
    registry?.set(id, dirty);
    return () => registry?.delete(id);
  }, [registry, id, dirty]);
  useEffect(() => {
    const warn = (event) => {
      if (!dirtyRef.current) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);
  return useCallback(() => {
    dirtyRef.current = false;
    registry?.delete(id);
  }, [registry, id]);
}
