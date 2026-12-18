from math import radians, sin, cos, sqrt, atan2


def calculate_distance(lat1, lon1, lat2, lon2):
    """
    Calculate distance between two locations in kilometers
    using the Haversine formula.
    """

    earth_radius = 6371

    lat1 = radians(lat1)
    lon1 = radians(lon1)
    lat2 = radians(lat2)
    lon2 = radians(lon2)

    dlat = lat2 - lat1
    dlon = lon2 - lon1

    a = (
        sin(dlat / 2) ** 2
        + cos(lat1) * cos(lat2) * sin(dlon / 2) ** 2
    )

    c = 2 * atan2(sqrt(a), sqrt(1 - a))

    return round(earth_radius * c, 2)


def estimate_travel_time(distance_km):
    """
    Estimate travel time assuming an average speed of 30 km/h.
    """

    average_speed = 30

    time_hours = distance_km / average_speed
    time_minutes = time_hours * 60

    return round(time_minutes)
