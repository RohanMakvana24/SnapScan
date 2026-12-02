import type { DefaultMenuView, MenuSettingsDto } from '@snapscan/shared';

export interface MenuSettingsRecord {
  id: string;
  businessId: string;
  showProductImages: boolean;
  showDescriptions: boolean;
  showDietaryIndicators: boolean;
  showUnavailableItems: boolean;
  showFeaturedItems: boolean;
  showSocialLinks: boolean;
  defaultMenuView: DefaultMenuView;
  createdAt: Date;
  updatedAt: Date;
}

export type MenuSettingsDtoMapper = (record: MenuSettingsRecord) => MenuSettingsDto;
