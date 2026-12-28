
from matching import calculate_similarity

lost_report = {
    "item_name": "Blue Water Bottle",
    "category": "Water bottles",
    "description": "Blue plastic bottle with a white sticker",
    "location": "College Library"
}

found_report = {
    "item_name": "Blue Bottle",
    "category": "Water bottles",
    "description": "Blue plastic bottle with a white label",
    "location": "College Library"
}

score = calculate_similarity(lost_report, found_report)

print("Lost Item:", lost_report["item_name"])
print("Found Item:", found_report["item_name"])
print("Similarity Score:", score, "%")
