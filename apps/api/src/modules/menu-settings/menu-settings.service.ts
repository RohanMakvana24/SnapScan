import type {
  BusinessMenuBundleDto,
  MenuSettingsDto,
  PublicBusinessMenuDto,
  PublicMenuCategoryDto,
  PublicMenuItemDto,
} from '@snapscan/shared';
import { prisma } from '../../core/database/prisma';
import { NotFoundError } from '../../core/errors/app-error';
import { resolveStorageUrl } from '../../integrations/storage/storage.service';
import { recordAuditEvent } from '../audit/audit.service';
import { AUDIT_ACTIONS } from '../audit/audit.types';
import { mapPublicBusinessProfileToDto } from '../businesses/business.mappers';
import { BusinessRepository } from '../businesses/business.repository';
import { MenuCategoryRepository } from '../menu-categories/menu-category.repository';
import { mapMenuCategoryToDto } from '../menu-categories/menu-category.service';
import {
  assertAuthorizedMenuBusiness,
  assertBusinessNotArchived,
  formatDecimalFixed,
  minDecimal,
  type ActorBusinessContext,
} from '../menu-categories/menu-shared.utils';
import { MENU_ITEM_SELECT, MenuItemRepository } from '../menu-items/menu-item.repository';
import { mapMenuItemToDto } from '../menu-items/menu-item.service';
import { SocialLinkRepository } from '../social-links/social-link.repository';
import { mapSocialLinkToDto } from '../social-links/social-link.service';
import { MenuSettingsRepository } from './menu-settings.repository';
import type { MenuSettingsRecord } from './menu-settings.types';
import {
  updateMenuSettingsBodySchema,
  type UpdateMenuSettingsInput,
} from './menu-settings.validation';

export function buildDefaultMenuSettingsDto(businessId: string): MenuSettingsDto {
  return {
    id: `default-${businessId}`,
    businessId,
    showProductImages: true,
    showDescriptions: true,
    showDietaryIndicators: true,
    showUnavailableItems: true,
    showFeaturedItems: true,
    showSocialLinks: true,
    defaultMenuView: 'GRID',
    updatedAt: new Date(0).toISOString(),
  };
}

export function mapMenuSettingsToDto(record: MenuSettingsRecord): MenuSettingsDto {
  return {
    id: record.id,
    businessId: record.businessId,
    showProductImages: record.showProductImages,
    showDescriptions: record.showDescriptions,
    showDietaryIndicators: record.showDietaryIndicators,
    showUnavailableItems: record.showUnavailableItems,
    showFeaturedItems: record.showFeaturedItems,
    showSocialLinks: record.showSocialLinks,
    defaultMenuView: record.defaultMenuView,
    updatedAt: record.updatedAt.toISOString(),
  };
}

export class MenuSettingsService {
  constructor(
    private readonly repository = new MenuSettingsRepository(),
    private readonly businessRepository = new BusinessRepository(),
    private readonly categoryRepository = new MenuCategoryRepository(),
    private readonly itemRepository = new MenuItemRepository(),
    private readonly socialLinkRepository = new SocialLinkRepository(),
  ) {}

  public async getSettings(ctx: ActorBusinessContext): Promise<MenuSettingsDto> {
    await assertAuthorizedMenuBusiness(ctx);
    const existing = await this.repository.findByBusinessId(ctx.businessId);
    return existing ? mapMenuSettingsToDto(existing) : buildDefaultMenuSettingsDto(ctx.businessId);
  }

  public async updateSettings(
    ctx: ActorBusinessContext,
    rawInput: UpdateMenuSettingsInput,
  ): Promise<MenuSettingsDto> {
    await assertAuthorizedMenuBusiness(ctx);
    const input = updateMenuSettingsBodySchema.parse(rawInput);

    const saved = await prisma.$transaction(async (tx) => {
      await assertBusinessNotArchived(ctx.businessId, tx);
      const before = await this.repository.findByBusinessId(ctx.businessId, tx);
      const after = await this.repository.upsertForBusiness(ctx.businessId, input, tx);

      await recordAuditEvent(
        {
          actorId: ctx.actorId,
          businessId: ctx.businessId,
          action: AUDIT_ACTIONS.MENU_SETTINGS_UPDATED,
          entityType: 'menu_settings',
          entityId: after.id,
          metadata: {
            before: before
              ? mapMenuSettingsToDto(before)
              : buildDefaultMenuSettingsDto(ctx.businessId),
            after: mapMenuSettingsToDto(after),
          },
          requestId: ctx.requestId,
        },
        tx,
      );

      return after;
    });

    return mapMenuSettingsToDto(saved);
  }

  public async getBusinessMenu(ctx: ActorBusinessContext): Promise<BusinessMenuBundleDto> {
    await assertAuthorizedMenuBusiness(ctx);

    const [categories, items, settingsRecord, socialLinks] = await Promise.all([
      this.categoryRepository.findManyByBusiness(ctx.businessId, { includeArchived: false }),
      this.itemRepository.findAllNonArchivedForBusiness(ctx.businessId),
      this.repository.findByBusinessId(ctx.businessId),
      this.socialLinkRepository.findManyByBusiness(ctx.businessId),
    ]);

    return {
      businessId: ctx.businessId,
      categories: categories.map(mapMenuCategoryToDto),
      items: items.map(mapMenuItemToDto),
      settings: settingsRecord
        ? mapMenuSettingsToDto(settingsRecord)
        : buildDefaultMenuSettingsDto(ctx.businessId),
      socialLinks: socialLinks.map(mapSocialLinkToDto),
    };
  }

