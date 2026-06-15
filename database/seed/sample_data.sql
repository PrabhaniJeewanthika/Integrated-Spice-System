-- =============================================================================
-- Paradise Spices & Herbs — Sample Seed Data
-- Run AFTER creating the schema.
-- PostgreSQL syntax — for MySQL replace NOW() with NOW() (same), TRUE/FALSE with 1/0.
-- =============================================================================

-- =============================================================================
-- USERS (passwords are bcrypt-hashed "Password123!")
-- Use Django: python manage.py createsuperuser   to create admin interactively
-- =============================================================================
-- NOTE: Do NOT insert passwords manually. Use Django management commands:
--   cd backend
--   python manage.py createsuperuser                  (creates admin)
--   python manage.py shell -c "
--     from django.contrib.auth import get_user_model
--     User = get_user_model()
--     User.objects.create_user('staff01', 'staff@paradise.lk', 'Password123!', role='STAFF')
--     User.objects.create_user('viewer01', 'viewer@paradise.lk', 'Password123!', role='VIEWER')
--   "

-- =============================================================================
-- RAW MATERIALS
-- =============================================================================
INSERT INTO raw_materials_rawmaterial
    (name, barcode, unit, category, description, current_stock, reorder_level, safety_stock, created_at, updated_at)
VALUES
    ('Black Pepper',        'RM-001', 'kg', 'whole_spice',  'High-quality black pepper from Matale',      250.000, 50.000, 25.000, NOW(), NOW()),
    ('Cinnamon Quills',     'RM-002', 'kg', 'whole_spice',  'Ceylon true cinnamon (Cinnamomum verum)',     180.000, 40.000, 20.000, NOW(), NOW()),
    ('Turmeric Powder',     'RM-003', 'kg', 'ground_spice', 'Vibrant yellow turmeric, high curcumin',      320.000, 60.000, 30.000, NOW(), NOW()),
    ('Red Chilli',          'RM-004', 'kg', 'whole_spice',  'Dried red chilli pods — Capsicum annuum',    150.000, 35.000, 18.000, NOW(), NOW()),
    ('Cardamom Pods',       'RM-005', 'kg', 'whole_spice',  'Green cardamom, aromatic and fresh',          45.000, 15.000,  8.000, NOW(), NOW()),
    ('Cumin Seeds',         'RM-006', 'kg', 'seed',         'Jeera / Cumin seeds — earthy aroma',          95.000, 30.000, 15.000, NOW(), NOW()),
    ('Coriander Seeds',     'RM-007', 'kg', 'seed',         'Dried coriander seeds for grinding',         110.000, 25.000, 12.000, NOW(), NOW()),
    ('Cloves',              'RM-008', 'kg', 'whole_spice',  'Dried clove buds — Syzygium aromaticum',      38.000, 10.000,  5.000, NOW(), NOW()),
    ('Mustard Seeds',       'RM-009', 'kg', 'seed',         'Black mustard seeds — Brassica nigra',        75.000, 20.000, 10.000, NOW(), NOW()),
    ('Curry Leaves',        'RM-010', 'kg', 'herb',         'Dried Murraya koenigii leaves',               12.000,  5.000,  2.000, NOW(), NOW()),
    ('Fenugreek Seeds',     'RM-011', 'kg', 'seed',         'Trigonella foenum-graecum',                   55.000, 15.000,  8.000, NOW(), NOW()),
    ('Dried Ginger',        'RM-012', 'kg', 'ground_spice', 'Sun-dried ginger slices',                     90.000, 25.000, 12.000, NOW(), NOW()),
    ('Garlic Powder',       'RM-013', 'kg', 'ground_spice', 'Dehydrated garlic powder',                    65.000, 20.000, 10.000, NOW(), NOW()),
    ('Paprika Powder',      'RM-014', 'kg', 'ground_spice', 'Sweet smoked paprika — Capsicum annuum',     120.000, 30.000, 15.000, NOW(), NOW()),
    ('Salt (Fine)',         'RM-015', 'kg', 'additive',     'Refined iodised salt',                       500.000, 100.000, 50.000, NOW(), NOW()),
    ('Poly Bag 100g',       'RM-016', 'units', 'packaging', '100g stand-up pouch with zipper',           5000.000, 1000.000, 500.000, NOW(), NOW()),
    ('Poly Bag 250g',       'RM-017', 'units', 'packaging', '250g stand-up pouch with zipper',           3000.000,  500.000, 250.000, NOW(), NOW()),
    ('Glass Jar 200ml',     'RM-018', 'units', 'packaging', '200ml clear glass jar with lid',            1500.000,  300.000, 150.000, NOW(), NOW()),
    ('Label — Curry Powder','RM-019', 'units', 'packaging', 'Printed product label for curry powder',   10000.000, 2000.000,1000.000, NOW(), NOW()),
    ('Pandan Leaves',       'RM-020', 'kg', 'herb',         'Dried pandanus amaryllifolius',               8.000,   3.000,  1.000, NOW(), NOW());

