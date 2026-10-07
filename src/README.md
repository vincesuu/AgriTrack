# Source structure

- `components/` - Reusable screen layouts, farm/crop selectors, activity records, list rows, labels, and quick actions.
- `screens/` - Full-screen views that make up the app.
- `navigation/` - The bottom-tab navigator, More destinations, and their TypeScript route definitions.
- `services/` - Supabase client, authentication, farm/crop/activity/problem-report data operations, and direct Open-Meteo weather requests.
- `hooks/` - Reusable React hooks.
- `types/` - Shared TypeScript types and interfaces.
- `utils/` - Small, general-purpose helper functions.
- `constants/` - Shared colors, spacing, typography, corner radii, Bohol locations, and approximate Bohol municipality coordinates.

The Home, Farms, Crops, Activities, and More tabs share the AgriTrack visual theme.
Farm locations are restricted to Tagbilaran City and the 47 municipalities of Bohol.
The Farms tab reads and manages authenticated farmers' farm records in Supabase.
Other example farm data is for preview only.
The Crops tab reads and manages crops linked to the authenticated farmer's farms.
The Activities tab reads and manages activities for the authenticated farmer's farms;
activities may optionally be linked to a crop belonging to the selected farm.
The Crop Problems destination reads and manages reports for farms and crops returned
by the authenticated user's existing services; Supabase RLS remains the ownership boundary.
Farms, crops, activities, and crop problem reports keep an AsyncStorage cache
scoped to the locally persisted authenticated Supabase user ID. If a refresh fails,
screens can show the last saved records with a stale-data notice. Farm, Crop,
Activity, and Crop Problem writes that fail specifically for connectivity reasons
are saved to the shared offline queue and merged over cached reads. Other server,
authentication, and validation errors are not queued.
Cache entries remain on-device after sign-out but are inaccessible without a matching
authenticated session.
For Phase 2A farm updates, the latest local edit is applied when connectivity returns;
this last-write-wins policy does not reconcile concurrent edits made on another device.
Farm create, update, and delete operations that fail specifically for connectivity
reasons are persisted in the shared user-scoped AsyncStorage queue. Locally created farms
use a UUID v4 as their stable ID, and pending changes are replayed when the Farms screen
or Crops screen is focused or the farmer retries sync. A server-rejected change remains
visible as failed and can be retried; it is not discarded. Activity create, update, and
delete operations also use the shared queue, with local UUIDs, latest-edit compaction,
and immediate local visibility. Activity synchronization waits for pending Farm and Crop
creates and processes those dependencies first. Successful Activity sync reconciles its
cache before removing the queued operation; failed sync retains it. Crop Problem
create, update, and delete operations use the same queue, cache reconciliation, and
retry behavior; their required Farm and Crop relationships are respected, so a
report remains pending until queued parent creates succeed. Crop create, update, and
delete operations also use this same queue and sync flow, with queued Crop edits
applying the latest local edit. Crop creates
linked to a pending Farm create remain queued until that Farm is confirmed by Supabase; each screen
shows its own pending Crop or Farm operation counts.
The Weather destination fetches current conditions and a 5-day forecast directly from Open-Meteo
for a selected farm, using saved farm coordinates when valid and approximate municipality
coordinates otherwise. Weather forecasts are not stored in Supabase or the entity cache.
The More tab provides access to Weather, Crop Problems, and Profile. Profile information
is loaded and updated for the authenticated user; language and notification preferences
are marked as coming soon.
Email/password sign-in and registration use Supabase Auth. Registration creates a matching
profile row when an authenticated session is available; if email confirmation is enabled,
the row is created at the user's first successful sign-in.

Supabase client configuration is in `services/supabase.ts`. Copy the root `.env.example`
to `.env` and set `SUPABASE_URL` and `SUPABASE_ANON_KEY` from your Supabase project.
Only the public anon key belongs in a mobile app; never use a service-role key.
The `.env` file is ignored by Git. Restart Metro after changing environment values.
