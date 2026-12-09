# Services

## `ai_retrieval_service.ts`: place search

Finds real places (restaurants, bars, cafés…) from a free-text query such as
`"pizza place in manhattan"`, using the
[Google Places API (New) Text Search](https://developers.google.com/maps/documentation/places/web-service/text-search).
It returns a short, typed list that is ready to show in the app.

### Setup

1. Copy `backend/.env.example` to `backend/.env` (it is git-ignored, never commit it).
2. Set `GOOGLE_MAPS_API_KEY` to a Google API key whose Google Cloud project has:
   - **Places API (New)** enabled (the legacy "Places API" is not enough), and
   - **billing** enabled.

   Without both, every call fails with `403 PERMISSION_DENIED`.

The service loads `backend/.env` itself, so callers don't need to do anything else.

### Usage

Import it with a relative path ending in `.ts` (the project runs TypeScript directly on Node 24):

```ts
// e.g. from src/rooms/room.ts
import { searchPlaces, type Place } from '../services/ai_retrieval_service.ts';

const places: Place[] = await searchPlaces('pizza place in manhattan');      // top 8 results
const fewer: Place[] = await searchPlaces('pizza place in manhattan', 3);    // or 1–20 results
```

`searchPlaces` is `async`, so it must be awaited inside an `async` function.

### What you get back

An array of `Place`, best match first:

```ts
type Place = {
  name: string;                       // "Joe's Pizza Broadway"
  address: string;                    // "1435 Broadway, New York, NY 10018, USA"
  description: string | null;         // short paragraph about the place
  descriptionIsAiGenerated: boolean;  // true if description was written by Gemini
  reviewSummary: string | null;       // what reviewers say, summarized by Gemini
  photoUrl: string | null;            // image URL, 800px wide, usable directly in <img src>
  photoAuthor: { name: string; profileUrl: string } | null; // photographer credit
};
```

- **No matches:** you get an empty array, not an error.
- **Missing data:** `description`, `reviewSummary`, `photoUrl` and `photoAuthor` can be `null`; handle that in the UI.
- **Description source:** Google's human-written summary is used when it exists, otherwise Gemini's.

### Errors

If Google rejects the request (bad key, no billing, quota…), `searchPlaces` throws an `Error` whose
message includes Google's status code, not its response body. Catch it where you call the service:

```ts
try {
  const places = await searchPlaces(query);
} catch {
  // Return a friendly error without logging search text or provider payloads.
}
```

If only a photo fails to load, the search still succeeds and that place gets `photoUrl: null`.

### Rules for displaying results

Google's terms require these when you show the data:

- **Photos:** show `photoAuthor.name` (ideally linked to `photoAuthor.profileUrl`) next to the photo.
- **Gemini text:** when `descriptionIsAiGenerated` is `true`, show "Summarized with Gemini" near the
  description. `reviewSummary` is always written by Gemini, so the same applies wherever you show it.

`photoUrl` does not contain the API key, so it is safe to send to the frontend.

### Cost

Each `searchPlaces` call is billed as **1 Text Search request plus 1 Place Photo request per
place returned** (9 requests with the default of 8 results). Asking for fewer results is cheaper.
The fields requested from Google are set in `FIELD_MASK` at the top of the file; adding fields
there can move every call to a more expensive pricing tier.

### Trying it from the terminal

From `backend/api`:

```sh
node -e 'import("./src/services/ai_retrieval_service.ts").then(m => m.searchPlaces("pizza place in manhattan")).then(r => console.log(JSON.stringify(r, null, 2)))'
```
