import {
  Briefcase,
  Camera,
  Globe,
  Link2,
  MessageCircle,
  PlaySquare,
  Share2,
  Star,
} from 'lucide-react';
import type { AvailabilityStatus, DietaryType, SocialPlatform } from '@snapscan/shared';
import { Badge } from '@/components/ui/badge';

export const DIETARY_META: Record<DietaryType, { label: string }> = {
  VEG: { label: 'Veg' },
  NON_VEG: { label: 'Non-Veg' },
  VEGAN: { label: 'Vegan' },
  EGG: { label: 'Contains Egg' },
  NOT_APPLICABLE: { label: 'Not Applicable' },
};

export function DietaryIndicator({
  dietaryType,
  compact = false,
}: {
  dietaryType: DietaryType;
  compact?: boolean;
}) {
  if (dietaryType === 'NOT_APPLICABLE') {
    return null;
  }

  const config: Record<
    Exclude<DietaryType, 'NOT_APPLICABLE'>,
    { label: string; borderColor: string; dotColor: string }
  > = {
    VEG: { label: 'Veg', borderColor: 'border-emerald-700', dotColor: 'bg-emerald-700' },
    VEGAN: { label: 'Vegan', borderColor: 'border-teal-700', dotColor: 'bg-teal-700' },
    EGG: { label: 'Contains Egg', borderColor: 'border-amber-600', dotColor: 'bg-amber-600' },
    NON_VEG: { label: 'Non-Veg', borderColor: 'border-rose-700', dotColor: 'bg-rose-700' },
  };

  const entry = config[dietaryType];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded border border-border bg-card px-1.5 py-0.5 text-[11px] font-medium text-foreground"
      title={entry.label}
    >
      <span
        aria-hidden="true"
        className={`flex h-3 w-3 items-center justify-center rounded-[2px] border ${entry.borderColor}`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${entry.dotColor}`} />
      </span>
      {!compact ? <span>{entry.label}</span> : null}
    </span>
  );
}

export function AvailabilityBadge({ status }: { status: AvailabilityStatus }) {
  if (status === 'AVAILABLE') {
    return <Badge variant="success">Available</Badge>;
  }
  if (status === 'OUT_OF_STOCK') {
    return <Badge variant="error">Out of Stock</Badge>;
  }
  return <Badge variant="warning">Temp. Unavailable</Badge>;
}

export function FeaturedBadge() {
  return (
    <Badge variant="default" className="gap-1">
      <Star className="h-3 w-3 fill-current" aria-hidden="true" />
      Featured
    </Badge>
  );
}

export const SOCIAL_PLATFORM_META: Record<
  SocialPlatform,
  {
    name: string;
    placeholder: string;
    accentClass: string;
    icon: typeof Globe;
  }
> = {
  INSTAGRAM: {
    name: 'Instagram',
    placeholder: 'https://instagram.com/yourhandle',
    accentClass: 'bg-pink-500/12 text-pink-700 dark:text-pink-300 border-pink-500/25',
    icon: Camera,
  },
  FACEBOOK: {
    name: 'Facebook',
    placeholder: 'https://facebook.com/yourpage',
    accentClass: 'bg-blue-500/12 text-blue-700 dark:text-blue-300 border-blue-500/25',
    icon: Share2,
  },
  YOUTUBE: {
    name: 'YouTube',
    placeholder: 'https://youtube.com/@yourchannel',
    accentClass: 'bg-red-500/12 text-red-700 dark:text-red-300 border-red-500/25',
    icon: PlaySquare,
  },
  WHATSAPP: {
    name: 'WhatsApp',
    placeholder: 'https://wa.me/919876543210',
    accentClass: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
    icon: MessageCircle,
  },
  THREADS: {
    name: 'Threads',
    placeholder: 'https://threads.net/@yourhandle',
    accentClass: 'bg-neutral-500/12 text-foreground border-border',
    icon: Share2,
  },
  LINKEDIN: {
    name: 'LinkedIn',
    placeholder: 'https://linkedin.com/company/yourcompany',
    accentClass: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25',
    icon: Briefcase,
  },
  X: {
    name: 'X (Twitter)',
    placeholder: 'https://x.com/yourhandle',
    accentClass: 'bg-neutral-500/12 text-foreground border-border',
    icon: Share2,
  },
  WEBSITE: {
    name: 'Website',
    placeholder: 'https://yourbusiness.example',
    accentClass: 'bg-primary/12 text-primary border-primary/25',
    icon: Globe,
  },
  OTHER: {
    name: 'Custom Link',
    placeholder: 'https://example.com',
    accentClass: 'bg-muted text-foreground border-border',
    icon: Link2,
  },
};

export function SocialPlatformBadge({ platform }: { platform: SocialPlatform }) {
  const meta = SOCIAL_PLATFORM_META[platform];
  const Icon = meta.icon;
  return (
    <span
      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${meta.accentClass}`}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
    </span>
  );
}
