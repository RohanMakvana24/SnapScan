-- AlterTable
ALTER TABLE `media_assets` MODIFY `purpose` ENUM('BUSINESS_LOGO', 'BUSINESS_COVER', 'MENU_CATEGORY_IMAGE', 'MENU_ITEM_IMAGE') NOT NULL;

-- CreateTable
CREATE TABLE `menu_categories` (
    `id` CHAR(36) NOT NULL,
    `businessId` CHAR(36) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `slug` VARCHAR(120) NOT NULL,
    `description` VARCHAR(500) NULL,
    `imageAssetId` CHAR(36) NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `archivedAt` DATETIME(3) NULL,

    INDEX `menu_categories_businessId_archivedAt_sortOrder_idx`(`businessId`, `archivedAt`, `sortOrder`),
    INDEX `menu_categories_businessId_isActive_archivedAt_idx`(`businessId`, `isActive`, `archivedAt`),
    UNIQUE INDEX `menu_categories_businessId_slug_key`(`businessId`, `slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `menu_items` (
    `id` CHAR(36) NOT NULL,
    `businessId` CHAR(36) NOT NULL,
    `categoryId` CHAR(36) NOT NULL,
    `name` VARCHAR(160) NOT NULL,
    `slug` VARCHAR(160) NOT NULL,
    `description` TEXT NULL,
    `basePrice` DECIMAL(10, 2) NOT NULL,
    `compareAtPrice` DECIMAL(10, 2) NULL,
    `imageAssetId` CHAR(36) NULL,
    `dietaryType` ENUM('VEG', 'NON_VEG', 'EGG', 'VEGAN', 'NOT_APPLICABLE') NOT NULL DEFAULT 'NOT_APPLICABLE',
    `pricingType` ENUM('FIXED', 'VARIANT_BASED') NOT NULL DEFAULT 'FIXED',
    `unitLabel` VARCHAR(40) NULL,
    `availabilityStatus` ENUM('AVAILABLE', 'OUT_OF_STOCK', 'TEMPORARILY_UNAVAILABLE') NOT NULL DEFAULT 'AVAILABLE',
    `isFeatured` BOOLEAN NOT NULL DEFAULT false,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `archivedAt` DATETIME(3) NULL,

    INDEX `menu_items_businessId_categoryId_archivedAt_sortOrder_idx`(`businessId`, `categoryId`, `archivedAt`, `sortOrder`),
    INDEX `menu_items_businessId_archivedAt_isActive_availabilityStatus_idx`(`businessId`, `archivedAt`, `isActive`, `availabilityStatus`),
    INDEX `menu_items_businessId_isFeatured_archivedAt_idx`(`businessId`, `isFeatured`, `archivedAt`),
    INDEX `menu_items_businessId_dietaryType_archivedAt_idx`(`businessId`, `dietaryType`, `archivedAt`),
    UNIQUE INDEX `menu_items_businessId_slug_key`(`businessId`, `slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `menu_item_variants` (
    `id` CHAR(36) NOT NULL,
    `businessId` CHAR(36) NOT NULL,
    `menuItemId` CHAR(36) NOT NULL,
    `name` VARCHAR(80) NOT NULL,
    `price` DECIMAL(10, 2) NOT NULL,
    `compareAtPrice` DECIMAL(10, 2) NULL,
    `unitLabel` VARCHAR(40) NULL,
    `availabilityStatus` ENUM('AVAILABLE', 'OUT_OF_STOCK', 'TEMPORARILY_UNAVAILABLE') NOT NULL DEFAULT 'AVAILABLE',
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `menu_item_variants_menuItemId_sortOrder_idx`(`menuItemId`, `sortOrder`),
    INDEX `menu_item_variants_businessId_menuItemId_isActive_idx`(`businessId`, `menuItemId`, `isActive`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `social_links` (
    `id` CHAR(36) NOT NULL,
    `businessId` CHAR(36) NOT NULL,
    `platform` ENUM('INSTAGRAM', 'FACEBOOK', 'YOUTUBE', 'WHATSAPP', 'THREADS', 'LINKEDIN', 'X', 'WEBSITE', 'OTHER') NOT NULL,
    `label` VARCHAR(80) NOT NULL,
    `url` VARCHAR(500) NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `social_links_businessId_sortOrder_idx`(`businessId`, `sortOrder`),
    INDEX `social_links_businessId_isActive_sortOrder_idx`(`businessId`, `isActive`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `menu_settings` (
    `id` CHAR(36) NOT NULL,
    `businessId` CHAR(36) NOT NULL,
    `showProductImages` BOOLEAN NOT NULL DEFAULT true,
    `showDescriptions` BOOLEAN NOT NULL DEFAULT true,
    `showDietaryIndicators` BOOLEAN NOT NULL DEFAULT true,
    `showUnavailableItems` BOOLEAN NOT NULL DEFAULT true,
    `showFeaturedItems` BOOLEAN NOT NULL DEFAULT true,
    `showSocialLinks` BOOLEAN NOT NULL DEFAULT true,
    `defaultMenuView` ENUM('GRID', 'LIST') NOT NULL DEFAULT 'GRID',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `menu_settings_businessId_key`(`businessId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `menu_categories` ADD CONSTRAINT `menu_categories_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `businesses`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `menu_categories` ADD CONSTRAINT `menu_categories_imageAssetId_fkey` FOREIGN KEY (`imageAssetId`) REFERENCES `media_assets`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `menu_items` ADD CONSTRAINT `menu_items_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `businesses`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `menu_items` ADD CONSTRAINT `menu_items_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `menu_categories`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `menu_items` ADD CONSTRAINT `menu_items_imageAssetId_fkey` FOREIGN KEY (`imageAssetId`) REFERENCES `media_assets`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `menu_item_variants` ADD CONSTRAINT `menu_item_variants_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `businesses`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `menu_item_variants` ADD CONSTRAINT `menu_item_variants_menuItemId_fkey` FOREIGN KEY (`menuItemId`) REFERENCES `menu_items`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `social_links` ADD CONSTRAINT `social_links_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `businesses`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `menu_settings` ADD CONSTRAINT `menu_settings_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `businesses`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
