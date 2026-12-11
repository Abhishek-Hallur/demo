import { ApiError } from '../utils/ApiError.js';

const cache = new Map();
let lastRequestAt = 0;
let geocodeQueue = Promise.resolve();

export function searchAddress(query) {
  const normalized = query.trim().toLowerCase();
  const cached = cache.get(normalized);
  if (cached && cached.expiresAt > Date.now()) return Promise.resolve(cached.result);

  const task = geocodeQueue.then(async () => {
    const cachedAgain = cache.get(normalized);
    if (cachedAgain && cachedAgain.expiresAt > Date.now()) return cachedAgain.result;
    const waitMs = Math.max(0, 1000 - (Date.now() - lastRequestAt));
    if (waitMs) await new Promise((resolve) => setTimeout(resolve, waitMs));
    lastRequestAt = Date.now();

    let response;
    try {
      response = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(query.trim())}`, {
        headers: {
          'User-Agent': 'SafeRoadSchoolTransport/1.0 (school admin address lookup)',
          'Accept-Language': 'en'
        },
        signal: AbortSignal.timeout(7000)
      });
    } catch {
      throw new ApiError(503, 'GEOCODING_UNAVAILABLE', 'Address search is temporarily unavailable');
    }
    if (!response.ok) throw new ApiError(503, 'GEOCODING_UNAVAILABLE', 'Address search is temporarily unavailable');
    const records = await response.json();
    const first = records[0];
    const result = first ? { lat: Number(first.lat), lng: Number(first.lon), address: first.display_name } : null;
    cache.set(normalized, { result, expiresAt: Date.now() + 6 * 60 * 60 * 1000 });
    if (cache.size > 500) cache.delete(cache.keys().next().value);
    return result;
  });
  geocodeQueue = task.catch(() => undefined);
  return task;
}
