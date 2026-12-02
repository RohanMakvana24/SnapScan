-- AlterTable
ALTER TABLE `businesses` ADD COLUMN `archivedAt` DATETIME(3) NULL,
    ADD COLUMN `categoryId` CHAR(36) NULL,
    ADD COLUMN `createdBy` CHAR(36) NULL,
    ADD COLUMN `currency` VARCHAR(10) NOT NULL DEFAULT 'INR',
    ADD COLUMN `defaultLanguage` VARCHAR(16) NOT NULL DEFAULT 'en',
    ADD COLUMN `description` TEXT NULL,
    ADD COLUMN `email` VARCHAR(255) NULL,
    ADD COLUMN `phone` VARCHAR(32) NULL,
    ADD COLUMN `publicationStatus` ENUM('DRAFT', 'PUBLISHED', 'UNPUBLISHED') NOT NULL DEFAULT 'DRAFT',
    ADD COLUMN `publishedAt` DATETIME(3) NULL,
    ADD COLUMN `tagline` VARCHAR(180) NULL,
    ADD COLUMN `timezone` VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
    ADD COLUMN `websiteUrl` VARCHAR(500) NULL,
    ADD COLUMN `whatsappNumber` VARCHAR(32) NULL;

-- CreateTable
CREATE TABLE `business_categories` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `slug` VARCHAR(100) NOT NULL,
    `description` VARCHAR(255) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `business_categories_name_key`(`name`),
    UNIQUE INDEX `business_categories_slug_key`(`slug`),
    INDEX `business_categories_isActive_sortOrder_idx`(`isActive`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `business_addresses` (
    `id` CHAR(36) NOT NULL,
    `businessId` CHAR(36) NOT NULL,
    `addressLine1` VARCHAR(255) NOT NULL,
    `addressLine2` VARCHAR(255) NULL,
    `city` VARCHAR(100) NOT NULL,
    `state` VARCHAR(100) NOT NULL,
    `country` VARCHAR(100) NOT NULL DEFAULT 'India',
    `postalCode` VARCHAR(20) NOT NULL,
    `googleMapsUrl` VARCHAR(500) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `business_addresses_businessId_key`(`businessId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `business_brandings` (
    `id` CHAR(36) NOT NULL,
    `businessId` CHAR(36) NOT NULL,
    `logoAssetId` CHAR(36) NULL,
    `coverAssetId` CHAR(36) NULL,
    `primaryColor` VARCHAR(7) NOT NULL DEFAULT '#0F766E',
    `secondaryColor` VARCHAR(7) NOT NULL DEFAULT '#141413',
    `accentColor` VARCHAR(7) NOT NULL DEFAULT '#D97706',
    `appearanceMode` ENUM('LIGHT', 'DARK', 'SYSTEM') NOT NULL DEFAULT 'LIGHT',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `business_brandings_businessId_key`(`businessId`),
    UNIQUE INDEX `business_brandings_logoAssetId_key`(`logoAssetId`),
    UNIQUE INDEX `business_brandings_coverAssetId_key`(`coverAssetId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `business_hours` (
    `id` CHAR(36) NOT NULL,
    `businessId` CHAR(36) NOT NULL,
    `dayOfWeek` ENUM('MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY') NOT NULL,
    `openingTime` CHAR(5) NULL,
    `closingTime` CHAR(5) NULL,
    `closesNextDay` BOOLEAN NOT NULL DEFAULT false,
    `isClosed` BOOLEAN NOT NULL DEFAULT false,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `business_hours_businessId_dayOfWeek_sortOrder_idx`(`businessId`, `dayOfWeek`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `media_assets` (
    `id` CHAR(36) NOT NULL,
    `businessId` CHAR(36) NULL,
    `uploadSessionId` CHAR(36) NULL,
    `uploadedBy` CHAR(36) NOT NULL,
    `storageProvider` VARCHAR(20) NOT NULL,
    `storageKey` VARCHAR(255) NOT NULL,
    `originalFileName` VARCHAR(255) NOT NULL,
    `mimeType` VARCHAR(64) NOT NULL,
    `fileSize` INTEGER NOT NULL,
    `width` INTEGER NOT NULL,
    `height` INTEGER NOT NULL,
    `purpose` ENUM('BUSINESS_LOGO', 'BUSINESS_COVER') NOT NULL,
    `status` ENUM('PENDING', 'ACTIVE', 'DELETED') NOT NULL DEFAULT 'PENDING',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `media_assets_storageKey_key`(`storageKey`),
    INDEX `media_assets_businessId_purpose_status_idx`(`businessId`, `purpose`, `status`),
    INDEX `media_assets_uploadSessionId_status_idx`(`uploadSessionId`, `status`),
    INDEX `media_assets_uploadedBy_status_idx`(`uploadedBy`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `businesses_categoryId_idx` ON `businesses`(`categoryId`);

-- CreateIndex
CREATE INDEX `businesses_archivedAt_idx` ON `businesses`(`archivedAt`);

-- CreateIndex
CREATE INDEX `businesses_status_publicationStatus_archivedAt_idx` ON `businesses`(`status`, `publicationStatus`, `archivedAt`);

-- AddForeignKey
ALTER TABLE `businesses` ADD CONSTRAINT `businesses_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `business_categories`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `businesses` ADD CONSTRAINT `businesses_createdBy_fkey` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `business_addresses` ADD CONSTRAINT `business_addresses_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `businesses`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `business_brandings` ADD CONSTRAINT `business_brandings_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `businesses`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `business_brandings` ADD CONSTRAINT `business_brandings_logoAssetId_fkey` FOREIGN KEY (`logoAssetId`) REFERENCES `media_assets`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `business_brandings` ADD CONSTRAINT `business_brandings_coverAssetId_fkey` FOREIGN KEY (`coverAssetId`) REFERENCES `media_assets`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `business_hours` ADD CONSTRAINT `business_hours_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `businesses`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `media_assets` ADD CONSTRAINT `media_assets_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `businesses`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `media_assets` ADD CONSTRAINT `media_assets_uploadedBy_fkey` FOREIGN KEY (`uploadedBy`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
