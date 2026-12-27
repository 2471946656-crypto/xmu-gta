"""Xiang'an survey frame in metres. See README.md for the East Gate datum."""

# Midpoint of OSM nodes 13457263758 and 13457263759, latitude then longitude.
ORIGIN = (24.6105523, 118.31505555)
METRES_PER_DEGREE = (110781, 101248)


def local(lat, lon):
    """Game X (north), Z (east), at the same precision as xiangan.json."""
    return (round((lat - ORIGIN[0]) * METRES_PER_DEGREE[0], 1),
            round((lon - ORIGIN[1]) * METRES_PER_DEGREE[1], 1))
