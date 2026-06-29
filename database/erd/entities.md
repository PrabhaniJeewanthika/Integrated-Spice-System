# Entity Relationship Diagram — Paradise Spices & Herbs

## Tables & Relationships

```
┌─────────────────────┐
│   accounts_user     │  (Custom Django user — roles: ADMIN / STAFF / VIEWER)
│─────────────────────│
│ id (PK)             │
│ username (unique)   │
│ email               │
│ role                │
│ is_staff / active   │
└──────────┬──────────┘
           │ created_by / recorded_by / inspector (FK → many tables)
           │
  ┌────────▼────────────────────────────────────────────────────────────┐
  │                       INVENTORY LAYER                               │
  └────────────────────────────────────────────────────────────────────-┘

┌──────────────────────────┐        ┌────────────────────────────┐
│ raw_materials_rawmaterial│        │    suppliers_supplier       │
│──────────────────────────│        │────────────────────────────│
│ id (PK)                  │        │ id (PK)                    │
│ name (unique)            │        │ name (unique)              │
│ barcode (unique)         │        │ phone / email / address    │
│ unit / category          │        │ reliability_score (0-10)   │
│ current_stock            │        │ is_active                  │
│ reorder_level            │        └────────────────────────────┘
│ safety_stock             │               │
│ expiry_date              │               │ M:N via suppliermaterialprice
└──────────┬───────────────┘               │
           │                    ┌──────────▼─────────────────┐
           │                    │ suppliers_suppliermaterialprice│
           │◄───────────────────│────────────────────────────│
           │                    │ supplier_id (FK)           │
           │                    │ material_id (FK)           │
           │                    │ unit_price / availability  │
           │                    │ lead_time_days             │
           │                    └────────────────────────────┘
           │
           │ M:N via products_recipe
           │
┌──────────▼───────────────┐        ┌────────────────────────────┐
│    products_product       │        │     products_recipe         │
│──────────────────────────│◄───────│────────────────────────────│
│ id (PK)                  │        │ product_id (FK)            │
│ name / barcode           │        │ material_id (FK)           │
│ category / unit          │        │ quantity_per_unit          │
│ selling_price            │        └────────────────────────────┘
│ cost_price               │
│ current_stock            │
│ min_stock_level          │
└──────────┬───────────────┘
           │
     ┌─────┼────────────────────────────────────┐
     │     │                                    │
     ▼     ▼                                    ▼
┌──────────────────────┐  ┌──────────────────────────────────────┐
│ production_productionbatch│ │          orders_order              │
│──────────────────────│  │──────────────────────────────────────│
│ id (PK)              │  │ id (PK)                              │
│ product_id (FK)      │  │ customer_name / phone / email        │
│ planned_qty          │  │ product_id (FK)                      │
│ actual_qty           │  │ quantity / unit_price / total_amount │
│ stage                │  │ status (PENDING→CONFIRMED→FULFILLED) │
│ schedule_date        │  │ payment_status / payment_amount      │
│ completed_at         │  │ order_date / delivery_date           │
└──────────┬───────────┘  └──────────────────────────────────────┘
           │
           ▼ (1:1)
┌──────────────────────┐
│ production_qualitycheck│
│──────────────────────│
│ batch_id (FK, unique)│
│ result (PASS/FAIL)   │
│ color/aroma/texture grade│
│ moisture_pct         │
│ foreign_matter       │
└──────────────────────┘


  ┌──────────────────────────────────────────────────────────────────┐
  │                    PROCUREMENT LAYER                              │
  └──────────────────────────────────────────────────────────────────┘

┌────────────────────────┐        ┌─────────────────────────────────┐
│ purchases_purchaseorder│        │   purchases_purchaseorderitem    │
│────────────────────────│◄───────│─────────────────────────────────│
│ id (PK)                │        │ purchase_order_id (FK)          │
│ supplier_id (FK)       │        │ material_id (FK)                │
│ status (DRAFT→RECEIVED)│        │ quantity / unit_price           │
│ order_date             │        │ received_qty                    │
│ expected_delivery      │        └─────────────────────────────────┘
│ total_amount           │
└────────────────────────┘
          │
          │ On RECEIVED: auto-increments raw_material.current_stock
          │ + creates raw_materials_rawmaterialmovement (IN)
          ▼


  ┌──────────────────────────────────────────────────────────────────┐
  │                 INTELLIGENCE / ANALYTICS LAYER                    │
  └──────────────────────────────────────────────────────────────────┘

┌──────────────────────────────┐       ┌─────────────────────────────┐
│ predictions_demandprediction  │       │ predictions_supplyprediction │
│──────────────────────────────│◄──────│─────────────────────────────│
│ product_id (FK)              │       │ demand_prediction_id (FK)   │
│ year / month                 │       │ material_id (FK)            │
│ predicted_qty / actual_qty   │       │ required_qty / shortfall    │
│ confidence / model_used      │       │ recommended_supplier_id (FK)│
└──────────────────────────────┘       └─────────────────────────────┘


  ┌──────────────────────────────────────────────────────────────────┐
  │                     OPERATIONS LAYER                              │
  └──────────────────────────────────────────────────────────────────┘

┌──────────────────────────┐    ┌──────────────────────────────────┐
│ notifications_notification│    │      barcodes_barcodelog         │
│──────────────────────────│    │──────────────────────────────────│
│ type / status / category │    │ barcode_value                    │
│ title / message          │    │ scan_type (PRODUCT/RAW_MATERIAL) │
│ material_id (FK, opt)    │    │ action (LOOKUP/STOCK_IN/OUT)     │
│ supplier_id (FK, opt)    │    │ product_id (FK, opt)             │
│ sms_to / email_to        │    │ raw_material_id (FK, opt)        │
│ sent_at / read_at        │    │ scanned_by_id (FK, opt)          │
└──────────────────────────┘    └──────────────────────────────────┘

┌──────────────────────────────────────┐
│  raw_materials_rawmaterialmovement   │
│──────────────────────────────────────│
│ material_id (FK)                     │
│ movement_type (IN/OUT/ADJUSTMENT)    │
│ quantity / date / reason             │
│ recorded_by_id (FK, opt)            │
└──────────────────────────────────────┘

┌────────────────────────┐    ┌────────────────────────────────────┐
│   suppliers_smslog     │    │   Raw Materials Movement           │
│────────────────────────│    │ (auto-created on:)                 │
│ supplier_id / phone    │    │  • purchase order RECEIVED         │
│ message / status       │    │  • production batch COMPLETED      │
│ sent_at                │    │  • manual stock adjustments        │
└────────────────────────┘    └────────────────────────────────────┘
```

