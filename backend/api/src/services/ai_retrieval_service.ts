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
};

const TEXT_SEARCH_URL = "https://places.googleapis.com/v1/places:searchText";
const PLACES_BASE_URL = "https://places.googleapis.com/v1";
const PHOTO_MAX_WIDTH_PX = 800;

// Fields to return for each place (required by the API).
// editorialSummary is missing for some places; generativeSummary is the fallback.
const FIELD_MASK = "places.displayName,places.formattedAddress,places.photos,places.editorialSummary,places.generativeSummary,places.reviewSummary";

// Load backend/.env (Node built-in, no dotenv needed).
process.loadEnvFile(new URL("../../../.env", import.meta.url));

// The parts of Google's response that we read.
type GooglePlace = {
  displayName?: { text: string };
  formattedAddress?: string;
  editorialSummary?: { text: string };
  generativeSummary?: { overview?: { text: string } };
  reviewSummary?: { text?: { text: string } };
  photos?: { name: string; authorAttributions?: { displayName: string; uri: string }[] }[];
};

function getApiKey(): string {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) throw new Error("GOOGLE_MAPS_API_KEY is not set in backend/.env");
  return apiKey;
}

/**
 * Returns the top places matching a free-text query, e.g. "pizza place in manhattan".
 * pageSize: max number of places to return (1-20).
 */
export async function searchPlaces(textQuery: string, pageSize = 8): Promise<Place[]> {
  const response = await fetch(TEXT_SEARCH_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": getApiKey(),
      "X-Goog-FieldMask": FIELD_MASK,
    },
    body: JSON.stringify({ textQuery, pageSize }),
  });

  if (!response.ok) {
    throw new Error(`Places Text Search failed (${response.status}): ${await response.text()}`);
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
  };
}

// Turns a photo reference into a public image URL. The URL does not contain the API key,
// so it is safe to send to the app. Each call is billed as a Place Photo request.
async function getPhotoUrl(photoName: string): Promise<string | null> {
  const url = `${PLACES_BASE_URL}/${photoName}/media?maxWidthPx=${PHOTO_MAX_WIDTH_PX}&skipHttpRedirect=true`;
  const response = await fetch(url, { headers: { "X-Goog-Api-Key": getApiKey() } });
  if (!response.ok) return null; // a missing photo should not fail the whole search
  const { photoUri } = (await response.json()) as { photoUri?: string };
  return photoUri ?? null;
}
