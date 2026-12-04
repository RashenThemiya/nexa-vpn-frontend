import { Select } from '../../components/ui/Select.jsx';
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Button } from '../../components/ui/Button.jsx';
import { api } from '../../lib/api.js';
export function ImportConfig({ subscriptionId, links }) {
  const [url, setUrl] = useState('');
  const [selected, setSelected] = useState(0);
  const [qr, setQr] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [copied, setCopied] = useState(false);
  const value = selected === 'subscription' ? url : links[selected];
  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value || '', { width: 256, margin: 2, errorCorrectionLevel: 'M' })
      .then((image) => {
        if (active) setQr(image);
      })
      .catch(() => {
        if (active) setQr('');
      });
    return () => {
      active = false;
    };
  }, [value]);
  async function generate() {
    setBusy(true);
    setError('');
    try {
      const result = await api(`/subscriptions/${subscriptionId}/import`, { method: 'POST' });
      setUrl(result.url);
      setSelected('subscription');
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  }
  async function revoke() {
    setBusy(true);
    setError('');
    try {
      await api(`/subscriptions/${subscriptionId}/import`, { method: 'DELETE' });
      setUrl('');
      setSelected(0);
      setConfirm(false);
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="mt-4 space-y-4 rounded-xl border border-white/10 p-4">
      <h3 className="font-semibold text-sm">Import into your VPN app</h3>
      <p className="text-xs text-slate-400">
        Scan a config QR in your VPN app, or add a subscription URL to refresh your configuration
        later. Keep these private.
      </p>
      <Select
        label="QR contents"
        value={String(selected)}
        onChange={(value) => setSelected(value === 'subscription' ? value : Number(value))}
        options={[
          ...links.map((_, index) => ({ value: String(index), label: `Config ${index + 1}` })),
          ...(url ? [{ value: 'subscription', label: 'Subscription URL' }] : []),
        ]}
      />
      {qr ? (
        <img
          className="rounded-lg mx-auto max-w-full"
          src={qr}
          width="256"
          height="256"
          alt="Private VPN import QR code"
        />
      ) : (
        <p className="text-xs">QR unavailable for this config. Use the copy option.</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button busy={busy} onClick={generate}>
          Get subscription URL
        </Button>
        {url && (
          <>
            <Button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(url);
                  setCopied(true);
                } catch {
                  setError('Select and copy the URL below.');
                }
              }}
            >
              Copy subscription URL
            </Button>
            <Button onClick={() => setConfirm(true)}>Revoke URL</Button>
          </>
        )}
      </div>
      {copied && (
        <p role="status" className="text-xs">
          Subscription URL copied.
        </p>
      )}
      {url && (
        <>
          <label className="field">
            Private subscription URL
            <textarea className="input font-mono text-xs" readOnly value={url} rows={3} />
          </label>
          <p className="text-xs text-slate-400">
            v2rayN: Subscription groups ? Settings ? add URL ? Update subscription. A localhost URL
            only works on this computer; use your public HTTPS website after hosting.
          </p>
        </>
      )}
      {confirm && (
        <div role="alert" className="space-y-2">
          <p className="text-xs">
            Existing subscription URLs will stop refreshing. Imported configs stay installed.
          </p>
          <Button busy={busy} onClick={revoke}>
            Confirm revoke
          </Button>
          <Button disabled={busy} onClick={() => setConfirm(false)}>
            Cancel
          </Button>
        </div>
      )}
      {error && (
        <p role="alert" className="text-xs text-rose-300">
          {error}
        </p>
      )}
    </section>
  );
}