## Key Business Rules

| Rule | Implementation |
|------|---------------|
| Production depletes raw material stock | `advance_stage(COMPLETED)` → deducts Recipe quantities × actual_qty |
| Purchase receipt increases raw material stock | `mark_received` → adds received_qty + creates movement IN |
| Order fulfillment decreases product stock | `updateStatus(FULFILLED)` → deducts quantity from product.current_stock |
| Low stock alerts | Scanned via `notifications/scan-low-stock/` → creates Notification rows |
| Barcode scan → lookup or stock action | `barcodes/scan/` → resolves to Product or RawMaterial, creates BarcodeLog |
| Supply predictions → purchase orders | `predictions/supply-plan/` → `purchases/from-supply-plan/` auto-groups by supplier |

## Table Count Summary

| Module | Tables |
|--------|--------|
| Auth | accounts_user (+ groups/permissions) |
| Raw Materials | raw_materials_rawmaterial, raw_materials_rawmaterialmovement |
| Suppliers | suppliers_supplier, suppliers_suppliermaterialprice, suppliers_smslog |
| Products | products_product, products_recipe |
| Production | production_productionbatch, production_qualitycheck |
| Orders | orders_order |
| Purchases | purchases_purchaseorder, purchases_purchaseorderitem |
| Predictions | predictions_demandprediction, predictions_supplyprediction |
| Notifications | notifications_notification |
| Barcodes | barcodes_barcodelog |
| **Total** | **~18 domain tables** |
