'use client';

import { useState } from 'react';
import { Check, Copy, Eye, EyeOff, KeyRound, ShieldAlert } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { publicEnv } from '@/config/env';

export interface CredentialHandoverPayload {
  ownerName?: string;
  email: string;
  temporaryPassword: string;
  contextLabel: string;
}

export function CredentialHandoverDialog({
  payload,
  onClose,
}: {
  payload: CredentialHandoverPayload | null;
  onClose: () => void;
}) {
  const [revealed, setRevealed] = useState(true);
  const [copiedField, setCopiedField] = useState<'password' | 'bundle' | null>(null);

  if (!payload) {
    return null;
  }

  const loginUrl = `${publicEnv.NEXT_PUBLIC_APP_URL.replace(/\/+$/, '')}/login`;

  const copyText = async (value: string, field: 'password' | 'bundle') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      toast.success(
        field === 'password' ? 'Temporary password copied' : 'Handover credentials copied',
      );
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      toast.error('Clipboard copy failed. Select and copy manually.');
    }
  };

  const fullHandoverText = [
    `SnapScan Business Owner Access`,
    payload.ownerName ? `Owner: ${payload.ownerName}` : null,
    `Login URL: ${loginUrl}`,
    `Email: ${payload.email}`,
    `Temporary Password: ${payload.temporaryPassword}`,
    `Note: You will be prompted to set a permanent password on your first login.`,
  ]
    .filter(Boolean)
    .join('\n');

  return (
    <Dialog
      open={Boolean(payload)}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <div className="flex items-center gap-2 text-primary">
            <KeyRound className="h-5 w-5" aria-hidden="true" />
            <DialogTitle>One-Time Owner Credentials Ready</DialogTitle>
          </div>
          <DialogDescription>{payload.contextLabel}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-lg border border-[var(--status-warning)]/30 bg-[var(--status-warning-bg)] p-3.5 text-xs text-[var(--status-warning)]">
            <div className="flex items-start gap-2">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p className="leading-relaxed">
                This temporary password is shown only once and is never stored in plain text. Copy
                and share it securely with the owner before closing this dialog. They will be
                required to change it upon their first sign-in.
              </p>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-border bg-muted/40 p-4 text-sm">
            {payload.ownerName ? (
              <div className="flex items-center justify-between gap-4">
                <span className="text-muted-foreground">Owner</span>
                <span className="font-medium text-foreground">{payload.ownerName}</span>
              </div>
            ) : null}
            <div className="flex items-center justify-between gap-4">
              <span className="text-muted-foreground">Login Email</span>
              <span className="font-mono text-xs font-medium text-foreground">{payload.email}</span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-muted-foreground">Sign-in Portal</span>
              <span className="font-mono text-xs text-muted-foreground">{loginUrl}</span>
            </div>
            <div className="space-y-1.5 border-t border-border pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Temporary Password
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setRevealed((prev) => !prev)}
                    aria-label={revealed ? 'Hide password' : 'Reveal password'}
                  >
                    {revealed ? (
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {revealed ? 'Hide' : 'Reveal'}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void copyText(payload.temporaryPassword, 'password')}
                  >
                    {copiedField === 'password' ? (
                      <Check
                        className="h-3.5 w-3.5 text-[var(--status-success)]"
                        aria-hidden="true"
                      />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    Copy Password
                  </Button>
                </div>
              </div>
              <div className="rounded-lg border border-border bg-card px-3 py-2.5 font-mono text-sm font-semibold tracking-wide text-foreground select-all">
                {revealed ? payload.temporaryPassword : '••••••••••••••••'}
              </div>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => void copyText(fullHandoverText, 'bundle')}>
            {copiedField === 'bundle' ? (
              <Check className="h-4 w-4 text-[var(--status-success)]" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4" aria-hidden="true" />
            )}
            Copy Handover Note
          </Button>
          <Button onClick={onClose}>I&apos;ve Saved the Credentials</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
