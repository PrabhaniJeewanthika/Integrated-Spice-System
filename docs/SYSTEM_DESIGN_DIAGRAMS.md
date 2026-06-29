# Integrated Spice Operations System
## System Analysis & Design Documentation

---

## Table of Contents
1. [Entity-Relationship (ER) Diagram](#1-entity-relationship-er-diagram)
2. [Class Diagram](#2-class-diagram)
3. [Use Case Diagram](#3-use-case-diagram)
4. [System Architecture](#4-system-architecture)
5. [Database Schema Summary](#5-database-schema-summary)

---

## 1. Entity-Relationship (ER) Diagram

### ER Diagram (Mermaid Format)

```mermaid
erDiagram
    USER ||--o{ ACTIVITY_LOG : logs
    USER ||--o{ RAW_MATERIAL_MOVEMENT : records
    USER ||--o{ PRODUCTION_BATCH : creates
    USER ||--o{ QUALITY_CHECK : inspects
    USER ||--o{ ORDER : creates
    USER ||--o{ PURCHASE_ORDER : creates
    USER ||--o{ BARCODE_LOG : scans
    
    RAW_MATERIAL ||--o{ RAW_MATERIAL_MOVEMENT : tracks
    RAW_MATERIAL ||--o{ RECIPE : "used in"
    RAW_MATERIAL ||--o{ SUPPLIER_MATERIAL_PRICE : priced_by
    RAW_MATERIAL ||--o{ PURCHASE_ORDER_ITEM : ordered
    RAW_MATERIAL ||--o{ SUPPLY_PREDICTION : predicts
    RAW_MATERIAL ||--o{ SMS_LOG : notifies
    RAW_MATERIAL ||--o{ NOTIFICATION : alerts
    RAW_MATERIAL ||--o{ BARCODE_LOG : scanned
    
    PRODUCT ||--o{ RECIPE : requires
    PRODUCT ||--o{ PRODUCTION_BATCH : produced_in
    PRODUCT ||--o{ ORDER : sold
    PRODUCT ||--o{ DEMAND_PREDICTION : forecasts
    PRODUCT ||--o{ BARCODE_LOG : scanned
    
    SUPPLIER ||--o{ SUPPLIER_MATERIAL_PRICE : offers
    SUPPLIER ||--o{ SMS_LOG : receives
    SUPPLIER ||--o{ PURCHASE_ORDER : fulfills
    SUPPLIER ||--o{ SUPPLY_PREDICTION : recommended
    SUPPLIER ||--o{ NOTIFICATION : notified
    
    PRODUCTION_BATCH ||--|| QUALITY_CHECK : undergoes
    
    DEMAND_PREDICTION ||--o{ SUPPLY_PREDICTION : generates
    
    PURCHASE_ORDER ||--o{ PURCHASE_ORDER_ITEM : contains
    
    USER {
        bigint id PK
        varchar username UK
        varchar password
        varchar email
        varchar role
        boolean mfa_enabled
        boolean is_active
        timestamp date_joined
    }
    
    RAW_MATERIAL {
        bigint id PK
        varchar name UK
        varchar barcode UK
        varchar unit
        varchar category
        decimal current_stock
        decimal reorder_level
        decimal safety_stock
        date expiry_date
        timestamp created_at
    }
    
    RAW_MATERIAL_MOVEMENT {
        bigint id PK
        bigint material_id FK
        varchar movement_type
        decimal quantity
        date date
        varchar reason
        bigint recorded_by_id FK
    }
    
    PRODUCT {
        bigint id PK
        varchar name UK
        varchar barcode UK
        varchar category
        varchar unit
        decimal selling_price
        decimal cost_price
        decimal current_stock
        decimal min_stock_level
        timestamp created_at
    }
    
    RECIPE {
        bigint id PK
        bigint product_id FK
        bigint material_id FK
        decimal quantity_per_unit
    }
    
    SUPPLIER {
        bigint id PK
        varchar name UK
        varchar phone
        varchar email
        text address
        decimal reliability_score
        boolean is_active
        timestamp created_at
    }
    
    SUPPLIER_MATERIAL_PRICE {
        bigint id PK
        bigint supplier_id FK
        bigint material_id FK
        decimal unit_price
        varchar availability
        int lead_time_days
        timestamp updated_at
    }
    
    PRODUCTION_BATCH {
        bigint id PK
        bigint product_id FK
        decimal planned_qty
        decimal actual_qty
        varchar stage
        date schedule_date
        timestamp started_at
        timestamp completed_at
        bigint created_by_id FK
    }
    
    QUALITY_CHECK {
        bigint id PK
        bigint batch_id FK
        bigint inspector_id FK
        varchar result
        varchar color_grade
        varchar aroma_grade
        varchar texture_grade
        decimal moisture_pct
        boolean foreign_matter
        timestamp checked_at
    }
    
    ORDER {
        bigint id PK
        varchar customer_name
        varchar customer_phone
        bigint product_id FK
        decimal quantity
        decimal unit_price
        decimal total_amount
        varchar status
        varchar payment_status
        date order_date
        date delivery_date
        bigint created_by_id FK
    }
    
    PURCHASE_ORDER {
        bigint id PK
        bigint supplier_id FK
        varchar status
        date order_date
        date expected_delivery
        date actual_delivery
        decimal total_amount
        bigint created_by_id FK
    }
    
    PURCHASE_ORDER_ITEM {
        bigint id PK
        bigint purchase_order_id FK
        bigint material_id FK
        decimal quantity
        decimal unit_price
        decimal received_qty
    }
    
    DEMAND_PREDICTION {
        bigint id PK
        bigint product_id FK
        int year
        int month
        decimal predicted_qty
        decimal actual_qty
        int confidence
        varchar model_used
        jsonb history_used
        timestamp created_at
    }
    
    SUPPLY_PREDICTION {
        bigint id PK
        bigint demand_prediction_id FK
        bigint material_id FK
        decimal required_qty
        decimal current_stock
        decimal shortfall
        bigint recommended_supplier_id FK
        timestamp created_at
    }
    
    SMS_LOG {
        bigint id PK
        bigint supplier_id FK
        bigint material_id FK
        varchar phone
        text message
        varchar status
        timestamp sent_at
    }
    
    NOTIFICATION {
        bigint id PK
        varchar type
        varchar status
        varchar category
        varchar title
        text message
        bigint material_id FK
        bigint supplier_id FK
        timestamp sent_at
        timestamp created_at
    }
    
    BARCODE_LOG {
        bigint id PK
        varchar barcode_value
        varchar scan_type
        varchar action
        varchar status
        bigint product_id FK
        bigint raw_material_id FK
        decimal quantity
        bigint scanned_by_id FK
        timestamp scanned_at
    }
    
    ACTIVITY_LOG {
        bigint id PK
        bigint user_id FK
        varchar username
        varchar action
        varchar detail
        inet ip_address
        timestamp created_at
    }
```

### ER Diagram Summary

**Core Entities:**
- **User**: System users with role-based access (Admin, Production Staff, Order Manager)
- **Raw Material**: Raw materials inventory with stock tracking
- **Product**: Finished products with pricing and stock levels
- **Supplier**: Supplier information with reliability scoring
- **Production Batch**: Production tracking through various stages
- **Order**: Customer sales orders
- **Purchase Order**: Supplier procurement orders

**Prediction Entities:**
- **Demand Prediction**: ML-based product demand forecasting
- **Supply Prediction**: Calculated raw material requirements based on demand

**Supporting Entities:**
- **Recipe (BOM)**: Bill of materials linking products to raw materials
- **Quality Check**: Production quality inspection records
- **Supplier Material Price**: Supplier pricing and availability
- **SMS Log**: Supplier notification tracking
- **Barcode Log**: Barcode scanning audit trail
- **Activity Log**: User activity tracking

---

## 2. Class Diagram

### Class Diagram (PlantUML Format)

```plantuml
@startuml Integrated_Spice_System_Class_Diagram

' ============= User & Authentication =============
class User {
    - id: BigInt {PK}
    - username: String {unique}
    - password: String
    - email: EmailField
    - first_name: String
    - last_name: String
    - role: Enum
    - mfa_enabled: Boolean
    - mfa_secret: String
    - is_staff: Boolean
    - is_active: Boolean
    - date_joined: DateTime
    - failed_login_count: Integer
    - locked_until: DateTime
    --
    + is_admin(): Boolean
    + is_locked(): Boolean
    + record_failed_login(): void
    + clear_login_failures(): void
}

enum UserRole {
    ADMIN
    PRODUCTION_STAFF
    ORDER_MANAGER
}

class ActivityLog {
    - id: BigInt {PK}
    - user: User {FK}
    - username: String
    - action: Enum
    - detail: String
    - ip_address: IPAddress
    - user_agent: String
    - created_at: DateTime
    --
    + log(action, user, detail, request): void
}

class SystemConfig {
    - id: BigInt {PK, Singleton}
    - company_name: String
    - company_address: Text
    - timezone: String
    - currency: String
    - maintenance_mode: Boolean
    - pw_min_length: Integer
    - sms_enabled: Boolean
    - sms_provider: String
    - email_enabled: Boolean
    - updated_at: DateTime
}

' ============= Raw Materials =============
class RawMaterial {
    - id: BigInt {PK}
    - name: String {unique}
    - barcode: String {unique}
    - unit: Enum
    - category: Enum
    - description: Text
    - current_stock: Decimal
    - reorder_level: Decimal
    - safety_stock: Decimal
    - expiry_date: Date
    - created_at: DateTime
    - updated_at: DateTime
    --
    + is_low_stock(): Boolean
    + update_stock(quantity, type): void
}

enum MaterialUnit {
    KG
    G
    L
    ML
    UNITS
    BAGS
}

enum MaterialCategory {
    WHOLE_SPICE
    GROUND_SPICE
    HERB
    SEED
    BLEND
    ADDITIVE
    PACKAGING
    OTHER
}

class RawMaterialMovement {
    - id: BigInt {PK}
    - material: RawMaterial {FK}
    - movement_type: Enum
    - quantity: Decimal
    - date: Date
    - reason: String
    - recorded_by: User {FK}
    - created_at: DateTime
}

enum MovementType {
    IN
    OUT
    ADJUSTMENT
    TRANSFER
}

' ============= Products =============
class Product {
    - id: BigInt {PK}
    - name: String {unique}
    - barcode: String {unique}
    - category: Enum
    - description: Text
    - unit: Enum
    - selling_price: Decimal
    - cost_price: Decimal
    - current_stock: Decimal
    - min_stock_level: Decimal
    - image: ImageField
    - created_at: DateTime
    - updated_at: DateTime
    --
    + profit_margin(): Decimal
    + is_low_stock(): Boolean
}

enum ProductCategory {
    CURRY_POWDER
    WHOLE_SPICE
    CHILLI
    HERB
    SEED
    BLEND
    OTHER
}

enum ProductUnit {
    KG
    G
    PACKETS
    BOTTLES
    JARS
    UNITS
}

class Recipe {
    - id: BigInt {PK}
    - product: Product {FK}
    - material: RawMaterial {FK}
    - quantity_per_unit: Decimal
    --
    + calculate_material_cost(): Decimal
}

' ============= Suppliers =============
class Supplier {
    - id: BigInt {PK}
    - name: String {unique}
    - phone: String
    - email: EmailField
    - address: Text
    - reliability_score: Decimal
    - is_active: Boolean
    - notes: Text
    - created_at: DateTime
    - updated_at: DateTime
    --
    + rank_for_material(material): Decimal
}

class SupplierMaterialPrice {
    - id: BigInt {PK}
    - supplier: Supplier {FK}
    - material: RawMaterial {FK}
    - unit_price: Decimal
    - availability: Enum
    - lead_time_days: Integer
    - updated_at: DateTime
    --
    + is_available(): Boolean
}

enum Availability {
    IN_STOCK
    LIMITED
    OUT_OF_STOCK
}

class SMSLog {
    - id: BigInt {PK}
    - supplier: Supplier {FK}
    - material: RawMaterial {FK}
    - phone: String
    - message: Text
    - status: Enum
    - error_message: Text
    - sent_at: DateTime
}

enum SMSStatus {
    SENT
    FAILED
    PENDING
}

' ============= Production =============
class ProductionBatch {
    - id: BigInt {PK}
    - product: Product {FK}
    - planned_qty: Decimal
    - actual_qty: Decimal
    - stage: Enum
    - schedule_date: Date
    - notes: Text
    - started_at: DateTime
    - completed_at: DateTime
    - created_by: User {FK}
    --
    + is_active(): Boolean
    + next_stage(): Enum
    + advance_stage(): void
    + complete(): void
}

enum ProductionStage {
    MIXING
    PACKAGING
    QUALITY_CHECK
    COMPLETED
    CANCELLED
}

class QualityCheck {
    - id: BigInt {PK}
    - batch: ProductionBatch {FK, unique}
    - inspector: User {FK}
    - result: Enum
    - color_grade: Enum
    - aroma_grade: Enum
    - texture_grade: Enum
    - moisture_pct: Decimal
    - foreign_matter: Boolean
    - notes: Text
    - checked_at: DateTime
    - updated_at: DateTime
    --
    + is_passed(): Boolean
}

enum QCResult {
    PENDING
    PASS
    FAIL
    REJECTED
}

enum Grade {
    A
    B
    C
    D
}

' ============= Orders =============
class Order {
    - id: BigInt {PK}
    - customer_name: String
    - customer_phone: String
    - customer_email: EmailField
    - product: Product {FK}
    - quantity: Decimal
    - unit_price: Decimal
    - total_amount: Decimal
    - status: Enum
    - payment_status: Enum
    - payment_amount: Decimal
    - order_date: Date
    - delivery_date: Date
    - shipping_address: Text
    - notes: Text
    - created_by: User {FK}
    - created_at: DateTime
    - updated_at: DateTime
    --
    + calculate_total(): Decimal
    + is_fulfilled(): Boolean
}

enum OrderStatus {
    PENDING
    CONFIRMED
    FULFILLED
    CANCELLED
}

enum PaymentStatus {
    UNPAID
    PARTIAL
    PAID
    REFUNDED
}

' ============= Purchases =============
class PurchaseOrder {
    - id: BigInt {PK}
    - supplier: Supplier {FK}
    - status: Enum
    - order_date: Date
    - expected_delivery: Date
    - actual_delivery: Date
    - total_amount: Decimal
    - notes: Text
    - created_by: User {FK}
    - created_at: DateTime
    - updated_at: DateTime
    --
    + calculate_total(): Decimal
    + mark_received(): void
}

enum PurchaseOrderStatus {
    DRAFT
    SENT
    CONFIRMED
    RECEIVED
    CANCELLED
}

class PurchaseOrderItem {
    - id: BigInt {PK}
    - purchase_order: PurchaseOrder {FK}
    - material: RawMaterial {FK}
    - quantity: Decimal
    - unit_price: Decimal
    - received_qty: Decimal
    --
    + calculate_line_total(): Decimal
}

' ============= Predictions =============
class DemandPrediction {
    - id: BigInt {PK}
    - product: Product {FK}
    - year: Integer
    - month: Integer
    - predicted_qty: Decimal
    - actual_qty: Decimal
    - confidence: Integer
    - model_used: String
    - history_used: JSONB
    - created_at: DateTime
    --
    + month_label(): String
    + mape(): Decimal
    + calculate_accuracy(): Decimal
}

class SupplyPrediction {
    - id: BigInt {PK}
    - demand_prediction: DemandPrediction {FK}
    - material: RawMaterial {FK}
    - required_qty: Decimal
    - current_stock: Decimal
    - shortfall: Decimal
    - recommended_supplier: Supplier {FK}
    - created_at: DateTime
    --
    + needs_procurement(): Boolean
}

' ============= Notifications & Barcodes =============
class Notification {
    - id: BigInt {PK}
    - type: Enum
    - status: Enum
    - category: Enum
    - title: String
    - message: Text
    - recipient_name: String
    - material: RawMaterial {FK}
    - supplier: Supplier {FK}
    - sms_to: String
    - sent_at: DateTime
    - email_to: EmailField
    - email_sent_at: DateTime
    - created_at: DateTime
    - read_at: DateTime
    --
    + mark_as_read(): void
    + send(): void
}

class BarcodeLog {
    - id: BigInt {PK}
    - barcode_value: String
    - scan_type: Enum
    - action: Enum
    - status: Enum
    - product: Product {FK}
    - raw_material: RawMaterial {FK}
    - quantity: Decimal
    - notes: Text
    - device_info: String
    - scanned_by: User {FK}
    - scanned_at: DateTime
}

' ============= Relationships =============
User "1" -- "0..*" ActivityLog : logs
User "1" -- "0..*" RawMaterialMovement : records
User "1" -- "0..*" ProductionBatch : creates
User "1" -- "0..*" QualityCheck : inspects
User "1" -- "0..*" Order : creates
User "1" -- "0..*" PurchaseOrder : creates
User "1" -- "0..*" BarcodeLog : scans
User -- UserRole : has

RawMaterial "1" -- "0..*" RawMaterialMovement : tracks
RawMaterial "1" -- "0..*" Recipe : "used in"
RawMaterial "1" -- "0..*" SupplierMaterialPrice : "priced by"
RawMaterial "1" -- "0..*" PurchaseOrderItem : ordered
RawMaterial "1" -- "0..*" SupplyPrediction : predicts
RawMaterial -- MaterialUnit : measured_in
RawMaterial -- MaterialCategory : categorized_as

Product "1" -- "0..*" Recipe : requires
Product "1" -- "0..*" ProductionBatch : "produced in"
Product "1" -- "0..*" Order : sold
Product "1" -- "0..*" DemandPrediction : forecasts
Product -- ProductCategory : categorized_as
Product -- ProductUnit : measured_in

Supplier "1" -- "0..*" SupplierMaterialPrice : offers
Supplier "1" -- "0..*" SMSLog : receives
Supplier "1" -- "0..*" PurchaseOrder : fulfills
Supplier "1" -- "0..*" SupplyPrediction : recommended

ProductionBatch "1" -- "1" QualityCheck : undergoes
ProductionBatch -- ProductionStage : in_stage

QualityCheck -- QCResult : has_result
QualityCheck -- Grade : graded_as

Order -- OrderStatus : has_status
Order -- PaymentStatus : payment_status

PurchaseOrder "1" -- "0..*" PurchaseOrderItem : contains
PurchaseOrder -- PurchaseOrderStatus : has_status

DemandPrediction "1" -- "0..*" SupplyPrediction : generates

@enduml
```

---

## 3. Use Case Diagram

### Use Case Diagram (PlantUML Format)

```plantuml
@startuml Integrated_Spice_System_Use_Cases

left to right direction
skinparam packageStyle rectangle

' ============= Actors =============
actor "Admin" as admin
actor "Production Staff" as staff
actor "Order Manager" as manager
actor "External Supplier" as supplier
actor "System Scheduler" as scheduler

' ============= System Boundary =============
rectangle "Integrated Spice Operations System" {
    
    ' ============= Authentication =============
    package "Authentication & User Management" {
        usecase "Login with MFA" as UC1
        usecase "Manage User Accounts" as UC2
        usecase "Configure System Settings" as UC3
        usecase "View Activity Logs" as UC4
    }
    
    ' ============= Raw Materials =============
    package "Raw Material Management" {
        usecase "Add Raw Material" as UC5
        usecase "Update Stock Levels" as UC6
        usecase "Record Material Movement" as UC7
        usecase "View Low Stock Alerts" as UC8
        usecase "Scan Material Barcode" as UC9
        usecase "Track Material Expiry" as UC10
    }
    
    ' ============= Products =============
    package "Product Management" {
        usecase "Create Product" as UC11
        usecase "Define Recipe (BOM)" as UC12
        usecase "Update Product Stock" as UC13
        usecase "Scan Product Barcode" as UC14
        usecase "Set Pricing" as UC15
    }
    
    ' ============= Production =============
    package "Production Management" {
        usecase "Create Production Batch" as UC16
        usecase "Advance Production Stage" as UC17
        usecase "Perform Quality Check" as UC18
        usecase "Complete Production" as UC19
        usecase "View Production Schedule" as UC20
        usecase "Auto-deduct Raw Materials" as UC21
    }
    
    ' ============= Suppliers =============
    package "Supplier Management" {
        usecase "Add/Edit Supplier" as UC22
        usecase "Update Material Prices" as UC23
        usecase "Rank Suppliers" as UC24
        usecase "Send SMS to Supplier" as UC25
        usecase "View SMS History" as UC26
    }
    
    ' ============= Orders =============
    package "Order Management" {
        usecase "Create Customer Order" as UC27
        usecase "Confirm Order" as UC28
        usecase "Track Order Status" as UC29
        usecase "Process Payment" as UC30
        usecase "Mark as Fulfilled" as UC31
    }
    
    ' ============= Purchasing =============
    package "Purchase Management" {
        usecase "Create Purchase Order" as UC32
        usecase "Send PO to Supplier" as UC33
        usecase "Record Receipt" as UC34
        usecase "Update Inventory on Receipt" as UC35
    }
    
    ' ============= Predictions (NOVELTY FEATURE) =============
    package "Demand & Supply Prediction" #LightBlue {
        usecase "Predict Product Demand" as UC36
        usecase "Calculate Supply Requirements" as UC37
        usecase "Select Best Supplier" as UC38
        usecase "Auto-notify Suppliers" as UC39
        usecase "Track Prediction Accuracy" as UC40
    }
    
    ' ============= Reports =============
    package "Reporting & Analytics" {
        usecase "View Inventory Dashboard" as UC41
        usecase "Generate Production Reports" as UC42
        usecase "Analyze Supplier Performance" as UC43
        usecase "View Prediction Analytics" as UC44
        usecase "Export Reports" as UC45
    }
    
    ' ============= Notifications =============
    package "Notifications" {
        usecase "Receive Low Stock Alert" as UC46
        usecase "Receive Production Alert" as UC47
        usecase "View All Notifications" as UC48
    }
}

' ============= Admin Relationships =============
admin --> UC1
admin --> UC2
admin --> UC3
admin --> UC4
admin --> UC5
admin --> UC11
admin --> UC12
admin --> UC15
admin --> UC22
admin --> UC23
admin --> UC24
admin --> UC25
admin --> UC26
admin --> UC32
admin --> UC33
admin --> UC36
admin --> UC37
admin --> UC38
admin --> UC39
admin --> UC40
admin --> UC41
admin --> UC42
admin --> UC43
admin --> UC44
admin --> UC45

' ============= Production Staff Relationships =============
staff --> UC1
staff --> UC6
staff --> UC7
staff --> UC8
staff --> UC9
staff --> UC10
staff --> UC13
staff --> UC14
staff --> UC16
staff --> UC17
staff --> UC18
staff --> UC19
staff --> UC20
staff --> UC34
staff --> UC35
staff --> UC46
staff --> UC47
staff --> UC48

' ============= Order Manager Relationships =============
manager --> UC1
manager --> UC8
manager --> UC27
manager --> UC28
manager --> UC29
manager --> UC30
manager --> UC31
manager --> UC41
manager --> UC46
manager --> UC48

' ============= External Actor Relationships =============
supplier ..> UC25 : receives
supplier ..> UC33 : receives

scheduler --> UC36 : triggers monthly
scheduler --> UC37 : triggers monthly
scheduler --> UC38 : triggers monthly
scheduler --> UC39 : triggers monthly
scheduler --> UC46 : monitors
scheduler --> UC47 : monitors

' ============= Relationships Between Use Cases =============
UC16 ..> UC21 : <<includes>>
UC17 ..> UC18 : <<extends>>
UC19 ..> UC13 : <<includes>>
UC34 ..> UC35 : <<includes>>
UC36 ..> UC37 : <<includes>>
UC37 ..> UC38 : <<includes>>
UC38 ..> UC39 : <<includes>>
UC32 ..> UC24 : <<uses>>

note right of UC36
  **NOVELTY FEATURE**
  ML-based demand forecasting
  considering seasonal patterns,
  climate, and economic factors
end note

note right of UC37
  **NOVELTY FEATURE**
  Automated supply calculation
  based on recipes (BOM) and
  current inventory levels
end note

note right of UC38
  **NOVELTY FEATURE**
  Intelligent supplier ranking
  algorithm (price, availability,
  reliability, lead time)
end note

note right of UC39
  **NOVELTY FEATURE**
  Automated SMS notification
  to selected suppliers via
  Celery background tasks
end note

@enduml
```

### Use Case Descriptions (Summary)

| Use Case ID | Use Case Name | Primary Actor | Description |
|-------------|---------------|---------------|-------------|
| UC1 | Login with MFA | All Users | Authenticate with username/password + optional MFA |
| UC2 | Manage User Accounts | Admin | Create, update, deactivate user accounts |
| UC3 | Configure System Settings | Admin | Update company info, SMS/email config, security policies |
| UC5-UC10 | Raw Material Management | Admin, Staff | Track inventory, movements, barcodes, expiry dates |
| UC11-UC15 | Product Management | Admin, Staff | Manage products, recipes (BOM), pricing, stock |
| UC16-UC21 | Production Management | Staff | Create batches, advance stages, QC, auto-deduct materials |
| UC22-UC26 | Supplier Management | Admin | Manage suppliers, prices, ranking, SMS communication |
| UC27-UC31 | Order Management | Manager | Create/confirm/track customer orders and payments |
| UC32-UC35 | Purchase Management | Admin, Staff | Create POs, send to suppliers, record receipts |
| **UC36-UC40** | **Demand & Supply Prediction** | **Admin, Scheduler** | **ML forecasting + automated supplier selection & notification** |
| UC41-UC45 | Reporting & Analytics | Admin, Manager | Dashboards, reports, analytics, exports |
| UC46-UC48 | Notifications | All Users | Low stock, production, order alerts |

---

## 4. System Architecture

### High-Level Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                        PRESENTATION LAYER                        │
│                                                                   │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │             React.js Single Page Application              │  │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐ │  │
│  │  │  Admin   │  │Production│  │  Order   │  │  Mobile  │ │  │
│  │  │Dashboard │  │   Staff  │  │ Manager  │  │  PWA     │ │  │
│  │  │          │  │Dashboard │  │Dashboard │  │          │ │  │
│  │  └──────────┘  └──────────┘  └──────────┘  └──────────┘ │  │
│  │                                                            │  │
│  │  Features: Material Design UI, Barcode Scanner,          │  │
│  │           Role-based Navigation, Real-time Updates       │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                              │
                              │ REST API (JSON)
                              │ JWT Authentication
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                       APPLICATION LAYER                          │
│                                                                   │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │         Django REST Framework API (Python)                │  │
│  │                                                            │  │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐      │  │
│  │  │   Auth &    │  │  Inventory  │  │  Production │      │  │
│  │  │    Users    │  │  Management │  │  Management │      │  │
│  │  └─────────────┘  └─────────────┘  └─────────────┘      │  │
│  │                                                            │  │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐      │  │
│  │  │  Suppliers  │  │   Orders    │  │  Predictions│      │  │
│  │  │ & Purchases │  │  & Reports  │  │   (ML)      │      │  │
│  │  └─────────────┘  └─────────────┘  └─────────────┘      │  │
│  │                                                            │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                              │
                    ┌─────────┴─────────┐
                    │                   │
                    ▼                   ▼
┌──────────────────────────────┐  ┌──────────────────────────────┐
│   BACKGROUND TASK LAYER      │  │        DATA LAYER            │
│                              │  │                              │
│  ┌────────────────────────┐ │  │  ┌────────────────────────┐ │
│  │  Celery Worker Queue   │ │  │  │  PostgreSQL Database   │ │
│  │                        │ │  │  │                        │ │
│  │  • SMS Notifications   │ │  │  │  • Users & Auth        │ │
│  │  • Email Alerts        │ │  │  │  • Raw Materials       │ │
│  │  • Prediction Engine   │ │  │  │  • Products & Recipes  │ │
│  │  • Report Generation   │ │  │  │  • Production Batches  │ │
│  │  • Stock Alerts        │ │  │  │  • Suppliers & Orders  │ │
│  │                        │ │  │  │  • Predictions         │ │
│  └────────────────────────┘ │  │  │  • Audit Logs          │ │
│                              │  │  └────────────────────────┘ │
│  ┌────────────────────────┐ │  │                              │
│  │    Redis (Queue)       │ │  └──────────────────────────────┘
│  └────────────────────────┘ │
└──────────────────────────────┘
                    │
                    ▼
┌──────────────────────────────────────────────────────────────────┐
│                    EXTERNAL SERVICES LAYER                        │
│                                                                   │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│  │  Dialog SMS  │  │  Email SMTP  │  │   Barcode    │          │
│  │  Gateway     │  │   Service    │  │   Scanner    │          │
│  └──────────────┘  └──────────────┘  └──────────────┘          │
└──────────────────────────────────────────────────────────────────┘
```

### Technology Stack

| Layer | Technology | Purpose |
|-------|------------|---------|
| **Frontend** | React.js 18+ | SPA with Material-UI components |
| **Frontend** | Material-UI (MUI) | Responsive, professional UI |
| **Frontend** | Axios | HTTP client for API calls |
| **Frontend** | PWA | Mobile-friendly offline support |
| **Backend** | Django 4.2+ | Python web framework |
| **Backend** | Django REST Framework | RESTful API endpoints |
| **Backend** | JWT | Token-based authentication |
| **Database** | PostgreSQL 14+ | Relational database |
| **Task Queue** | Celery | Asynchronous task processing |
| **Message Broker** | Redis | Task queue & caching |
| **ML/Prediction** | Pandas, NumPy | Data processing for forecasting |
| **ML/Prediction** | Prophet / ARIMA | Time-series forecasting models |
| **SMS** | Dialog Ideamart / Twilio | SMS gateway integration |
| **Deployment** | Docker & Docker Compose | Containerization |
| **Web Server** | Nginx | Reverse proxy & static files |

---

## 5. Database Schema Summary

### Tables Overview

| # | Table Name | Purpose | Key Relationships |
|---|------------|---------|-------------------|
| 1 | **accounts_user** | User authentication & roles | Parent to all user-created records |
| 2 | **accounts_activitylog** | User activity audit trail | FK to User |
| 3 | **accounts_systemconfig** | System-wide configuration | Singleton (pk=1) |
| 4 | **raw_materials_rawmaterial** | Raw materials inventory | Referenced by recipes, movements, suppliers |
| 5 | **raw_materials_rawmaterialmovement** | Stock movement audit | FK to RawMaterial, User |
| 6 | **products_product** | Finished products catalog | Referenced by recipes, orders, batches |
| 7 | **products_recipe** | Bill of Materials (BOM) | FK to Product, RawMaterial |
| 8 | **suppliers_supplier** | Supplier directory | Referenced by prices, POs, predictions |
| 9 | **suppliers_suppliermaterialprice** | Supplier pricing matrix | FK to Supplier, RawMaterial |
| 10 | **suppliers_smslog** | SMS notification history | FK to Supplier, RawMaterial |
| 11 | **production_productionbatch** | Production tracking | FK to Product, User |
| 12 | **production_qualitycheck** | QC inspection records | 1-to-1 with ProductionBatch |
| 13 | **orders_order** | Customer sales orders | FK to Product, User |
| 14 | **purchases_purchaseorder** | Supplier procurement orders | FK to Supplier, User |
| 15 | **purchases_purchaseorderitem** | PO line items | FK to PurchaseOrder, RawMaterial |
| 16 | **predictions_demandprediction** | ML demand forecasts | FK to Product |
| 17 | **predictions_supplyprediction** | Supply requirements | FK to DemandPrediction, RawMaterial, Supplier |
| 18 | **notifications_notification** | In-app & email notifications | FK to Material, Supplier |
| 19 | **barcodes_barcodelog** | Barcode scan audit trail | FK to Product, RawMaterial, User |

### Key Indexes

- **Composite Primary Keys**: None (all use auto-increment BigInt)
- **Unique Constraints**: 
  - User.username
  - RawMaterial.name, RawMaterial.barcode
  - Product.name, Product.barcode
  - Supplier.name
  - (Product, RawMaterial) in Recipe
  - (Supplier, RawMaterial) in SupplierMaterialPrice
  - (Product, Year, Month) in DemandPrediction

- **Foreign Key Indexes**: Automatically created on all FK columns
- **Custom Indexes**:
  - orders_order(product_id, order_date, status)
  - barcodes_barcodelog(scanned_at)
  - raw_materials_rawmaterialmovement(material_id)

### Data Integrity Rules

1. **Cascade Deletes**: Recipe, PurchaseOrderItem, SupplyPrediction
2. **Restrict Deletes**: Product, RawMaterial in active references
3. **Set NULL on Delete**: User references in logs, created_by fields
4. **Check Constraints**: 
   - reliability_score (0–10)
   - moisture_pct (0–100)
   - confidence (0–100)
   - lead_time_days (≥ 0)

---

## Diagram Rendering Instructions

### For Mermaid Diagrams
1. Copy the Mermaid code blocks
2. Paste into: https://mermaid.live/
3. Export as PNG/SVG for documentation

### For PlantUML Diagrams
1. Install PlantUML: `npm install -g node-plantuml` or use online editor
2. Save code to `.puml` files
3. Generate images:
   ```bash
   plantuml class_diagram.puml
   plantuml usecase_diagram.puml
   ```
4. Or use online: http://www.plantuml.com/plantuml/

### For VS Code Users
Install extensions:
- "Mermaid Preview" (bierner.markdown-mermaid)
- "PlantUML" (jebbs.plantuml)

---

## Document Metadata

- **Project**: Integrated Spice Operations System
- **Group**: IIT 21
- **Institution**: Uva Wellassa University
- **Date Created**: June 18, 2026
- **Version**: 1.0
- **Authors**: K.N.P.J. Ananda, U.H.D.K. Amarasena, D.M.A.M. Senevirathne

---

*This document provides comprehensive system analysis and design diagrams as required for the IIT372-2 Project II course unit.*
