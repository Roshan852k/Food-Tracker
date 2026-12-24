"""Reference data shared by the seed code, the Alembic migration and the services."""

MEAL_TYPES = [
    "Breakfast",
    "Mid-Morning",
    "Lunch",
    "Evening Snacks",
    "Dinner",
    "Before Bed",
    "Other",
]

DEFAULT_CATEGORIES = [
    "Meals",
    "Fruits",
    "Vegetables",
    "Juices",
    "Beverages",
    "Dairy Products",
    "Snacks",
    "Sweets and Desserts",
    "Dry Fruits and Nuts",
    "Drinks and Beverages",
    "Other",
]

NUTRIENTS = [
    ("Carbohydrates", "Primary energy source"),
    ("Proteins", "Muscle growth and repair"),
    ("Fats", "Energy storage, hormones and nutrient absorption"),
    ("Dietary Fiber", "Digestion and gut health"),
    ("Probiotics", "Live beneficial bacteria for gut health"),
    ("Antioxidants", "Protect cells from damage and support immunity"),
]

# Category names used for the dashboard counters.
CAT_MEALS = "Meals"
CAT_FRUITS = "Fruits"
CAT_VEGETABLES = "Vegetables"
CAT_DRINKS = {"Juices", "Beverages"}
