// Searches places with the Google Places API (New) Text Search endpoint.
// https://developers.google.com/maps/documentation/places/web-service/text-search
//
// Usage:
//   import { searchPlaces } from '../services/ai_retrieval_service.ts';
//   const places = await searchPlaces('pizza place in manhattan');
//   places[0].name, places[0].photoUrl, ...

/** A place, simplified for the app. */
export type Place = {
  name: string;
  address: string;
  /** Short paragraph about the place, or null if Google has none. */
  description: string | null;
  /** True when description was written by Gemini; Google asks to show "Summarized with Gemini". */
  descriptionIsAiGenerated: boolean;
  /** What reviewers say, summarized by Gemini, or null if Google has none. */
  reviewSummary: string | null;
  /** Image URL usable directly in <img src>, or null if there is no photo. */
  photoUrl: string | null;
  /** Photographer credit, which Google requires to be shown next to the photo. */
  photoAuthor: { name: string; profileUrl: string } | null;
  /** Where the place is, so each phone can work out its own distance to it. */
  location: { latitude: number; longitude: number } | null;
  /** Display-ready price, e.g. "$10–20" (from priceRange) or "$$" (from priceLevel), or null. */
  price: string | null;
  /** Google rating out of 5, or null. */
  rating: number | null;
  /** Link that opens the place in Google Maps, or null. */
  mapsUrl: string | null;
};

/** Optional point to search around, e.g. the host's phone location. */
export type Near = { latitude: number; longitude: number };

const TEXT_SEARCH_URL = "https://places.googleapis.com/v1/places:searchText";
const PLACES_BASE_URL = "https://places.googleapis.com/v1";
const PHOTO_MAX_WIDTH_PX = 1200; // shown big on the swipe card
const NEAR_RADIUS_M = 15_000; // how far around `near` to prefer results (Google allows up to 50 km)

// Fields to return for each place (required by the API).
// editorialSummary is missing for some places; generativeSummary is the fallback.
// Billing: a request is charged at the highest tier of any field here. The summaries are already the
// top tier ("Enterprise + Atmosphere"), so location, price, rating and the Maps link add no cost.
const FIELD_MASK = [
  "places.displayName",
  "places.formattedAddress",
  "places.photos",
  "places.editorialSummary",
  "places.generativeSummary",
  "places.reviewSummary",
  "places.location",
  "places.priceLevel",
  "places.priceRange",
  "places.rating",
  "places.googleMapsUri",
].join(",");

// Load backend/.env if there is one (Node built-in, no dotenv needed). Optional: on Render and in
// tests the variables come from the environment instead, and a missing file must not crash the server.
try {
  process.loadEnvFile(new URL("../../../.env", import.meta.url));
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
}

// The parts of Google's response that we read.
type GooglePlace = {
  displayName?: { text: string };
  formattedAddress?: string;
  editorialSummary?: { text: string };
  generativeSummary?: { overview?: { text: string } };
  reviewSummary?: { text?: { text: string } };
  photos?: { name: string; authorAttributions?: { displayName: string; uri: string }[] }[];
  location?: { latitude: number; longitude: number };
  priceLevel?: string;
  priceRange?: { startPrice?: Money; endPrice?: Money };
  rating?: number;
  googleMapsUri?: string;
};

type Money = { currencyCode?: string; units?: string };

const PRICE_LEVELS: Record<string, string> = {
  PRICE_LEVEL_FREE: "Free",
  PRICE_LEVEL_INEXPENSIVE: "$",
  PRICE_LEVEL_MODERATE: "$$",
  PRICE_LEVEL_EXPENSIVE: "$$$",
  PRICE_LEVEL_VERY_EXPENSIVE: "$$$$",
};

function getApiKey(): string {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) throw new Error("GOOGLE_MAPS_API_KEY is not set in backend/.env");
  return apiKey;
}

/**
 * Returns the top places matching a free-text query, e.g. "pizza place in manhattan".
 * pageSize: max number of places to return (1-20).
 * near: prefer places around this point (ignored by Google when the query names a place, e.g. "in manhattan").
 */
export async function searchPlaces(textQuery: string, pageSize = 8, near?: Near): Promise<Place[]> {
  const response = await fetch(TEXT_SEARCH_URL, {
    signal: AbortSignal.timeout(30_000),
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": getApiKey(),
      "X-Goog-FieldMask": FIELD_MASK,
    },
    body: JSON.stringify({
      textQuery,
      pageSize,
      ...(near && { locationBias: { circle: { center: near, radius: NEAR_RADIUS_M } } }),
    }),
  });

  if (!response.ok) {
    throw new Error(`Places Text Search failed (${response.status})`);
  }

  // Google omits "places" entirely when nothing matches.
  const { places = [] } = (await response.json()) as { places?: GooglePlace[] };
  return Promise.all(places.map(toPlace));
}

async function toPlace(place: GooglePlace): Promise<Place> {
  const editorial = place.editorialSummary?.text;
  const generative = place.generativeSummary?.overview?.text;
  const photo = place.photos?.[0];
  const author = photo?.authorAttributions?.[0];

  return {
    name: place.displayName?.text ?? "",
    address: place.formattedAddress ?? "",
    description: editorial ?? generative ?? null,
    descriptionIsAiGenerated: !editorial && !!generative,
    reviewSummary: place.reviewSummary?.text?.text ?? null,
    photoUrl: photo ? await getPhotoUrl(photo.name) : null,
    photoAuthor: author ? { name: author.displayName, profileUrl: author.uri } : null,
    location: place.location ?? null,
    price: formatPrice(place),
    rating: typeof place.rating === "number" ? place.rating : null,
    mapsUrl: place.googleMapsUri ?? null,
  };
}

// "$10–20" when Google has a price range, otherwise "$"–"$$$$" from the price level.
function formatPrice(place: GooglePlace): string | null {
  const start = place.priceRange?.startPrice;
  const end = place.priceRange?.endPrice;
  if (start?.units) {
    const symbol = start.currencyCode === "USD" || !start.currencyCode ? "$" : `${start.currencyCode} `;
    return end?.units ? `${symbol}${start.units}–${end.units}` : `${symbol}${start.units}+`;
  }
  return (place.priceLevel && PRICE_LEVELS[place.priceLevel]) || null;
}

// Turns a photo reference into a public image URL. The URL does not contain the API key,
// so it is safe to send to the app. Each call is billed as a Place Photo request.
async function getPhotoUrl(photoName: string): Promise<string | null> {
  const url = `${PLACES_BASE_URL}/${photoName}/media?maxWidthPx=${PHOTO_MAX_WIDTH_PX}&skipHttpRedirect=true`;
  const response = await fetch(url, { headers: { "X-Goog-Api-Key": getApiKey() }, signal: AbortSignal.timeout(30_000) });
  if (!response.ok) return null; // a missing photo should not fail the whole search
  const { photoUri } = (await response.json()) as { photoUri?: string };
  return photoUri ?? null;
}