-- =============================================================================
-- SUPPLIERS
-- =============================================================================
INSERT INTO suppliers_supplier
    (name, phone, email, address, reliability_score, is_active, notes, created_at, updated_at)
VALUES
    ('Matale Spice Co.',        '+94552234567', 'info@matalespice.lk',    '45 Spice Garden Rd, Matale',          9.2, TRUE,  'Primary black pepper and cinnamon supplier', NOW(), NOW()),
    ('Kandy Herb Traders',      '+94812345678', 'kandy@herbtraders.lk',   '12 Peradeniya Rd, Kandy',             8.7, TRUE,  'Herbs and dried leaves specialist',          NOW(), NOW()),
    ('Colombo Packaging Ltd.',  '+94112456789', 'orders@colpak.lk',       '78 Baseline Rd, Colombo 9',           8.0, TRUE,  'Poly bags, jars, labels',                    NOW(), NOW()),
    ('Dambulla Agro Exports',   '+94662345678', 'dambulla@agroexp.lk',    '23 Market Rd, Dambulla',              9.5, TRUE,  'Turmeric, chilli, cumin — best quality',     NOW(), NOW()),
    ('Nuwara Spice Gardens',    '+94522123456', 'info@nuwaraspice.lk',    '8 Hill Country Estate, Nuwara Eliya', 7.8, TRUE,  'Cardamom and cloves from estate farms',      NOW(), NOW()),
    ('Global Spice Imports',    '+94114567890', 'global@spiceimports.lk', '102 Galle Rd, Colombo 3',            6.5, TRUE,  'Imported spices — paprika, garlic powder',   NOW(), NOW()),
    ('Lanka Salt Corporation',  '+94332456789', 'sales@lankasalt.lk',     '5 Industrial Zone, Galle',            8.3, TRUE,  'Iodised and rock salt supplier',             NOW(), NOW());

-- =============================================================================
-- SUPPLIER → MATERIAL PRICES
-- =============================================================================
INSERT INTO suppliers_suppliermaterialprice
    (supplier_id, material_id, unit_price, availability, lead_time_days, updated_at)
VALUES
    (1, 1,  850.00, 'IN_STOCK',  3, NOW()),  -- Matale: Black Pepper
    (1, 2,  720.00, 'IN_STOCK',  2, NOW()),  -- Matale: Cinnamon
    (4, 3,  380.00, 'IN_STOCK',  4, NOW()),  -- Dambulla: Turmeric
    (4, 4,  650.00, 'IN_STOCK',  4, NOW()),  -- Dambulla: Red Chilli
    (5, 5, 2800.00, 'LIMITED',   7, NOW()),  -- Nuwara: Cardamom
    (4, 6,  520.00, 'IN_STOCK',  3, NOW()),  -- Dambulla: Cumin
    (4, 7,  410.00, 'IN_STOCK',  3, NOW()),  -- Dambulla: Coriander
    (5, 8, 3200.00, 'LIMITED',   5, NOW()),  -- Nuwara: Cloves
    (4, 9,  490.00, 'IN_STOCK',  3, NOW()),  -- Dambulla: Mustard
    (2,10,  680.00, 'IN_STOCK',  2, NOW()),  -- Kandy: Curry Leaves
    (4,11,  560.00, 'IN_STOCK',  4, NOW()),  -- Dambulla: Fenugreek
    (6,13,  950.00, 'IN_STOCK',  7, NOW()),  -- Global: Garlic Powder
    (6,14,  780.00, 'IN_STOCK',  7, NOW()),  -- Global: Paprika
    (7,15,   45.00, 'IN_STOCK',  2, NOW()),  -- Lanka Salt: Salt
    (3,16,    8.50, 'IN_STOCK',  5, NOW()),  -- ColPak: 100g bags
    (3,17,   12.00, 'IN_STOCK',  5, NOW()),  -- ColPak: 250g bags
    (3,18,   35.00, 'IN_STOCK',  7, NOW());  -- ColPak: Glass jars

