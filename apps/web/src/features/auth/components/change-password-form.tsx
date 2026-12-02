'use client';

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Eye, EyeOff, KeyRound, Loader2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { FormField } from '@/components/shared/form-field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ApiClientError } from '@/lib/api-client';
import { useChangePasswordMutation } from '../hooks/use-auth';
import { changePasswordFormSchema, type ChangePasswordFormValues } from '../schemas/auth.schemas';

export function ChangePasswordForm() {
  const [showPasswords, setShowPasswords] = useState(false);
  const changePasswordMutation = useChangePasswordMutation();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordFormSchema),
    mode: 'onBlur',
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmNewPassword: '',
    },
  });

  const serverError =
    changePasswordMutation.error instanceof ApiClientError
      ? changePasswordMutation.error.message
      : changePasswordMutation.error
        ? 'Unable to update password. Please try again.'
        : null;

  const onSubmit = (values: ChangePasswordFormValues) => {
    changePasswordMutation.mutate({
      currentPassword: values.currentPassword,
      newPassword: values.newPassword,
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {serverError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-[var(--status-error)]/30 bg-[var(--status-error-bg)] px-3.5 py-3 text-sm text-foreground"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-error)]"
            aria-hidden="true"
          />
          <span>{serverError}</span>
        </div>
      ) : null}

      <FormField
        id="currentPassword"
        label="Current password"
        error={errors.currentPassword?.message}
      >
        <Input
          id="currentPassword"
          type={showPasswords ? 'text' : 'password'}
          autoComplete="current-password"
          required
          aria-invalid={errors.currentPassword ? 'true' : 'false'}
          aria-describedby={errors.currentPassword ? 'currentPassword-error' : undefined}
          {...register('currentPassword')}
        />
      </FormField>

      <FormField
        id="newPassword"
        label="New password"
        hint="Minimum 12 characters. Changing your password revokes all active sessions."
        error={errors.newPassword?.message}
      >
        <Input
          id="newPassword"
          type={showPasswords ? 'text' : 'password'}
          autoComplete="new-password"
          required
          aria-invalid={errors.newPassword ? 'true' : 'false'}
          aria-describedby={errors.newPassword ? 'newPassword-error' : 'newPassword-hint'}
          {...register('newPassword')}
        />
      </FormField>

      <FormField
        id="confirmNewPassword"
        label="Confirm new password"
        error={errors.confirmNewPassword?.message}
      >
        <Input
          id="confirmNewPassword"
          type={showPasswords ? 'text' : 'password'}
          autoComplete="new-password"
          required
          aria-invalid={errors.confirmNewPassword ? 'true' : 'false'}
          aria-describedby={errors.confirmNewPassword ? 'confirmNewPassword-error' : undefined}
          {...register('confirmNewPassword')}
        />
      </FormField>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setShowPasswords((prev) => !prev)}
        >
          {showPasswords ? (
            <>
              <EyeOff className="h-4 w-4" aria-hidden="true" />
              Hide passwords
            </>
          ) : (
            <>
              <Eye className="h-4 w-4" aria-hidden="true" />
              Show passwords
            </>
          )}
        </Button>

        <Button type="submit" disabled={changePasswordMutation.isPending}>
          {changePasswordMutation.isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Updating…
            </>
          ) : (
            <>
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              Update password
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
