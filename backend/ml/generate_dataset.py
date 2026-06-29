import csv
import random
from datetime import datetime, timedelta
import os

# Set random seed for reproducibility
random.seed(42)

# Parameters
num_records = 12000
start_date = datetime(2023, 1, 1)
end_date = datetime(2026, 4, 30)

# Product Data
products = {
    'P001': 'Chilli Powder',
    'P002': 'Roasted Chilli Powder',
    'P003': 'Chilli Flakes',
    'P004': 'Curry Powder',
    'P005': 'Roasted Curry Powder',
    'P006': 'Meat Curry Powder',
    'P007': 'Turmeric Powder',
    'P008': 'Black Pepper Powder',
    'P009': 'Coriander Powder',
    'P010': 'Cumin Powder',
    'P011': 'Fennel Powder',
    'P012': 'Cinnamon Powder',
    'P013': 'Clove Powder',
    'P014': 'Cardamom Powder',
    'P015': 'Mustard Seed',
    'P016': 'Tamarind Mix',
    'P017': 'Curry Leaves Powder'
}

product_ids = list(products.keys())

# Shops in Kuliyapitiya
shops = [
    'Kuliyapitiya Super Center (Retail)',
    'Samanala Grocery (Retail)',
    'New City Restaurant Kuliyapitiya (Restaurant)',
    'Ruwani Spices Wholesale (Wholesale)',
    'Lanka Food House (Restaurant)',
    'Kumara Traders (Wholesale)',
    'Taste of Kuliyapitiya (Restaurant)',
    'Ariya Supermarket (Retail)',
    'Mihira Bake House (Restaurant)',
    'Siriwardana Stores (Retail)',
    'Nadeeka Wholesale (Wholesale)',
    'Suhada Hotel (Restaurant)',
    'Nimali Groceries (Retail)',
    'Sithumina Traders (Wholesale)',
    'Senanayake Supermarket (Retail)',
    'Cargills Food City - Kuliyapitiya (Retail)',
    'Keells - Kuliyapitiya (Retail)'
]

# Holidays/Festivals (approximations for SL)
def get_festival(date):
    month = date.month
    day = date.day
    if month == 4 and 10 <= day <= 15:
        return 'Sinhala & Tamil New Year'
    elif month == 5 and 4 <= day <= 6:
        return 'Vesak'
    elif month == 6 and 2 <= day <= 4:
        return 'Poson'
    elif month == 12 and 24 <= day <= 26:
        return 'Christmas'
    elif month == 1 and 13 <= day <= 15:
        return 'Thai Pongal'
    elif month == 10 and 15 <= day <= 30: # Approximating Diwali
        return 'Deepavali'
    else:
        return 'None'

# Generate Dates
date_range_days = (end_date - start_date).days
dates = [start_date + timedelta(days=random.randint(0, date_range_days)) for _ in range(num_records)]
dates.sort() # Sort by date to make it chronological

# Generate Data
data = []
for d in dates:
    prod_id = random.choice(product_ids)
    prod_name = products[prod_id]
    shop_name = random.choice(shops)
    
    # Base Sales Quantity
    if '(Wholesale)' in shop_name:
        sales_qty = random.randint(50, 500)
    elif '(Restaurant)' in shop_name:
        sales_qty = random.randint(10, 100)
    else:
        sales_qty = random.randint(5, 50)
        
    # Weather factors
    temp = round(random.uniform(25.0, 35.0), 1)
    rainfall = round(random.uniform(0.0, 150.0), 1)
    
    # Holiday impact
    festival = get_festival(d)
    if festival != 'None':
        sales_qty = int(sales_qty * random.uniform(1.2, 1.8))
        promotion = 1
    else:
        promotion = 1 if random.random() < 0.2 else 0 # 20% chance of promotion on normal days
        if promotion == 1:
            sales_qty = int(sales_qty * random.uniform(1.1, 1.5))
            
    # Inventory & Supplier
    supplier_lead_time = random.randint(1, 14)
    inventory_level = random.randint(sales_qty, sales_qty * 5)
    
    # Seasonal Factor
    season = "Monsoon" if rainfall > 50 else "Dry"
    
    data.append([
        d.strftime("%Y-%m-%d"),
        shop_name,
        prod_id,
        prod_name,
        sales_qty,
        temp,
        rainfall,
        season,
        festival,
        promotion,
        supplier_lead_time,
        inventory_level
    ])

# Create headers
columns = [
    'Date', 'Client_Name', 'Product_ID', 'Product_Name', 
    'Sales_Quantity', 'Temperature_C', 'Rainfall_mm', 
    'Season', 'Festival_Holiday', 'Promotion', 
    'Supplier_Lead_Time_Days', 'Inventory_Level'
]

# Save to CSV
output_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'kuliyapitiya_spice_sales_dataset.csv')
with open(output_path, mode='w', newline='', encoding='utf-8') as file:
    writer = csv.writer(file)
    writer.writerow(columns)
    writer.writerows(data)

print(f"Dataset generated successfully at {output_path} with {len(data)} rows.")
