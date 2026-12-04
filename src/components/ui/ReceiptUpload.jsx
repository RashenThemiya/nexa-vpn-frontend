import { useEffect, useId, useState } from 'react';
import { UploadCloud, FileCheck2, Trash2, FileText, ImagePlus } from 'lucide-react';
export function ReceiptUpload({ file, onSelect, onError, disabled = false }) {
  const id = useId(),
    [preview, setPreview] = useState(null);
  useEffect(() => {
    if (!file?.type.startsWith('image/')) return;
    const reader = new FileReader();
    let cancelled = false;
    reader.onload = () => {
      if (!cancelled) setPreview({ file, url: reader.result });
    };
    reader.readAsDataURL(file);
    return () => {
      cancelled = true;
      if (reader.readyState === 1) reader.abort();
    };
  }, [file]);
  function select(selected) {
    if (disabled || !selected) return;
    if (selected.size > 5 * 1024 * 1024) {
      onSelect(null);
      onError('Receipt must be 5 MB or smaller.');
      return;
    }
    if (!['image/png', 'image/jpeg', 'application/pdf'].includes(selected.type)) {
      onSelect(null);
      onError('Upload a PNG, JPEG or PDF receipt.');
      return;
    }
    onSelect(selected);
  }
  return (
    <div className="receipt-upload">
      <label htmlFor={id} className="receipt-upload-label">
        Payment receipt <span>(required)</span>
      </label>
      <div
        className={`receipt-dropzone ${file ? 'has-file' : ''}`}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          select(e.dataTransfer.files[0]);
        }}
      >
        <input
          id={id}
          type="file"
          accept="image/png,image/jpeg,application/pdf"
          required={!file}
          disabled={disabled}
          onChange={(e) => {
            select(e.target.files[0]);
            e.target.value = '';
          }}
        />
        <span className="receipt-upload-icon">
          {file ? <FileCheck2 size={23} /> : <UploadCloud size={25} />}
        </span>
        <strong>
          {file
            ? 'Receipt selected. Click to replace.'
            : 'Click to upload or drag your receipt here'}
        </strong>
        <p>PNG, JPEG or PDF · Maximum 5 MB</p>
      </div>
      {file && (
        <div className="receipt-selected">
          {preview?.file === file ? (
            <img
              src={preview.url}
              alt="Selected payment receipt"
              onError={() => setPreview(null)}
            />
          ) : (
            <span>
              {file.type === 'application/pdf' ? <FileText size={24} /> : <ImagePlus size={24} />}
            </span>
          )}
          <div>
            <strong>{file.name}</strong>
            <small>{(file.size / 1024).toFixed(0)} KB · Ready to submit</small>
          </div>
          <button
            type="button"
            aria-label="Remove receipt"
            disabled={disabled}
            onClick={() => onSelect(null)}
          >
            <Trash2 size={16} />
          </button>
        </div>
      )}
      <small className="receipt-upload-privacy">
        Your receipt is private and only available to you and the administrator.
      </small>
    </div>
  );
}
