import type { SocialLinkDto, SocialPlatform } from '@snapscan/shared';

export interface SocialLinkRecord {
  id: string;
  businessId: string;
  platform: SocialPlatform;
  label: string;
  url: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type SocialLinkDtoMapper = (record: SocialLinkRecord) => SocialLinkDto;
