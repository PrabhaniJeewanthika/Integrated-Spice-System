-- =============================================================================
-- Paradise Spices & Herbs — Integrated Spice System
-- MySQL / MariaDB Schema (XAMPP compatible)
-- Use this with phpMyAdmin or MySQL CLI on XAMPP
-- =============================================================================

CREATE DATABASE IF NOT EXISTS `spice_db` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `spice_db`;

-- =============================================================================
-- 1. AUTHENTICATION — accounts_user
-- =============================================================================
CREATE TABLE IF NOT EXISTS `accounts_user` (
    `id`           BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `password`     VARCHAR(128) NOT NULL,
    `last_login`   DATETIME NULL,
    `is_superuser` TINYINT(1) NOT NULL DEFAULT 0,
    `username`     VARCHAR(150) NOT NULL UNIQUE,
    `first_name`   VARCHAR(150) NOT NULL DEFAULT '',
    `last_name`    VARCHAR(150) NOT NULL DEFAULT '',
    `email`        VARCHAR(254) NOT NULL DEFAULT '',
    `is_staff`     TINYINT(1) NOT NULL DEFAULT 0,
    `is_active`    TINYINT(1) NOT NULL DEFAULT 1,
    `date_joined`  DATETIME NOT NULL,
    `role`         VARCHAR(32) NOT NULL DEFAULT 'STAFF',
    `mfa_enabled`  TINYINT(1) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
-- role choices: ADMIN | STAFF | VIEWER

-- =============================================================================
-- 2. RAW MATERIALS
-- =============================================================================
CREATE TABLE IF NOT EXISTS `raw_materials_rawmaterial` (
    `id`            BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `name`          VARCHAR(200) NOT NULL UNIQUE,
    `barcode`       VARCHAR(100) NULL UNIQUE,
    `unit`          VARCHAR(20) NOT NULL DEFAULT 'kg',
    `category`      VARCHAR(50) NOT NULL DEFAULT '',
    `description`   TEXT NOT NULL,
    `image`         VARCHAR(255) NULL,
    `current_stock` DECIMAL(12,3) NOT NULL DEFAULT 0,
    `reorder_level` DECIMAL(12,3) NOT NULL DEFAULT 0,
    `safety_stock`  DECIMAL(12,3) NOT NULL DEFAULT 0,
    `expiry_date`   DATE NULL,
    `created_at`    DATETIME NOT NULL,
    `updated_at`    DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
-- unit: kg | g | L | ml | units | bags
-- category: whole_spice | ground_spice | herb | seed | blend | additive | packaging | other

CREATE TABLE IF NOT EXISTS `raw_materials_rawmaterialmovement` (
    `id`              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `material_id`     BIGINT NOT NULL,
    `movement_type`   VARCHAR(12) NOT NULL,
    `quantity`        DECIMAL(12,3) NOT NULL,
    `date`            DATE NOT NULL,
    `reason`          VARCHAR(500) NOT NULL DEFAULT '',
    `recorded_by_id`  BIGINT NULL,
    `created_at`      DATETIME NOT NULL,
    CONSTRAINT `fk_movement_material` FOREIGN KEY (`material_id`) REFERENCES `raw_materials_rawmaterial`(`id`),
    CONSTRAINT `fk_movement_user` FOREIGN KEY (`recorded_by_id`) REFERENCES `accounts_user`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
-- movement_type: IN | OUT | ADJUSTMENT | TRANSFER

CREATE INDEX `rm_movement_material_idx` ON `raw_materials_rawmaterialmovement`(`material_id`);

-- =============================================================================
-- 3. SUPPLIERS
-- =============================================================================
CREATE TABLE IF NOT EXISTS `suppliers_supplier` (
    `id`                BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `name`              VARCHAR(200) NOT NULL UNIQUE,
    `phone`             VARCHAR(20) NOT NULL,
    `email`             VARCHAR(254) NOT NULL DEFAULT '',
    `address`           TEXT NOT NULL,
    `reliability_score` DECIMAL(4,1) NOT NULL DEFAULT 5.0,
    `is_active`         TINYINT(1) NOT NULL DEFAULT 1,
    `notes`             TEXT NOT NULL,
    `created_at`        DATETIME NOT NULL,
    `updated_at`        DATETIME NOT NULL,
    CONSTRAINT `chk_reliability` CHECK (`reliability_score` >= 0 AND `reliability_score` <= 10)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `suppliers_suppliermaterialprice` (
    `id`             BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `supplier_id`    BIGINT NOT NULL,
    `material_id`    BIGINT NOT NULL,
    `unit_price`     DECIMAL(10,2) NOT NULL,
    `availability`   VARCHAR(20) NOT NULL DEFAULT 'IN_STOCK',
    `lead_time_days` INT NOT NULL DEFAULT 3,
    `updated_at`     DATETIME NOT NULL,
    UNIQUE KEY `uniq_supplier_material` (`supplier_id`, `material_id`),
    CONSTRAINT `fk_price_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers_supplier`(`id`),
    CONSTRAINT `fk_price_material` FOREIGN KEY (`material_id`) REFERENCES `raw_materials_rawmaterial`(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
-- availability: IN_STOCK | LIMITED | OUT_OF_STOCK

CREATE TABLE IF NOT EXISTS `suppliers_smslog` (
    `id`            BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `supplier_id`   BIGINT NULL,
    `material_id`   BIGINT NULL,
    `phone`         VARCHAR(20) NOT NULL,
    `message`       TEXT NOT NULL,
    `status`        VARCHAR(10) NOT NULL DEFAULT 'PENDING',
    `error_message` TEXT NOT NULL,
    `sent_at`       DATETIME NOT NULL,
    CONSTRAINT `fk_smslog_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers_supplier`(`id`) ON DELETE SET NULL,
    CONSTRAINT `fk_smslog_material` FOREIGN KEY (`material_id`) REFERENCES `raw_materials_rawmaterial`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
-- status: SENT | FAILED | PENDING

-- =============================================================================
-- 4. PRODUCTS
-- =============================================================================
CREATE TABLE IF NOT EXISTS `products_product` (
    `id`              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `name`            VARCHAR(200) NOT NULL UNIQUE,
    `barcode`         VARCHAR(100) NULL UNIQUE,
    `category`        VARCHAR(50) NOT NULL DEFAULT 'other',
    `description`     TEXT NOT NULL,
    `unit`            VARCHAR(20) NOT NULL DEFAULT 'packets',
    `selling_price`   DECIMAL(10,2) NOT NULL DEFAULT 0,
    `cost_price`      DECIMAL(10,2) NOT NULL DEFAULT 0,
    `current_stock`   DECIMAL(12,3) NOT NULL DEFAULT 0,
    `min_stock_level` DECIMAL(12,3) NOT NULL DEFAULT 0,
    `image`           VARCHAR(255) NULL,
    `created_at`      DATETIME NOT NULL,
    `updated_at`      DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
-- category: curry_powder | whole_spice | chilli | herb | seed | blend | other
-- unit: kg | g | packets | bottles | jars | units

CREATE TABLE IF NOT EXISTS `products_recipe` (
    `id`                BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `product_id`        BIGINT NOT NULL,
    `material_id`       BIGINT NOT NULL,
    `quantity_per_unit` DECIMAL(12,4) NOT NULL,
    UNIQUE KEY `uniq_recipe` (`product_id`, `material_id`),
    CONSTRAINT `fk_recipe_product` FOREIGN KEY (`product_id`) REFERENCES `products_product`(`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_recipe_material` FOREIGN KEY (`material_id`) REFERENCES `raw_materials_rawmaterial`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =============================================================================
-- 5. PRODUCTION
-- =============================================================================
CREATE TABLE IF NOT EXISTS `production_productionbatch` (
    `id`            BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `product_id`    BIGINT NOT NULL,
    `planned_qty`   DECIMAL(12,3) NOT NULL,
    `actual_qty`    DECIMAL(12,3) NULL,
    `stage`         VARCHAR(20) NOT NULL DEFAULT 'MIXING',
    `schedule_date` DATE NULL,
    `notes`         TEXT NOT NULL,
    `started_at`    DATETIME NOT NULL,
    `completed_at`  DATETIME NULL,
    `created_by_id` BIGINT NULL,
    CONSTRAINT `fk_batch_product` FOREIGN KEY (`product_id`) REFERENCES `products_product`(`id`) ON DELETE RESTRICT,
    CONSTRAINT `fk_batch_user` FOREIGN KEY (`created_by_id`) REFERENCES `accounts_user`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
-- stage: MIXING | PACKAGING | QUALITY_CHECK | COMPLETED | CANCELLED

CREATE TABLE IF NOT EXISTS `production_qualitycheck` (
    `id`             BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `batch_id`       BIGINT NOT NULL UNIQUE,
    `inspector_id`   BIGINT NULL,
    `result`         VARCHAR(10) NOT NULL DEFAULT 'PENDING',
    `color_grade`    VARCHAR(2) NOT NULL DEFAULT '',
    `aroma_grade`    VARCHAR(2) NOT NULL DEFAULT '',
    `texture_grade`  VARCHAR(2) NOT NULL DEFAULT '',
    `moisture_pct`   DECIMAL(5,2) NULL,
    `foreign_matter` TINYINT(1) NOT NULL DEFAULT 0,
    `notes`          TEXT NOT NULL,
    `checked_at`     DATETIME NOT NULL,
    `updated_at`     DATETIME NOT NULL,
    CONSTRAINT `fk_qc_batch` FOREIGN KEY (`batch_id`) REFERENCES `production_productionbatch`(`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_qc_inspector` FOREIGN KEY (`inspector_id`) REFERENCES `accounts_user`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
-- result: PENDING | PASS | FAIL | REJECTED
-- grade: A | B | C | D

-- =============================================================================
-- 6. ORDERS (Customer Sales Orders)
-- =============================================================================
CREATE TABLE IF NOT EXISTS `orders_order` (
    `id`               BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `customer_name`    VARCHAR(200) NOT NULL,
    `customer_phone`   VARCHAR(20) NOT NULL DEFAULT '',
    `customer_email`   VARCHAR(254) NOT NULL DEFAULT '',
    `product_id`       BIGINT NOT NULL,
    `quantity`         DECIMAL(12,2) NOT NULL,
    `unit_price`       DECIMAL(10,2) NOT NULL DEFAULT 0,
    `total_amount`     DECIMAL(14,2) NOT NULL DEFAULT 0,
    `status`           VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    `payment_status`   VARCHAR(10) NOT NULL DEFAULT 'UNPAID',
    `payment_amount`   DECIMAL(14,2) NOT NULL DEFAULT 0,
    `order_date`       DATE NOT NULL,
    `delivery_date`    DATE NULL,
    `shipping_address` TEXT NOT NULL,
    `notes`            TEXT NOT NULL,
    `created_by_id`    BIGINT NULL,
    `created_at`       DATETIME NOT NULL,
    `updated_at`       DATETIME NOT NULL,
    CONSTRAINT `fk_order_product` FOREIGN KEY (`product_id`) REFERENCES `products_product`(`id`) ON DELETE RESTRICT,
    CONSTRAINT `fk_order_user` FOREIGN KEY (`created_by_id`) REFERENCES `accounts_user`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
-- status: PENDING | CONFIRMED | FULFILLED | CANCELLED
-- payment_status: UNPAID | PARTIAL | PAID | REFUNDED

CREATE INDEX `orders_order_date_idx` ON `orders_order`(`order_date`);
CREATE INDEX `orders_order_status_idx` ON `orders_order`(`status`);

-- =============================================================================
-- 7. PURCHASE ORDERS (Supplier Procurement)
-- =============================================================================
CREATE TABLE IF NOT EXISTS `purchases_purchaseorder` (
    `id`                BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `supplier_id`       BIGINT NOT NULL,
    `status`            VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    `order_date`        DATE NOT NULL,
    `expected_delivery` DATE NULL,
    `actual_delivery`   DATE NULL,
    `total_amount`      DECIMAL(14,2) NOT NULL DEFAULT 0,
    `notes`             TEXT NOT NULL,
    `created_by_id`     BIGINT NULL,
    `created_at`        DATETIME NOT NULL,
    `updated_at`        DATETIME NOT NULL,
    CONSTRAINT `fk_po_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers_supplier`(`id`) ON DELETE RESTRICT,
    CONSTRAINT `fk_po_user` FOREIGN KEY (`created_by_id`) REFERENCES `accounts_user`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
-- status: DRAFT | SENT | CONFIRMED | RECEIVED | CANCELLED

CREATE TABLE IF NOT EXISTS `purchases_purchaseorderitem` (
    `id`                BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `purchase_order_id` BIGINT NOT NULL,
    `material_id`       BIGINT NOT NULL,
    `quantity`          DECIMAL(12,3) NOT NULL,
    `unit_price`        DECIMAL(10,2) NOT NULL,
    `received_qty`      DECIMAL(12,3) NULL,
    CONSTRAINT `fk_poi_po` FOREIGN KEY (`purchase_order_id`) REFERENCES `purchases_purchaseorder`(`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_poi_material` FOREIGN KEY (`material_id`) REFERENCES `raw_materials_rawmaterial`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =============================================================================
-- 8. DEMAND & SUPPLY PREDICTIONS
-- =============================================================================
CREATE TABLE IF NOT EXISTS `predictions_demandprediction` (
    `id`            BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `product_id`    BIGINT NOT NULL,
    `year`          INT NOT NULL,
    `month`         INT NOT NULL,
    `predicted_qty` DECIMAL(12,2) NOT NULL,
    `actual_qty`    DECIMAL(12,2) NULL,
    `confidence`    INT NOT NULL DEFAULT 0,
    `model_used`    VARCHAR(50) NOT NULL DEFAULT 'EWMA+Seasonal',
    `history_used`  JSON NOT NULL,
    `created_at`    DATETIME NOT NULL,
    UNIQUE KEY `uniq_prediction` (`product_id`, `year`, `month`),
    CONSTRAINT `fk_pred_product` FOREIGN KEY (`product_id`) REFERENCES `products_product`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `predictions_supplyprediction` (
    `id`                      BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `demand_prediction_id`    BIGINT NOT NULL,
    `material_id`             BIGINT NOT NULL,
    `required_qty`            DECIMAL(12,3) NOT NULL,
    `current_stock`           DECIMAL(12,3) NOT NULL,
    `shortfall`               DECIMAL(12,3) NOT NULL,
    `recommended_supplier_id` BIGINT NULL,
    `created_at`              DATETIME NOT NULL,
    CONSTRAINT `fk_supply_demand` FOREIGN KEY (`demand_prediction_id`) REFERENCES `predictions_demandprediction`(`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_supply_material` FOREIGN KEY (`material_id`) REFERENCES `raw_materials_rawmaterial`(`id`) ON DELETE RESTRICT,
    CONSTRAINT `fk_supply_supplier` FOREIGN KEY (`recommended_supplier_id`) REFERENCES `suppliers_supplier`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =============================================================================
-- 9. NOTIFICATIONS
-- =============================================================================
CREATE TABLE IF NOT EXISTS `notifications_notification` (
    `id`             BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `type`           VARCHAR(22) NOT NULL DEFAULT 'SYSTEM',
    `status`         VARCHAR(10) NOT NULL DEFAULT 'UNREAD',
    `category`       VARCHAR(10) NOT NULL DEFAULT 'SYSTEM',
    `title`          VARCHAR(200) NOT NULL,
    `message`        TEXT NOT NULL,
    `recipient_name` VARCHAR(200) NOT NULL DEFAULT '',
    `material_id`    BIGINT NULL,
    `supplier_id`    BIGINT NULL,
    `sms_to`         VARCHAR(20) NOT NULL DEFAULT '',
    `sent_at`        DATETIME NULL,
    `email_to`       VARCHAR(254) NOT NULL DEFAULT '',
    `email_sent_at`  DATETIME NULL,
    `created_at`     DATETIME NOT NULL,
    `read_at`        DATETIME NULL,
    CONSTRAINT `fk_notif_material` FOREIGN KEY (`material_id`) REFERENCES `raw_materials_rawmaterial`(`id`) ON DELETE SET NULL,
    CONSTRAINT `fk_notif_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers_supplier`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =============================================================================
-- 10. BARCODES
-- =============================================================================
CREATE TABLE IF NOT EXISTS `barcodes_barcodelog` (
    `id`              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `barcode_value`   VARCHAR(200) NOT NULL,
    `scan_type`       VARCHAR(20) NOT NULL DEFAULT 'UNKNOWN',
    `action`          VARCHAR(20) NOT NULL DEFAULT 'LOOKUP',
    `status`          VARCHAR(20) NOT NULL DEFAULT 'SUCCESS',
    `product_id`      BIGINT NULL,
    `raw_material_id` BIGINT NULL,
    `quantity`        DECIMAL(10,3) NULL,
    `notes`           TEXT NOT NULL,
    `device_info`     VARCHAR(500) NOT NULL DEFAULT '',
    `scanned_by_id`   BIGINT NULL,
    `scanned_at`      DATETIME NOT NULL,
    CONSTRAINT `fk_bc_product` FOREIGN KEY (`product_id`) REFERENCES `products_product`(`id`) ON DELETE SET NULL,
    CONSTRAINT `fk_bc_material` FOREIGN KEY (`raw_material_id`) REFERENCES `raw_materials_rawmaterial`(`id`) ON DELETE SET NULL,
    CONSTRAINT `fk_bc_user` FOREIGN KEY (`scanned_by_id`) REFERENCES `accounts_user`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
-- scan_type: PRODUCT | RAW_MATERIAL | UNKNOWN
-- action: LOOKUP | STOCK_IN | STOCK_OUT
-- status: SUCCESS | NOT_FOUND | ERROR