  public async getPublicBusinessMenu(slug: string): Promise<PublicBusinessMenuDto> {
    const cleanSlug = slug.trim().toLowerCase();
    const businessRecord = await this.businessRepository.findPublicBusinessBySlug(cleanSlug);
    if (!businessRecord) {
      throw new NotFoundError('Business menu is not available');
    }

    const [settingsRecord, categoryRecords, itemRecords, socialRecords] = await Promise.all([
      this.repository.findByBusinessId(businessRecord.id),
      this.categoryRepository.findManyByBusiness(businessRecord.id, {
        includeArchived: false,
        activeOnly: true,
      }),
      prisma.menuItem.findMany({
        where: {
          businessId: businessRecord.id,
          isActive: true,
          archivedAt: null,
          category: {
            isActive: true,
            archivedAt: null,
          },
        },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        select: MENU_ITEM_SELECT,
      }),
      this.socialLinkRepository.findManyByBusiness(businessRecord.id, { activeOnly: true }),
    ]);

    const settingsDto = settingsRecord
      ? mapMenuSettingsToDto(settingsRecord)
      : buildDefaultMenuSettingsDto(businessRecord.id);

    const publicSettings: PublicBusinessMenuDto['settings'] = {
      showProductImages: settingsDto.showProductImages,
      showDescriptions: settingsDto.showDescriptions,
      showDietaryIndicators: settingsDto.showDietaryIndicators,
      showUnavailableItems: settingsDto.showUnavailableItems,
      showFeaturedItems: settingsDto.showFeaturedItems,
      showSocialLinks: settingsDto.showSocialLinks,
      defaultMenuView: settingsDto.defaultMenuView,
    };

    const visibleItems: PublicMenuItemDto[] = itemRecords
      .filter(
        (item) => publicSettings.showUnavailableItems || item.availabilityStatus === 'AVAILABLE',
      )
      .map((item) => {
        const activeVariants = item.variants.filter((v) => v.isActive);
        const startingDecimal =
          item.pricingType === 'VARIANT_BASED' && activeVariants.length > 0
            ? minDecimal(activeVariants.map((v) => v.price))
            : item.basePrice;

        return {
          id: item.id,
          categoryId: item.categoryId,
          name: item.name,
          slug: item.slug,
          description: publicSettings.showDescriptions ? item.description : null,
          basePrice: formatDecimalFixed(item.basePrice),
          startingPrice: formatDecimalFixed(startingDecimal),
          compareAtPrice: item.compareAtPrice ? formatDecimalFixed(item.compareAtPrice) : null,
          imageUrl:
            publicSettings.showProductImages && item.imageAsset
              ? resolveStorageUrl({
                  id: item.imageAsset.id,
                  provider: item.imageAsset.storageProvider,
                  storageKey: item.imageAsset.storageKey,
                })
              : null,
          dietaryType: publicSettings.showDietaryIndicators ? item.dietaryType : 'NOT_APPLICABLE',
          pricingType: item.pricingType,
          unitLabel: item.unitLabel,
          availabilityStatus: item.availabilityStatus,
          isFeatured: item.isFeatured,
          sortOrder: item.sortOrder,
          variants: activeVariants.map((v) => ({
            id: v.id,
            name: v.name,
            price: formatDecimalFixed(v.price),
            compareAtPrice: v.compareAtPrice ? formatDecimalFixed(v.compareAtPrice) : null,
            unitLabel: v.unitLabel,
            availabilityStatus: v.availabilityStatus,
            sortOrder: v.sortOrder,
          })),
        };
      });

    const itemsByCategory = new Map<string, PublicMenuItemDto[]>();
    for (const item of visibleItems) {
      const list = itemsByCategory.get(item.categoryId) ?? [];
      list.push(item);
      itemsByCategory.set(item.categoryId, list);
    }

    const categories: PublicMenuCategoryDto[] = categoryRecords.map((cat) => ({
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      description: publicSettings.showDescriptions ? cat.description : null,
      imageUrl:
        publicSettings.showProductImages && cat.imageAsset
          ? resolveStorageUrl({
              id: cat.imageAsset.id,
              provider: cat.imageAsset.storageProvider,
              storageKey: cat.imageAsset.storageKey,
            })
          : null,
      sortOrder: cat.sortOrder,
      items: itemsByCategory.get(cat.id) ?? [],
    }));

    const featuredItems = publicSettings.showFeaturedItems
      ? visibleItems.filter((item) => item.isFeatured)
      : [];

    const socialLinks = publicSettings.showSocialLinks
      ? socialRecords.map((link) => ({
          id: link.id,
          platform: link.platform,
          label: link.label,
          url: link.url,
          sortOrder: link.sortOrder,
        }))
      : [];

    return {
      business: mapPublicBusinessProfileToDto(businessRecord),
      settings: publicSettings,
      categories,
      featuredItems,
      socialLinks,
    };
  }
}