-- =============================================================================
-- PRODUCTS
-- =============================================================================
INSERT INTO products_product
    (name, barcode, category, description, unit, selling_price, cost_price, current_stock, min_stock_level, created_at, updated_at)
VALUES
    ('Ceylon Curry Powder 100g',   'P-001', 'curry_powder', 'Authentic Ceylon blend with 12 spices',     'packets', 350.00, 185.00, 480.000, 100.000, NOW(), NOW()),
    ('Black Pepper Powder 100g',   'P-002', 'whole_spice',  'Freshly ground black pepper',               'packets', 280.00, 140.00, 320.000,  80.000, NOW(), NOW()),
    ('Turmeric Powder 100g',       'P-003', 'curry_powder', 'Pure Ceylon turmeric — high curcumin',      'packets', 220.00, 105.00, 560.000, 120.000, NOW(), NOW()),
    ('Chilli Powder 100g',         'P-004', 'chilli',       'Medium-hot red chilli powder',               'packets', 260.00, 130.00, 290.000,  70.000, NOW(), NOW()),
    ('Cinnamon Powder 100g',       'P-005', 'whole_spice',  'True Ceylon cinnamon — Cinnamomum verum',   'packets', 390.00, 195.00, 210.000,  60.000, NOW(), NOW()),
    ('Cardamom Pods 50g',          'P-006', 'whole_spice',  'Premium green cardamom pods',               'packets', 650.00, 340.00,  85.000,  20.000, NOW(), NOW()),
    ('Mixed Spice Blend 200g',     'P-007', 'blend',        'All-purpose cooking spice blend',           'packets', 480.00, 240.00, 180.000,  40.000, NOW(), NOW()),
    ('Curry Leaves Dried 25g',     'P-008', 'herb',         'Sun-dried Murraya koenigii',                'packets', 180.00,  75.00, 150.000,  30.000, NOW(), NOW()),
    ('Garam Masala 100g',          'P-009', 'blend',        'Northern-style garam masala blend',         'packets', 420.00, 210.00, 240.000,  50.000, NOW(), NOW()),
    ('Whole Black Pepper 100g',    'P-010', 'whole_spice',  'Premium whole peppercorns in glass jar',    'jars',    450.00, 225.00, 120.000,  25.000, NOW(), NOW());

-- =============================================================================
-- PRODUCT RECIPES (Bill of Materials)
-- =============================================================================
-- Ceylon Curry Powder 100g
INSERT INTO products_recipe (product_id, material_id, quantity_per_unit) VALUES
    (1, 3, 0.0300),  -- Turmeric 30g
    (1, 4, 0.0250),  -- Red Chilli 25g
    (1, 6, 0.0150),  -- Cumin 15g
    (1, 7, 0.0150),  -- Coriander 15g
    (1, 1, 0.0050),  -- Black Pepper 5g
    (1, 8, 0.0010),  -- Cloves 1g
    (1,15, 0.0020),  -- Salt 2g
    (1,16, 1.0000);  -- 1x 100g bag

-- Black Pepper Powder 100g
INSERT INTO products_recipe (product_id, material_id, quantity_per_unit) VALUES
    (2, 1, 0.1100),  -- Black Pepper 110g (wastage)
    (2,16, 1.0000);  -- 1x 100g bag

-- Turmeric Powder 100g
INSERT INTO products_recipe (product_id, material_id, quantity_per_unit) VALUES
    (3, 3, 0.1050),  -- Turmeric 105g
    (3,16, 1.0000);  -- 1x 100g bag

-- Chilli Powder 100g
INSERT INTO products_recipe (product_id, material_id, quantity_per_unit) VALUES
    (4, 4, 0.1100),  -- Red Chilli 110g
    (4,16, 1.0000);  -- 1x 100g bag

-- Cinnamon Powder 100g
INSERT INTO products_recipe (product_id, material_id, quantity_per_unit) VALUES
    (5, 2, 0.1100),  -- Cinnamon 110g
    (5,16, 1.0000);  -- 1x 100g bag

-- Cardamom Pods 50g
INSERT INTO products_recipe (product_id, material_id, quantity_per_unit) VALUES
    (6, 5, 0.0520),  -- Cardamom 52g
    (6,16, 1.0000);  -- 1x 100g bag (used as 50g bag)

