import os
import django  # type: ignore

# Setup Django environment
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from apps.raw_materials.models import RawMaterial  # noqa: E402
from apps.products.models import Product  # noqa: E402
from django.db.utils import IntegrityError  # noqa: E402  # type: ignore

raw_materials_data = [
    {"id": "RM001", "name": "Dried Red Chillies", "category": "whole_spice", "unit": "kg"},
    {"id": "RM002", "name": "Coriander Seeds", "category": "seed", "unit": "kg"},
    {"id": "RM003", "name": "Cumin Seeds", "category": "seed", "unit": "kg"},
    {"id": "RM004", "name": "Fennel Seeds", "category": "seed", "unit": "kg"},
    {"id": "RM005", "name": "Cinnamon Sticks", "category": "whole_spice", "unit": "kg"},
    {"id": "RM006", "name": "Dried Cloves", "category": "whole_spice", "unit": "kg"},
    {"id": "RM007", "name": "Cardamom Pods", "category": "whole_spice", "unit": "kg"},
    {"id": "RM008", "name": "Mustard Seeds", "category": "seed", "unit": "kg"},
    {"id": "RM009", "name": "Dried Black Pepper", "category": "whole_spice", "unit": "kg"},
    {"id": "RM010", "name": "Dried Curry Leaves", "category": "herb", "unit": "kg"},
    {"id": "RM011", "name": "Dried Turmeric", "category": "whole_spice", "unit": "kg"},
    {"id": "RM012", "name": "Tamarind", "category": "additive", "unit": "kg"},
    {"id": "RM013", "name": "Chilli Flakes", "category": "whole_spice", "unit": "kg"},
    {"id": "RM014", "name": "50g Stand-up Pouch", "category": "packaging", "unit": "units"},
    {"id": "RM015", "name": "100g Stand-up Pouch", "category": "packaging", "unit": "units"},
    {"id": "RM016", "name": "250g Stand-up Pouch", "category": "packaging", "unit": "units"},
    {"id": "RM017", "name": "500g Stand-up Pouch", "category": "packaging", "unit": "units"},
    {"id": "RM018", "name": "1kg Stand-up Pouch", "category": "packaging", "unit": "units"},
    {"id": "RM019", "name": "50g Product Label", "category": "packaging", "unit": "units"},
    {"id": "RM020", "name": "100g Product Label", "category": "packaging", "unit": "units"},
    {"id": "RM021", "name": "250g Product Label", "category": "packaging", "unit": "units"},
    {"id": "RM022", "name": "500g Product Label", "category": "packaging", "unit": "units"},
    {"id": "RM023", "name": "1kg Product Label", "category": "packaging", "unit": "units"},
    {"id": "RM024", "name": "Carton Boxes", "category": "packaging", "unit": "units"},
    {"id": "RM025", "name": "Shrink Wrap Film", "category": "packaging", "unit": "units"},
    {"id": "RM026", "name": "Sealing Tape", "category": "packaging", "unit": "units"},
]

products_data = [
    {"id": "P001", "name": "Chilli Powder", "category": "chilli"},
    {"id": "P002", "name": "Roasted Chilli Powder", "category": "chilli"},
    {"id": "P003", "name": "Chilli Flakes", "category": "chilli"},
    {"id": "P004", "name": "Curry Powder", "category": "curry_powder"},
    {"id": "P005", "name": "Roasted Curry Powder", "category": "curry_powder"},
    {"id": "P006", "name": "Meat Curry Powder", "category": "curry_powder"},
    {"id": "P007", "name": "Turmeric Powder", "category": "other"},
    {"id": "P008", "name": "Black Pepper Powder", "category": "other"},
    {"id": "P009", "name": "Curry Leaves Powder", "category": "herb"},
    {"id": "P010", "name": "Coriander Powder", "category": "other"},
    {"id": "P011", "name": "Cumin Powder", "category": "other"},
    {"id": "P012", "name": "Fennel Powder", "category": "other"},
    {"id": "P013", "name": "Cinnamon Powder", "category": "other"},
    {"id": "P014", "name": "Clove Powder", "category": "other"},
    {"id": "P015", "name": "Cardamom Powder", "category": "other"},
    {"id": "P016", "name": "Mustard Powder", "category": "other"},
    {"id": "P017", "name": "Tamarind Mix", "category": "blend"},
]


def seed_raw_materials():
    print("Seeding Raw Materials...")
    for rm in raw_materials_data:
        try:
            try:
                obj = RawMaterial.objects.get(barcode=rm['id'])  # type: ignore
                obj.name = rm['name']
                obj.category = rm['category']
                obj.unit = rm['unit']
                obj.save()
                print(f"Updated Raw Material: {obj.name}")
            except RawMaterial.DoesNotExist:  # type: ignore
                try:
                    obj = RawMaterial.objects.get(name=rm['name'])  # type: ignore
                    obj.barcode = rm['id']
                    obj.category = rm['category']
                    obj.unit = rm['unit']
                    obj.save()
                    print(f"Updated Raw Material (by name): {obj.name}")
                except RawMaterial.DoesNotExist:  # type: ignore
                    obj = RawMaterial.objects.create(  # type: ignore
                        barcode=rm['id'], name=rm['name'],
                        category=rm['category'], unit=rm['unit']
                    )
                    print(f"Created Raw Material: {obj.name}")
        except IntegrityError as e:
            print(f"Skipped {rm['name']} due to constraint conflict: {e}")

def seed_products():
    print("Seeding Products...")
    pack_sizes = "Available Pack Sizes: 50g, 100g, 250g, 500g, 1kg"
    for prod in products_data:
        try:
            try:
                obj = Product.objects.get(barcode=prod['id'])  # type: ignore
                obj.name = prod['name']
                obj.category = prod['category']
                obj.unit = 'packets'
                obj.description = pack_sizes
                obj.save()
                print(f"Updated Product: {obj.name}")
            except Product.DoesNotExist:  # type: ignore
                try:
                    obj = Product.objects.get(name=prod['name'])  # type: ignore
                    obj.barcode = prod['id']
                    obj.category = prod['category']
                    obj.unit = 'packets'
                    obj.description = pack_sizes
                    obj.save()
                    print(f"Updated Product (by name): {obj.name}")
                except Product.DoesNotExist:  # type: ignore
                    obj = Product.objects.create(  # type: ignore
                        barcode=prod['id'], name=prod['name'],
                        category=prod['category'], unit='packets',
                        description=pack_sizes
                    )
                    print(f"Created Product: {obj.name}")
        except IntegrityError as e:
            print(f"Skipped {prod['name']} due to constraint conflict: {e}")

if __name__ == "__main__":
    seed_raw_materials()
    seed_products()
    print("Seeding complete.")
