import type { BusinessStatus, PublicationStatus, UserStatus } from '@snapscan/shared';
import { Badge } from '@/components/ui/badge';

export function BusinessStatusBadge({
  status,
  archivedAt,
}: {
  status: BusinessStatus;
  archivedAt?: string | null;
}) {
  if (archivedAt) {
    return <Badge variant="neutral">Archived</Badge>;
  }
  if (status === 'ACTIVE') {
    return <Badge variant="success">Active</Badge>;
  }
  if (status === 'SUSPENDED') {
    return <Badge variant="error">Suspended</Badge>;
  }
  return <Badge variant="warning">Inactive</Badge>;
}

export function PublicationStatusBadge({ status }: { status: PublicationStatus }) {
  if (status === 'PUBLISHED') {
    return <Badge variant="success">Published</Badge>;
  }
  if (status === 'UNPUBLISHED') {
    return <Badge variant="warning">Unpublished</Badge>;
  }
  return <Badge variant="neutral">Draft</Badge>;
}

export function UserStatusBadge({ status }: { status: UserStatus }) {
  if (status === 'ACTIVE') {
    return <Badge variant="success">Active</Badge>;
  }
  if (status === 'SUSPENDED') {
    return <Badge variant="error">Suspended</Badge>;
  }
  return <Badge variant="warning">Inactive</Badge>;
}
