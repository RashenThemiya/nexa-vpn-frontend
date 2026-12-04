import { useEffect, useState } from 'react';
import { Copy, RefreshCw } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useResource } from '../../hooks/useResource.js';
import { Button } from '../../components/ui/Button.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { Select } from '../../components/ui/Select.jsx';

export function PackageCopyPanel({ servers }) {
  const history = useResource('/admin/servers/package-copies');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    sourceId: '',
    targetId: '',
    address: '',
    verifyName: '',
    templateId: '',
    xhttpTemplateId: '',
    startPort: 11000,
  });
  const [templates, setTemplates] = useState([]);
  const [sourcePackages, setSourcePackages] = useState(null);
  const [selectedKeys, setSelectedKeys] = useState([]);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const refresh = history.refresh;
  const active = history.data?.jobs?.some((job) => ['QUEUED', 'RUNNING'].includes(job.state));
  useEffect(() => {
    if (!active) return undefined;
    const timer = setInterval(refresh, 4000);
    return () => clearInterval(timer);
  }, [active, refresh]);
  function change(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
    setPreview(null);
    setError('');
    if (key === 'sourceId') {
      setSourcePackages(null);
      setSelectedKeys([]);
      if (value === form.targetId) {
        setTemplates([]);
        setForm((current) => ({ ...current, targetId: '', templateId: '', xhttpTemplateId: '' }));
      }
    }
    if (key === 'targetId') {
      setTemplates([]);
      setForm((current) => ({ ...current, templateId: '', xhttpTemplateId: '' }));
    }
  }
  async function run(action) {
    setBusy(true);
    setError('');
    try {
      await action();
      refresh();
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  }
  const options = (rows) => [
    { value: '', label: 'Select a server' },
    ...rows.map((row) => ({ value: row.id, label: row.name })),
  ];
  const templateOptions = [
    { value: '', label: 'Select a target inbound' },
    ...templates
      .filter((row) => row.protocol === 'vless')
      .map((row) => ({ value: String(row.id), label: `${row.remark || 'Inbound'} / #${row.id}` })),
  ];
  return (
    <section className="admin-panel space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">Copy package setup</h2>
          <p className="mt-1 text-xs text-muted">
            Prepare another custom 3X-UI server with the same packages and public ports.
          </p>
        </div>
        <Button
          disabled={servers.length < 2}
          onClick={() => {
            setOpen(true);
            setError('');
            setPreview(null);
          }}
        >
          <Copy size={14} /> Copy packages to server
        </Button>
      </div>
      {servers.length < 2 && <p className="text-xs text-muted">Add a second server to begin.</p>}
      {error && !open && (
        <p role="alert" className="text-sm text-rose-300">
          {error}
        </p>
      )}
      {history.error && (
        <p role="alert" className="text-sm text-rose-300">
          {history.error.message}
        </p>
      )}
      {history.data?.jobs?.map((job) => (
        <article key={job.id} className="rounded-xl border border-white/10 p-4 space-y-2">
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            <strong>
              {servers.find((s) => s.id === job.sourceId)?.name || job.sourceId} →{' '}
              {servers.find((s) => s.id === job.targetId)?.name || job.targetId}
            </strong>
            <span>
              {job.state} / {job.phase}
            </span>
          </div>
          <p className="text-xs text-muted">
            {job.lastMessage ||
              `${job.preview.packages.length} packages / ${job.preview.routes.length} shared routes`}
          </p>
          {job.ports.map((port) => (
            <p key={port.port} className="text-xs text-muted">
              Port {port.port}:{' '}
              {typeof port.securityGroup === 'string'
                ? port.securityGroup
                : JSON.stringify(port.securityGroup)}{' '}
              {port.message || ''}
            </p>
          ))}
          {job.state === 'BLOCKED' && (
            <Button
              disabled={busy}
              onClick={() =>
                run(() => api(`/admin/servers/package-copies/${job.id}/start`, { method: 'POST' }))
              }
            >
              <RefreshCw size={14} /> Retry copy
            </Button>
          )}
          {job.state === 'COMPLETE' && (
            <a className="text-xs text-violet-300 underline" href="/admin?view=packages">
              Review package connections
            </a>
          )}
        </article>
      ))}
      {open && (
        <Modal
          title="Copy packages to server"
          description="Copies selected portable package definitions. Existing source connections stay available. Clients are moved separately."
          busy={busy}
          onClose={() => setOpen(false)}
          className="max-w-2xl"
        >
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              run(async () => {
                const { targetId, ...input } = form;
                const response = await api(`/admin/servers/${targetId}/package-copy/preview`, {
                  timeoutMs: 180000,
                  method: 'POST',
                  body: {
                    ...input,
                    packageKeys: selectedKeys,
                    templateId: Number(input.templateId),
                    xhttpTemplateId: Number(input.xhttpTemplateId || 0),
                    startPort: Number(input.startPort),
                  },
                });
                setPreview(response.job);
              });
            }}
          >
            <fieldset disabled={busy} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Select
                  label="Source server"
                  value={form.sourceId}
                  options={options(servers)}
                  onChange={(value) => change('sourceId', value)}
                />
                <Select
                  label="Target server"
                  value={form.targetId}
                  options={options(servers.filter((s) => s.id !== form.sourceId))}
                  onChange={(value) => change('targetId', value)}
                />
              </div>
              <div className="space-y-3 rounded-xl border border-white/10 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold">Packages to copy</h3>
                  <Button
                    disabled={busy || !form.sourceId}
                    onClick={() =>
                      run(async () => {
                        setPreview(null);
                        setSourcePackages(null);
                        setSelectedKeys([]);
                        const data = await api(
                          `/admin/servers/${form.sourceId}/package-copy/packages`,
                        );
                        setSourcePackages(data);
                        setSelectedKeys(data.packages.map((row) => row.key));
                      })
                    }
                  >
                    Load source packages
                  </Button>
                </div>
                {!sourcePackages && (
                  <p className="text-xs text-muted">
                    Load the source package list, then select the packages for this server.
                  </p>
                )}
                {sourcePackages && (
                  <>
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span aria-live="polite">
                        {selectedKeys.length} of {sourcePackages.packages.length} selected
                      </span>
                      <button
                        type="button"
                        className="text-violet-300 underline"
                        onClick={() => {
                          setSelectedKeys(sourcePackages.packages.map((row) => row.key));
                          setPreview(null);
                        }}
                      >
                        Select all
                      </button>
                      <button
                        type="button"
                        className="text-violet-300 underline"
                        onClick={() => {
                          setSelectedKeys([]);
                          setPreview(null);
                        }}
                      >
                        Clear selection
                      </button>
                    </div>
                    <fieldset className="max-h-56 overflow-y-auto space-y-2">
                      <legend className="sr-only">Source packages</legend>
                      {sourcePackages.packages.map((row) => (
                        <label
                          key={row.key}
                          className="flex cursor-pointer items-start gap-3 rounded-lg border border-white/10 p-3 hover:bg-white/5"
                        >
                          <input
                            type="checkbox"
                            className="mt-1 accent-violet-500"
                            checked={selectedKeys.includes(row.key)}
                            onChange={(event) => {
                              setSelectedKeys((current) =>
                                event.target.checked
                                  ? [...current, row.key]
                                  : current.filter((key) => key !== row.key),
                              );
                              setPreview(null);
                            }}
                          />
                          <span className="min-w-0">
                            <span className="block text-sm font-medium">{row.name}</span>
                            <span className="block break-all text-xs text-muted">
                              {row.sni} / port {row.publicPort} / {row.transport}
                            </span>
                          </span>
                        </label>
                      ))}
                    </fieldset>
                    {sourcePackages.warnings?.map((warning, index) => (
                      <p key={index} className="text-xs text-amber-200">
                        {warning}
                      </p>
                    ))}
                  </>
                )}
              </div>
              <p className="text-xs leading-5 text-muted">
                The target needs the custom routing helper installed and a TLS inbound with its own
                certificate. This does not open AWS security group rules.
              </p>
              <Button
                type="button"
                disabled={busy || !form.targetId}
                onClick={() =>
                  run(async () => {
                    const response = await api(`/admin/servers/${form.targetId}/test`, {
                      method: 'POST',
                    });
                    setTemplates(response.inbounds || []);
                  })
                }
              >
                Load target inbounds
              </Button>
              <div className="grid gap-4 sm:grid-cols-2">
                <Select
                  label="Target TLS certificate template"
                  value={form.templateId}
                  options={templateOptions}
                  onChange={(value) => change('templateId', value)}
                />
                <Select
                  label="Encrypted XHTTP template (if used)"
                  value={form.xhttpTemplateId}
                  options={[{ value: '', label: 'Not used' }, ...templateOptions.slice(1)]}
                  onChange={(value) => change('xhttpTemplateId', value)}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {[
                  ['address', 'Target public hostname'],
                  ['verifyName', 'Certificate hostname'],
                ].map(([key, label]) => (
                  <label key={key} className="text-xs font-medium">
                    {label}
                    <input
                      className="mt-2 w-full rounded-lg border border-white/10 bg-black/20 p-3"
                      required
                      value={form[key]}
                      onChange={(event) => change(key, event.target.value)}
                      placeholder="vpn.example.com"
                    />
                  </label>
                ))}
              </div>
              <label className="block text-xs font-medium">
                Internal ports start at
                <input
                  type="number"
                  min="1024"
                  max="65535"
                  required
                  className="mt-2 w-full rounded-lg border border-white/10 bg-black/20 p-3"
                  value={form.startPort}
                  onChange={(event) => change('startPort', event.target.value)}
                />
              </label>
              {error && (
                <p role="alert" className="text-sm text-rose-300">
                  {error}
                </p>
              )}
              <Button
                type="submit"
                disabled={
                  busy ||
                  !form.sourceId ||
                  !form.targetId ||
                  !form.templateId ||
                  !sourcePackages ||
                  !selectedKeys.length
                }
              >
                Preview copy
              </Button>
              {preview && (
                <div className="space-y-3 rounded-xl border border-violet-300/20 p-4">
                  <h3 className="text-sm font-semibold">
                    {preview.preview.packages.length} packages / {preview.preview.routes.length}{' '}
                    shared routes
                  </h3>
                  <p className="text-xs text-muted">
                    {preview.preview.packages.map((row) => row.name).join(', ')}
                  </p>
                  <div className="max-h-48 overflow-y-auto space-y-2">
                    {preview.preview.routes.map((route) => (
                      <p key={route.tag} className="break-all text-xs text-muted">
                        {route.publicPort} / {route.sni} / {route.transport} → 127.0.0.1:
                        {route.internalPort}
                        {route.existingId ? ' (reuse)' : ' (new)'}
                      </p>
                    ))}
                  </div>
                  {preview.warnings.map((warning, index) => (
                    <p key={index} className="text-xs text-amber-200">
                      {typeof warning === 'string' ? warning : JSON.stringify(warning)}
                    </p>
                  ))}
                  <p className="text-xs text-muted">
                    New NEXA connections are saved paused. Review public port access before enabling
                    them. Certificates and clients are not copied.
                  </p>
                  <Button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        await api(`/admin/servers/package-copies/${preview.id}/start`, {
                          method: 'POST',
                        });
                        setOpen(false);
                        setPreview(null);
                      })
                    }
                  >
                    Copy packages
                  </Button>
                </div>
              )}
            </fieldset>
          </form>
        </Modal>
      )}
    </section>
  );
}
