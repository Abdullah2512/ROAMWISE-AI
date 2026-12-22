"""Seed a starter catalog of Pakistan tours and upcoming departures.

Usage (from the backend directory):
    python -m app.scripts.seed_catalog

Idempotent: tours are matched by slug and departures by (tour, date), so
running it again only adds what is missing. It never updates or deletes
existing rows. Intended for local development and first-time setup; the
admin dashboard manages the catalog afterwards.
"""
from datetime import date, timedelta
from decimal import Decimal

from sqlalchemy import select

from app.core.database import SessionLocal
from app.models import Tour, TourDeparture

DEPARTURE_OFFSETS_DAYS = (14, 35, 63)
DEFAULT_SEAT_CAPACITY = 18


def _days(*items: tuple[str, str]) -> list[dict]:
    return [
        {"day": number, "title": title, "description": description}
        for number, (title, description) in enumerate(items, start=1)
    ]


TOURS: list[dict] = [
    {
        "title": "Hunza Valley & Attabad Lake Explorer",
        "slug": "hunza-valley-attabad-lake-explorer",
        "destination": "Hunza Valley",
        "price_per_person": Decimal("74500.00"),
        "duration_days": 6,
        "description": (
            "Travel the Karakoram Highway to Hunza for apricot orchards, "
            "Baltit and Altit forts, the turquoise Attabad Lake and the "
            "Passu Cones. Includes transport from Islamabad, hotel stays, "
            "breakfast and dinner, and a local guide."
        ),
        "itinerary": _days(
            ("Islamabad to Chilas", "Drive along the Karakoram Highway with stops at Besham."),
            ("Chilas to Karimabad", "Nanga Parbat viewpoint and the meeting point of three mountain ranges."),
            ("Karimabad heritage", "Guided visits to Baltit and Altit forts and Eagle's Nest at sunset."),
            ("Attabad Lake & Passu", "Boating on Attabad Lake, Hussaini suspension bridge and Passu Cones."),
            ("Hunza to Chilas", "Return drive with a stop at Rakaposhi viewpoint."),
            ("Chilas to Islamabad", "Drive back to Islamabad; tour ends in the evening."),
        ),
    },
    {
        "title": "Skardu, Shangrila & Deosai Plains",
        "slug": "skardu-shangrila-deosai-plains",
        "destination": "Skardu",
        "price_per_person": Decimal("89000.00"),
        "duration_days": 7,
        "description": (
            "Discover Baltistan: the cold desert of Katpana, Upper Kachura "
            "and Shangrila lakes, Shigar Fort and a jeep safari across the "
            "Deosai high plateau. Hotels, jeeps and guide included."
        ),
        "itinerary": _days(
            ("Islamabad to Chilas", "Scenic drive through the Kohistan region."),
            ("Chilas to Skardu", "Follow the Indus river gorge into Baltistan."),
            ("Shangrila & Kachura", "Visit Lower and Upper Kachura lakes."),
            ("Shigar Fort & Katpana", "Shigar Fort in the morning, Katpana cold desert at sunset."),
            ("Deosai Plains", "Full-day jeep safari to Sheosar Lake on the Deosai plateau."),
            ("Skardu to Chilas", "Begin the return journey."),
            ("Chilas to Islamabad", "Arrive in Islamabad in the evening."),
        ),
    },
    {
        "title": "Swat Valley & Kalam Getaway",
        "slug": "swat-valley-kalam-getaway",
        "destination": "Swat Valley",
        "price_per_person": Decimal("42500.00"),
        "duration_days": 4,
        "description": (
            "A short escape to the Switzerland of the East: Malam Jabba, "
            "Mingora's Buddhist heritage, the Kalam forests and Mahodand "
            "Lake. Transport, hotels and breakfast included."
        ),
        "itinerary": _days(
            ("Islamabad to Swat", "Drive via the Malakand pass; evening in Mingora."),
            ("Malam Jabba", "Chairlift and zipline at Malam Jabba, Swat Museum visit."),
            ("Kalam & Mahodand Lake", "Jeep ride to Mahodand Lake through Ushu forest."),
            ("Return to Islamabad", "Stop at Fizagat park; arrive in the evening."),
        ),
    },
    {
        "title": "Naran, Kaghan & Saif-ul-Malook",
        "slug": "naran-kaghan-saif-ul-malook",
        "destination": "Naran",
        "price_per_person": Decimal("38900.00"),
        "duration_days": 4,
        "description": (
            "Summer trip through the Kaghan Valley to Naran, the alpine "
            "Lake Saif-ul-Malook and Babusar Top. Includes transport, "
            "hotels, breakfast and jeep transfers."
        ),
        "itinerary": _days(
            ("Islamabad to Naran", "Drive via Balakot and the Kunhar river."),
            ("Lake Saif-ul-Malook", "Jeep transfer to the lake; optional pony ride."),
            ("Babusar Top & Lulusar", "Visit Lulusar Lake and the Babusar Pass viewpoint."),
            ("Naran to Islamabad", "Return drive with a stop in Shogran viewpoint area."),
        ),
    },
    {
        "title": "Chitral & Kalash Valley Culture Tour",
        "slug": "chitral-kalash-valley-culture-tour",
        "destination": "Chitral",
        "price_per_person": Decimal("67500.00"),
        "duration_days": 6,
        "description": (
            "Cross the Lowari Tunnel to Chitral, meet the Kalash people in "
            "Bumburet, and visit Chitral Fort and the Shahi Mosque. Hotels, "
            "transport and a cultural guide included."
        ),
        "itinerary": _days(
            ("Islamabad to Dir", "Drive through Malakand and Lower Dir."),
            ("Dir to Chitral", "Cross the Lowari Tunnel into Chitral."),
            ("Chitral town", "Chitral Fort, Shahi Mosque and the bazaar."),
            ("Kalash Valley", "Bumburet village, Kalash museum and traditional homes."),
            ("Chitral to Dir", "Begin the return drive."),
            ("Dir to Islamabad", "Arrive in Islamabad in the evening."),
        ),
    },
    {
        "title": "Lahore Heritage Weekend",
        "slug": "lahore-heritage-weekend",
        "destination": "Lahore",
        "price_per_person": Decimal("24500.00"),
        "duration_days": 2,
        "description": (
            "Mughal and Sikh heritage in the walled city: Badshahi Mosque, "
            "Lahore Fort, Wazir Khan Mosque, the Wagah border ceremony and "
            "a food street dinner. Hotel and guided tours included."
        ),
        "itinerary": _days(
            ("Walled city", "Lahore Fort, Badshahi Mosque, Wazir Khan Mosque and dinner at the food street."),
            ("Gardens & Wagah", "Shalimar Gardens, Lahore Museum and the Wagah border ceremony."),
        ),
    },
    {
        "title": "Islamabad & Murree Hills Escape",
        "slug": "islamabad-murree-hills-escape",
        "destination": "Murree",
        "price_per_person": Decimal("27500.00"),
        "duration_days": 3,
        "description": (
            "Faisal Mosque, Daman-e-Koh and the Pakistan Monument in "
            "Islamabad, then the pine-covered Murree hills, Mall Road and "
            "Patriata chairlift. Transport and hotels included."
        ),
        "itinerary": _days(
            ("Islamabad", "Faisal Mosque, Pakistan Monument and Daman-e-Koh."),
            ("Murree & Patriata", "Mall Road, Kashmir Point and the Patriata chairlift."),
            ("Nathia Gali", "Morning walk on the Mukshpuri trail; return to Islamabad."),
        ),
    },
    {
        "title": "Karachi Coastline & City Lights",
        "slug": "karachi-coastline-city-lights",
        "destination": "Karachi",
        "price_per_person": Decimal("31000.00"),
        "duration_days": 3,
        "description": (
            "Quaid's Mausoleum, Mohatta Palace, Clifton and a boat trip "
            "off Manora, plus seafood at Port Grand. Hotel, transfers and "
            "guided tours included."
        ),
        "itinerary": _days(
            ("City landmarks", "Mazar-e-Quaid, Frere Hall and Mohatta Palace."),
            ("Coast & Manora", "Boat trip to Manora island; evening at Clifton beach."),
            ("Markets & departure", "Empress Market and Port Grand; tour ends after lunch."),
        ),
    },
]


def main() -> None:
    today = date.today()
    created_tours = 0
    created_departures = 0
    with SessionLocal() as db:
        for data in TOURS:
            tour = db.scalar(select(Tour).where(Tour.slug == data["slug"]))
            if tour is None:
                tour = Tour(**data, is_active=True, image_urls=[])
                db.add(tour)
                db.flush()
                created_tours += 1
            for offset in DEPARTURE_OFFSETS_DAYS:
                departure_date = today + timedelta(days=offset)
                exists = db.scalar(
                    select(TourDeparture.id).where(
                        TourDeparture.tour_id == tour.id,
                        TourDeparture.departure_date == departure_date,
                    )
                )
                if exists is None:
                    db.add(
                        TourDeparture(
                            tour_id=tour.id,
                            departure_date=departure_date,
                            seat_capacity=DEFAULT_SEAT_CAPACITY,
                            is_available=True,
                        )
                    )
                    created_departures += 1
        db.commit()
    print(
        f"Seed complete: {created_tours} tours and "
        f"{created_departures} departures added."
    )


if __name__ == "__main__":
    main()
