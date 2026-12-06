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
    "Grains and Cereals",
    "Pulses and Legumes",
    "Vegetables",
    "Dairy Products",
    "Dry Fruits and Nuts",
    "Fruits",
    "Juices",
    "Snacks",
    "Sweets and Desserts",
    "Other",
]

# Category names used for the dashboard counters.
CAT_MEALS = "Meals"
CAT_FRUITS = "Fruits"
CAT_VEGETABLES = "Vegetables"
CAT_DRINKS = {"Juices", "Beverages"}
