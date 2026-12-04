import { useEffect, useState } from 'react';
import {
  FileText,
  UploadCloud,
  RefreshCw,
  ExternalLink,
  ZoomIn,
  ZoomOut,
  Download,
} from 'lucide-react';
import { Button } from '../../components/ui/Button.jsx';
import { loadReceipt } from './receipt.js';
export function ReceiptPreview({ order, source = 'orders' }) {
  const [state, setState] = useState({
      url: null,
      type: null,
      error: null,
      loading: Boolean(order.receiptName),
    }),
    [revision, setRevision] = useState(0),
    [zoom, setZoom] = useState(100);
  useEffect(() => {
    if (!order.receiptName) return;
    const controller = new AbortController();
    let url;
    loadReceipt(order.id, controller.signal, source)
      .then((blob) => {
        if (controller.signal.aborted) return;
        url = URL.createObjectURL(blob);
        setState({ url, type: blob.type, error: null, loading: false });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setState({ url: null, type: null, error: error.message, loading: false });
      });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [order.id, order.receiptName, revision, source]);
  const download = `/api/${source === 'wallet' ? 'admin/wallet/topups' : 'orders'}/${encodeURIComponent(order.id)}/receipt`;
  return (
    <section className="receipt-preview-panel" aria-label="Payment receipt">
      <div className="receipt-preview-heading">
        <div>
          <span>
            <FileText size={18} />
          </span>
          <div>
            <h3>Payment receipt</h3>
            <p>
              {order.receiptName ||
                (order.receiptDeletedAt ? 'Removed after approval' : 'No attachment')}
            </p>
          </div>
        </div>
        {order.receiptName && (
          <a href={download} className="receipt-download" title="Download receipt">
            <Download size={15} />
            <span>Download</span>
          </a>
        )}
      </div>
      {!order.receiptName ? (
        <div className="receipt-preview-empty">
          <UploadCloud size={36} />
          <h4>{order.receiptDeletedAt ? 'Receipt removed' : 'No receipt uploaded'}</h4>
          <p>
            {order.receiptDeletedAt
              ? 'The receipt file was removed after payment approval. Order history is still available.'
              : 'This order has no payment attachment. Verify the payment using its reference before approving.'}
          </p>
        </div>
      ) : state.loading ? (
        <div className="receipt-preview-empty" role="status">
          <RefreshCw size={25} className="animate-spin" />
          <p>Loading the customer’s receipt…</p>
        </div>
      ) : state.error ? (
        <div className="receipt-preview-empty">
          <FileText size={32} />
          <p role="alert">{state.error}</p>
          <Button
            onClick={() => {
              setState({ url: null, type: null, error: null, loading: true });
              setRevision((r) => r + 1);
            }}
          >
            Retry receipt
          </Button>
          <a href={download} className="admin-text-link">
            Download instead
          </a>
        </div>
      ) : (
        <>
          <div className="receipt-viewer-toolbar">
            <span>{state.type === 'application/pdf' ? 'PDF document' : 'Image receipt'}</span>
            <div>
              {state.type !== 'application/pdf' && (
                <>
                  <button
                    type="button"
                    aria-label="Zoom out"
                    disabled={zoom <= 50}
                    onClick={() => setZoom((z) => z - 25)}
                  >
                    <ZoomOut size={15} />
                  </button>
                  <span>{zoom}%</span>
                  <button
                    type="button"
                    aria-label="Zoom in"
                    disabled={zoom >= 200}
                    onClick={() => setZoom((z) => z + 25)}
                  >
                    <ZoomIn size={15} />
                  </button>
                </>
              )}
              <a
                href={state.url}
                target="_blank"
                rel="noopener noreferrer"
                title="Open receipt in new tab"
                aria-label="Open receipt in new tab"
              >
                <ExternalLink size={15} />
              </a>
            </div>
          </div>
          {state.type === 'application/pdf' ? (
            <iframe className="receipt-pdf" title="Payment receipt PDF" src={state.url} />
          ) : (
            <div className="receipt-image-canvas">
              <img
                src={state.url}
                alt={`Payment receipt uploaded for order ${order.id}`}
                style={{ width: `${zoom}%` }}
                onError={() =>
                  setState((previous) => ({
                    ...previous,
                    error: 'This image cannot be displayed. Download the receipt to inspect it.',
                    loading: false,
                  }))
                }
              />
            </div>
          )}
          <p className="receipt-preview-footnote">
            Check the amount, payment date and reference against your payment records.
          </p>
        </>
      )}
    </section>
  );
}
