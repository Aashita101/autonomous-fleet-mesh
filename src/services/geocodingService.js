const NOMINATIM_BASE_URL = "https://nominatim.openstreetmap.org/search";

/**
 * Asynchronous geocoding:
 * - This function issues a non-blocking HTTP call to Nominatim.
 * - UI remains responsive while the request is in-flight.
 * - The first high-confidence match is transformed into lat/lng for routing.
 */
export async function geocodePlaceName(placeName) {
  const query = placeName.trim();
  if (!query) {
    return null;
  }

  const params = new URLSearchParams({
    q: `${query}, Bengaluru`,
    format: "json",
    limit: "1",
    addressdetails: "1",
  });

  const response = await fetch(`${NOMINATIM_BASE_URL}?${params.toString()}`, {
    headers: {
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    throw new Error(`Geocoding failed with status ${response.status}`);
  }

  const data = await response.json();
  if (!Array.isArray(data) || data.length === 0) {
    return null;
  }

  const topMatch = data[0];
  return {
    lat: Number.parseFloat(topMatch.lat),
    lng: Number.parseFloat(topMatch.lon),
    label: topMatch.display_name,
  };
}
