'use client';

import { useId, useRef, useState } from 'react';
import { ImagePlus, Loader2, Trash2, UploadCloud } from 'lucide-react';
import type { MediaAssetDto } from '@snapscan/shared';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { resolveMediaAssetUrl } from '@/lib/media-url';
import { cn } from '@/lib/utils';

const ACCEPTED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function MediaUploadDropzone({
  label,
  hint,
  aspectLabel,
  currentAsset,
  onUpload,
  onRemove,
  disabled = false,
}: {
  label: string;
  hint: string;
  aspectLabel: string;
  currentAsset: MediaAssetDto | null;
  onUpload: (file: File, onProgress: (pct: number) => void) => Promise<MediaAssetDto>;
  onRemove: () => void | Promise<void>;
  disabled?: boolean;
}) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const previewUrl = resolveMediaAssetUrl(currentAsset?.url);

  const handleFile = async (file: File | undefined) => {
    if (!file || disabled || uploading) return;
    setError(null);

    if (!ACCEPTED_MIME_TYPES.has(file.type)) {
      setError('Unsupported file format. Upload a JPEG, PNG, or WebP image.');
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setError('Image must be 5 MB or smaller.');
      return;
    }

    setUploading(true);
    setProgress(5);
    try {
      await onUpload(file, (pct) => setProgress(pct));
      setProgress(100);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload image.');
    } finally {
      setUploading(false);
      setTimeout(() => setProgress(0), 300);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={inputId} className="text-sm font-medium text-foreground">
          {label}
        </label>
        <span className="text-xs text-muted-foreground">{aspectLabel}</span>
      </div>

      <input
        ref={fileInputRef}
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={disabled || uploading}
        className="sr-only"
        onChange={(event) => void handleFile(event.target.files?.[0])}
      />

      {previewUrl ? (
        <div className="overflow-hidden rounded-xl border border-border bg-muted/30">
          <div className="relative flex min-h-[140px] items-center justify-center bg-muted/50 p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt={`${label} preview`}
              className="max-h-40 max-w-full rounded-lg object-contain shadow-xs"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-card px-3.5 py-2.5 text-xs">
            <div className="min-w-0">
              <p className="truncate font-medium text-foreground">
                {currentAsset?.originalFileName}
              </p>
              <p className="text-muted-foreground">
                {currentAsset?.width} × {currentAsset?.height}px ·{' '}
                {currentAsset ? formatBytes(currentAsset.fileSize) : ''}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={disabled || uploading}
                onClick={() => fileInputRef.current?.click()}
              >
                <UploadCloud className="h-3.5 w-3.5" aria-hidden="true" />
                Replace
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={disabled || uploading}
                onClick={() => void onRemove()}
                aria-label={`Remove ${label}`}
              >
                <Trash2 className="h-3.5 w-3.5 text-destructive" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(event) => {
            event.preventDefault();
            if (!disabled && !uploading) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            void handleFile(event.dataTransfer.files?.[0]);
          }}
          className={cn(
            'flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-7 text-center transition-colors',
            dragging ? 'border-primary bg-accent/40' : 'border-[var(--border-strong)] bg-muted/20',
            disabled ? 'opacity-60' : '',
          )}
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-card text-primary shadow-xs">
            {uploading ? (
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            ) : (
              <ImagePlus className="h-5 w-5" aria-hidden="true" />
            )}
          </div>
          <div className="space-y-0.5">
            <p className="text-sm font-medium text-foreground">
              {uploading ? 'Optimizing & uploading image...' : 'Drag image here or choose file'}
            </p>
            <p className="text-xs text-muted-foreground">{hint}</p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={disabled || uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            Select Image
          </Button>
        </div>
      )}

      {uploading ? (
        <div className="space-y-1">
          <Progress value={progress} label={`Uploading ${label}`} />
          <p className="text-right text-xs text-muted-foreground tabular-nums">{progress}%</p>
        </div>
      ) : null}

      {error ? (
        <p className="text-xs font-medium text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
