import { useCallback, useMemo } from 'react';
import { useBlocker } from 'react-router';
import { UnsavedChangesContext } from '../hooks/UnsavedChangesContext.js';
import { Modal } from '../components/ui/Modal.jsx';
import { Button } from '../components/ui/Button.jsx';
export function UnsavedChangesProvider({ children }) {
  const drafts = useMemo(() => new Map(), []);
  const shouldBlock = useCallback(
    ({ currentLocation, nextLocation }) =>
      currentLocation.pathname !== nextLocation.pathname && [...drafts.values()].some(Boolean),
    [drafts],
  );
  const blocker = useBlocker(shouldBlock);
  return (
    <UnsavedChangesContext.Provider value={drafts}>
      {children}
      {blocker.state === 'blocked' && (
        <Modal
          title="Leave this page?"
          description="Your unsent draft and any selected receipt will be discarded. Stay here to finish or submit it."
          onClose={() => blocker.reset()}
        >
          <div className="flex justify-end gap-3">
            <Button onClick={() => blocker.reset()}>Stay on page</Button>
            <Button
              variant="danger"
              onClick={() => {
                blocker.proceed();
              }}
            >
              Discard and leave
            </Button>
          </div>
        </Modal>
      )}
    </UnsavedChangesContext.Provider>
  );
}