-- Whole Black Pepper 100g (glass jar)
INSERT INTO products_recipe (product_id, material_id, quantity_per_unit) VALUES
    (10, 1, 0.1050),  -- Black Pepper 105g
    (10,18, 1.0000);  -- 1x glass jar

-- =============================================================================
-- SAMPLE ORDERS (Customer Sales)
-- =============================================================================
INSERT INTO orders_order
    (customer_name, customer_phone, customer_email, product_id, quantity, unit_price, total_amount, status, payment_status, payment_amount, order_date, delivery_date, notes, created_at, updated_at)
VALUES
    ('Harsha Perera',    '+94771234567', 'harsha@gmail.com',   1, 50,  350.00, 17500.00, 'FULFILLED', 'PAID',    17500.00, '2026-06-01', '2026-06-03', '',            NOW(), NOW()),
    ('Malini Fernando',  '+94702345678', 'malini@yahoo.com',   3, 30,  220.00,  6600.00, 'FULFILLED', 'PAID',     6600.00, '2026-06-02', '2026-06-04', 'Urgent',      NOW(), NOW()),
    ('City Supermarket', '+94112456789', 'orders@city.lk',     1,200,  320.00, 64000.00, 'CONFIRMED', 'PARTIAL', 32000.00, '2026-06-05', '2026-06-10', 'Bulk order',  NOW(), NOW()),
    ('Chamara Silva',    '+94713456789', 'chamara@gmail.com',  2, 20,  280.00,  5600.00, 'PENDING',   'UNPAID',      0.00, '2026-06-10', '2026-06-14', '',            NOW(), NOW()),
    ('Lanka Grocers',    '+94332123456', 'buy@lankagrocers.lk',4, 80,  240.00, 19200.00, 'FULFILLED', 'PAID',    19200.00, '2026-06-08', '2026-06-11', '',            NOW(), NOW()),
    ('Nimali Jayawardena','+94769876543','nimali@hotmail.com', 9, 15,  420.00,  6300.00, 'PENDING',   'UNPAID',      0.00, '2026-06-12', '2026-06-16', 'Gift wrap',   NOW(), NOW()),
    ('Metro Wholesale',  '+94112987654', 'metro@wholesale.lk', 7,150,  440.00, 66000.00, 'CONFIRMED', 'PAID',    66000.00, '2026-06-09', '2026-06-15', 'B2B',         NOW(), NOW()),
    ('Priya Nanthakumar','+94774567890', 'priya@gmail.com',    5, 25,  390.00,  9750.00, 'FULFILLED', 'PAID',     9750.00, '2026-06-03', '2026-06-06', '',            NOW(), NOW());

-- =============================================================================
-- PURCHASE ORDERS
-- =============================================================================
INSERT INTO purchases_purchaseorder
    (supplier_id, status, order_date, expected_delivery, total_amount, notes, created_at, updated_at)
VALUES
    (1, 'RECEIVED', '2026-05-28', '2026-06-02',  255000.00, 'Monthly restock — black pepper & cinnamon', NOW(), NOW()),
    (4, 'RECEIVED', '2026-05-30', '2026-06-04',  210000.00, 'Turmeric, chilli, cumin, coriander',        NOW(), NOW()),
    (3, 'SENT',     '2026-06-10', '2026-06-17',   85500.00, 'Packaging materials Q2',                    NOW(), NOW()),
    (5, 'DRAFT',    '2026-06-13', '2026-06-20',       0.00, 'Cardamom and cloves re-order',              NOW(), NOW());

INSERT INTO purchases_purchaseorderitem
    (purchase_order_id, material_id, quantity, unit_price, received_qty)
VALUES
    (1, 1, 200.000, 850.00, 200.000),  -- Black Pepper
    (1, 2, 150.000, 720.00, 150.000),  -- Cinnamon
    (2, 3, 200.000, 380.00, 200.000),  -- Turmeric
    (2, 4, 100.000, 650.00, 100.000),  -- Red Chilli
    (2, 6,  80.000, 520.00,  80.000),  -- Cumin
    (2, 7,  80.000, 410.00,  80.000),  -- Coriander
    (3,16, 5000.000,  8.50,    NULL),  -- 100g bags
    (3,17, 3000.000, 12.00,    NULL),  -- 250g bags
    (3,18,  500.000, 35.00,    NULL),  -- Glass jars
    (4, 5,  30.000,2800.00,    NULL),  -- Cardamom (draft)
    (4, 8,  20.000,3200.00,    NULL);  -- Cloves (draft)
