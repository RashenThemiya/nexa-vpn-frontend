import { useState } from 'react';
import { Copy, QrCode } from 'lucide-react';
import { Modal } from '../../components/ui/Modal.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { ImportConfig } from '../subscriptions/ImportConfig.jsx';
import { useResource } from '../../hooks/useResource.js';

function ConfigContents({ subscriptionId }) {
  const resource = useResource(`/subscriptions/${encodeURIComponent(subscriptionId)}/config`);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState('');
  const links = resource.data?.links || [];
  async function copy() {
    try {
      await navigator.clipboard.writeText(links.join('\n'));
      setCopied(true);
      setCopyError('');
    } catch {
      setCopyError('Select and copy the configuration below.');
    }
  }
  if (resource.error)
    return (
      <div role="alert">
        <p>{resource.error.message}</p>
        <Button onClick={resource.refresh}>Retry config</Button>
      </div>
    );
  if (!resource.data) return <p role="status">Loading your configuration...</p>;
  if (!links.length) return <p>No configuration is available yet. Please contact support.</p>;
  return (
    <>
      <Button onClick={copy}>
        <Copy size={14} />
        {copied ? 'Copied' : 'Copy config'}
      </Button>
      {copyError && <p role="alert">{copyError}</p>}
      <label className="field mt-4">
        VPN configuration
        <textarea
          readOnly
          rows={4}
          value={links.join('\n')}
          className="w-full rounded-lg border border-line bg-black/20 p-3 text-xs"
        />
      </label>
      <ImportConfig subscriptionId={subscriptionId} links={links} />
    </>
  );
}
export function OrderConfig({ subscriptionId }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <QrCode size={15} />
        Config & QR
      </Button>
      {open && (
        <Modal title="Your VPN configuration" onClose={() => setOpen(false)}>
          <ConfigContents subscriptionId={subscriptionId} />
        </Modal>
      )}
    </>
  );
}
