'use client';

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Bell, Check, ChevronDown, HelpCircle, Sparkles } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { FormField } from '@/components/shared/form-field';
import { LoadingState } from '@/components/shared/loading-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useToast } from '@/hooks/use-toast';

const slugCheckSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(3, 'Use at least 3 characters')
    .max(40, 'Keep slug under 40 characters')
    .regex(/^[a-z0-9-]+$/, 'Use lowercase letters, numbers, and hyphens only'),
});

type SlugCheckFormValues = z.infer<typeof slugCheckSchema>;

export function DesignFoundationPreview() {
  const { toast } = useToast();
  const [selectedSurface, setSelectedSurface] = useState<'empty' | 'loading' | 'error'>('empty');
  const [selectedDensity, setSelectedDensity] = useState<'Balanced' | 'Compact'>('Balanced');

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SlugCheckFormValues>({
    resolver: zodResolver(slugCheckSchema),
    mode: 'onBlur',
    defaultValues: {
      slug: '',
    },
  });

  const onSubmit = (values: SlugCheckFormValues) => {
    toast({
      variant: 'success',
      title: 'Validation passed',
      description: `Slug format "/b/${values.slug}" satisfies the Phase 01 Zod schema.`,
    });
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base">Design System Primitives</CardTitle>
            <CardDescription className="mt-1">
              Reusable UI foundations for dialogs, menus, tooltips, forms, toasts, and state
              surfaces.
            </CardDescription>
          </div>
          <Badge>shadcn/ui + Tailwind tokens</Badge>
        </div>
      </CardHeader>

      <CardContent className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              size="sm"
              onClick={() =>
                toast({
                  variant: 'default',
                  title: 'Toast foundation active',
                  description: 'Pause-on-hover and keyboard dismissal are enabled.',
                })
              }
            >
              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              Trigger toast
            </Button>

            <Dialog>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm">
                  Open dialog
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Modal Dialog Primitive</DialogTitle>
                  <DialogDescription>
                    Accessible modal overlay with backdrop blur, Escape dismissal, and scroll
                    containment built on Radix Dialog and SnapScan design tokens.
                  </DialogDescription>
                </DialogHeader>
                <div className="rounded-lg border border-border bg-muted/50 p-3 text-xs text-muted-foreground">
                  No business mutations run here during Phase 01.
                </div>
                <DialogFooter>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      toast({
                        variant: 'success',
                        title: 'Dialog action verified',
                        description: 'Interactive overlays operate cleanly in both themes.',
                      })
                    }
                  >
                    Confirm test
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="secondary" size="sm">
                  Density: {selectedDensity}
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuLabel>Menu primitive</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {(['Balanced', 'Compact'] as const).map((density) => (
                  <DropdownMenuItem
                    key={density}
                    onClick={() => setSelectedDensity(density)}
                    className="justify-between"
                  >
                    <span>{density}</span>
                    {selectedDensity === density ? (
                      <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    ) : null}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Show foundation tooltip">
                  <HelpCircle className="h-4 w-4" aria-hidden="true" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                Tooltips inherit surface contrast tokens in both light and dark schemes.
              </TooltipContent>
            </Tooltip>
          </div>

          <form
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            className="space-y-3 rounded-xl border border-border bg-muted/30 p-4"
          >
            <FormField
              id="slug-foundation-input"
              label="Form & Zod Validation Primitive"
              hint="Client-side schema check only (no network submission in Phase 01)."
              error={errors.slug?.message}
            >
              <div className="flex gap-2">
                <Input
                  id="slug-foundation-input"
                  placeholder="e.g. roastery-corner"
                  aria-invalid={Boolean(errors.slug)}
                  aria-describedby={
                    errors.slug ? 'slug-foundation-input-error' : 'slug-foundation-input-hint'
                  }
                  {...register('slug')}
                />
                <Button type="submit" variant="outline">
                  Validate
                </Button>
              </div>
            </FormField>
          </form>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Reusable State Surfaces
            </span>
            <div className="inline-flex rounded-lg border border-border bg-muted p-0.5">
              {(['empty', 'loading', 'error'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setSelectedSurface(tab)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors cursor-pointer ${
                    selectedSurface === tab
                      ? 'bg-card text-foreground shadow-[var(--shadow-xs)]'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          {selectedSurface === 'empty' ? (
            <EmptyState
              icon={<Sparkles className="h-5 w-5" aria-hidden="true" />}
              title="Empty state foundation"
              description="Prepared for zero-data screens across future menu lists, social links, and admin queues."
            />
          ) : selectedSurface === 'loading' ? (
            <div className="rounded-xl border border-border bg-card p-5 space-y-4">
              <LoadingState label="Async spinner state" />
              <LoadingState variant="skeleton" label="Skeleton loader preview" />
            </div>
          ) : (
            <ErrorState
              title="Error state foundation"
              message="Consistent error presentation with error code, request ID correlation, and retry affordance."
              code="SERVICE_UNAVAILABLE"
              requestId="req-preview-01"
              onRetry={() =>
                toast({
                  title: 'Retry callback triggered',
                  description: 'Error boundaries and query retries share this pattern.',
                })
              }
            />
          )}
        </div>
      </CardContent>
    </Card>
  );
}
