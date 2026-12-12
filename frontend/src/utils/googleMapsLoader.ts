// Google Maps Script Loader, Places Suggestion & Geocoding Cache Utility

let googleMapsPromise: Promise<typeof google.maps> | null = null;
const geocodeCache = new Map<string, { lat: number; lng: number }>();

export interface PlaceSuggestion {
  mainText: string;
  secondaryText?: string;
  fullText: string;
  lat?: number;
  lng?: number;
  source: 'local' | 'google' | 'nominatim';
  resolveCoords?: () => Promise<{ lat: number; lng: number; formattedAddress?: string } | null>;
}

// Curated Greater Kolkata & Bengal real estate hubs with verified coordinates
export const LOCAL_WB_HUBS: Array<{ name: string; fullText: string; lat: number; lng: number; aliases?: string[] }> = [
  { name: 'Madhyamgram Station', fullText: 'Madhyamgram Railway Station, Sodepur-Barasat Road, Madhyamgram, North 24 Parganas, West Bengal, 700130, India', lat: 22.694784, lng: 88.453018, aliases: ['madhamgram station', 'madhyamgram railway', 'madhamgram railway'] },
  { name: 'Madhyamgram', fullText: 'Madhyamgram Chowmatha, Jessore Road, Madhyamgram, North 24 Parganas, West Bengal, 700129, India', lat: 22.6929, lng: 88.4648, aliases: ['madhamgram', 'madhyam', 'madhyamgram chowmatha'] },
  { name: 'Hridaypur', fullText: 'Hridaypur Railway Station, Hridaypur Station Road, Barasat, North 24 Parganas, West Bengal, 700127, India', lat: 22.7110, lng: 88.4700, aliases: ['hridoypur', 'hridaypur station', 'hridoypur station'] },
  { name: 'Barasat', fullText: 'Barasat Railway Station, Old Kalibari Road, Champadali, Barasat, North 24 Parganas, West Bengal, 700125, India', lat: 22.7242, lng: 88.4834, aliases: ['barasat station'] },
  { name: 'Champadali', fullText: 'Champadali Crossing, Barasat, North 24 Parganas, West Bengal, 700124, India', lat: 22.7202, lng: 88.4675, aliases: ['chapadali'] },
  { name: 'Sodepur', fullText: 'Sodepur, Panihati, North 24 Parganas, West Bengal, 700110, India', lat: 22.6982, lng: 88.3905, aliases: ['sodepore'] },
  { name: 'Agarpara', fullText: 'Agarpara, Nilgunj Road, Panihati, North 24 Parganas, West Bengal, 700058, India', lat: 22.6829, lng: 88.3854, aliases: ['agarparah', 'shaktipur', 'agarpara station'] },
  { name: 'Panihati', fullText: 'Panihati, North 24 Parganas, Kolkata, West Bengal', lat: 22.6902, lng: 88.3970 },
  { name: 'New Barrackpore', fullText: 'New Barrackpore, North 24 Parganas, Kolkata', lat: 22.6896, lng: 88.4497 },
  { name: 'Barrackpore', fullText: 'Barrackpore, North 24 Parganas, West Bengal', lat: 22.7674, lng: 88.3883, aliases: ['barrackpur'] },
  { name: 'Khardaha', fullText: 'Khardaha, North 24 Parganas, Kolkata', lat: 22.7051, lng: 88.3810, aliases: ['khardah'] },
  { name: 'Belgharia', fullText: 'Belgharia, North 24 Parganas, Kolkata', lat: 22.6590, lng: 88.3850, aliases: ['belghoria'] },
  { name: 'Dunlop', fullText: 'Dunlop Crossing, Baranagar, Kolkata', lat: 22.6525, lng: 88.3778 },
  { name: 'Birati', fullText: 'Birati, North Dum Dum, Kolkata', lat: 22.6680, lng: 88.4300 },
  { name: 'Dum Dum', fullText: 'Dum Dum, Kolkata, West Bengal', lat: 22.6260, lng: 88.4190, aliases: ['dumdum'] },
  { name: 'Airport Gate 1', fullText: 'Airport Gate 1, Dum Dum, Kolkata', lat: 22.6520, lng: 88.4380 },
  { name: 'New Town', fullText: 'New Town, Rajarhat, Kolkata, West Bengal', lat: 22.5850, lng: 88.4700, aliases: ['newtown'] },
  { name: 'Rajarhat', fullText: 'Rajarhat Chowmatha, New Town, Kolkata', lat: 22.6200, lng: 88.4650 },
  { name: 'Salt Lake', fullText: 'Salt Lake (Bidhannagar), Kolkata, West Bengal', lat: 22.5800, lng: 88.4200, aliases: ['bidhannagar', 'sector v'] },
  { name: 'Lake Town', fullText: 'Lake Town, VIP Road, Kolkata', lat: 22.6042, lng: 88.4041 },
  { name: 'Kestopur', fullText: 'Kestopur, VIP Road, Kolkata', lat: 22.6000, lng: 88.4320 },
  { name: 'Garia', fullText: 'Garia, South Kolkata, West Bengal', lat: 22.4660, lng: 88.3920 },
  { name: 'Tollygunge', fullText: 'Tollygunge, South Kolkata, West Bengal', lat: 22.4989, lng: 88.3455 },
  { name: 'Behala', fullText: 'Behala, South West Kolkata, West Bengal', lat: 22.4950, lng: 88.3160 },
  { name: 'Jadavpur', fullText: 'Jadavpur, South Kolkata, West Bengal', lat: 22.4955, lng: 88.3709 },
  { name: 'Kasba', fullText: 'Kasba, EM Bypass, Kolkata', lat: 22.5176, lng: 88.3879 },
  { name: 'Sonarpur', fullText: 'Sonarpur, South 24 Parganas, Kolkata', lat: 22.4491, lng: 88.4042 },
  { name: 'Howrah', fullText: 'Howrah Station & Central, West Bengal', lat: 22.5839, lng: 88.3426 },
  { name: 'Dankuni', fullText: 'Dankuni, Hooghly, West Bengal', lat: 22.6710, lng: 88.2990 },
  { name: 'Habra', fullText: 'Habra, North 24 Parganas, West Bengal', lat: 22.8427, lng: 88.6458 }
];

const PLACE_SPELLING_RULES: Array<[RegExp, string]> = [
  [/\bhridoypur\b/gi, 'hridaypur'],
  [/\bmadhamgram\b/gi, 'madhyamgram'],
  [/\bbarrackpur\b/gi, 'barrackpore'],
  [/\bch?amp?adali|\bchapadali\b/gi, 'champadali'],
  [/\bdakbangl[ao]w|\bdakbungl?ow\b/gi, 'dakbungalow'],
  [/\bdumdum\b/gi, 'dum dum'],
  [/\bsodepore\b/gi, 'sodepur'],
  [/\bagarparah\b/gi, 'agarpara'],
  [/\bkhardah\b/gi, 'khardaha'],
  [/\bbelghoria\b/gi, 'belgharia'],
  [/\bnewtown\b/gi, 'new town'],
  [/\bbidhan\s*nagar\b/gi, 'bidhannagar'],
];

export const normalizePlaceQuery = (raw: string): string => {
  let out = String(raw || '').trim();
  for (const [pattern, replacement] of PLACE_SPELLING_RULES) {
    out = out.replace(pattern, replacement);
  }
  return out.replace(/\s+/g, ' ').trim();
};

export const parseLatLngQuery = (raw: string): { lat: number; lng: number } | null => {
  const m = String(raw || '').trim().match(/^(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (!m) return null;
  const lat = parseFloat(m[1]);
  const lng = parseFloat(m[2]);
  if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
};

export const getGoogleMapsApiKey = (): string => {
  return (import.meta as any).env?.VITE_GOOGLE_MAPS_API_KEY || '';
};

export const loadGoogleMapsApi = (): Promise<typeof google.maps> => {
  if ((window as any).google && (window as any).google.maps) {
    return Promise.resolve((window as any).google.maps);
  }

  const apiKey = getGoogleMapsApiKey();
  if (!apiKey || apiKey === 'YOUR_API_KEY' || !apiKey.startsWith('AIza')) {
    return Promise.reject(new Error('VITE_GOOGLE_MAPS_API_KEY_INVALID_OR_MISSING'));
  }

  if (googleMapsPromise) {
    return googleMapsPromise;
  }

  googleMapsPromise = new Promise((resolve, reject) => {
    (window as any).gm_authFailure = () => {
      console.warn('Google Maps Authentication Failed. Auto-switching to Leaflet fallback.');
      googleMapsPromise = null;
      const scriptId = 'google-maps-js-sdk';
      const el = document.getElementById(scriptId);
      if (el) el.remove();
      reject(new Error('GOOGLE_MAPS_AUTH_FAILED'));
    };

    const existingScript = document.getElementById('google-maps-js-sdk');
    if (existingScript) {
      existingScript.addEventListener('load', () => {
        if ((window as any).google && (window as any).google.maps) {
          resolve((window as any).google.maps);
        } else {
          reject(new Error('Google Maps SDK loaded but google.maps not found'));
        }
      });
      existingScript.addEventListener('error', () => reject(new Error('Failed to load Google Maps SDK')));
      return;
    }

    const script = document.createElement('script');
    script.id = 'google-maps-js-sdk';
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places,geometry&callback=Function.prototype`;
    script.async = true;
    script.defer = true;

    script.onload = () => {
      if ((window as any).google && (window as any).google.maps) {
        resolve((window as any).google.maps);
      } else {
        reject(new Error('Google Maps SDK loaded but google.maps not found'));
      }
    };

    script.onerror = () => {
      googleMapsPromise = null;
      reject(new Error('Failed to load Google Maps script. Check network or API key restrictions.'));
    };

    document.head.appendChild(script);
  });

  return googleMapsPromise;
};

const WB_VIEWBOX = '87.8,23.1,89.1,22.2';

const queryNominatimSearch = async (query: string, limit = 5, bounded = false): Promise<any[]> => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 4500);
  try {
    const url =
      `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1` +
      `&countrycodes=in&viewbox=${WB_VIEWBOX}&bounded=${bounded ? 1 : 0}` +
      `&q=${encodeURIComponent(query)}&limit=${limit}`;
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: { 'Accept-Language': 'en-US,en' }
    });
    if (!resp.ok) return [];
    const data = await resp.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  } finally {
    clearTimeout(timeoutId);
  }
};

// Match local West Bengal / Greater Kolkata hubs by name or alias
export const matchLocalHubs = (query: string): PlaceSuggestion[] => {
  const qRaw = String(query || '').trim().toLowerCase();
  const qNorm = normalizePlaceQuery(qRaw).toLowerCase();
  if (!qNorm) return [];

  return LOCAL_WB_HUBS
    .filter(hub => {
      const nameLow = hub.name.toLowerCase();
      const fullLow = hub.fullText.toLowerCase();
      const aliasHit = (hub.aliases || []).some(a => a.includes(qRaw) || a.includes(qNorm) || qRaw.includes(a));
      return nameLow.includes(qNorm) || nameLow.includes(qRaw) || fullLow.includes(qNorm) || aliasHit;
    })
    .map(hub => ({
      mainText: hub.name,
      secondaryText: hub.fullText.includes(',') ? hub.fullText.split(',').slice(1).join(',').trim() : '',
      fullText: hub.fullText,
      lat: hub.lat,
      lng: hub.lng,
      source: 'local' as const
    }));
};

// Fetch live location suggestions: Local WB hubs -> Google Places (New / Legacy) -> India/WB-biased Nominatim
export const fetchPlaceSuggestions = async (
  rawQuery: string,
  options: { includeLocal?: boolean; limit?: number } = {}
): Promise<PlaceSuggestion[]> => {
  const { includeLocal = true, limit = 8 } = options;
  const trimmed = String(rawQuery || '').trim();
  if (!trimmed) return [];

  const normalized = normalizePlaceQuery(trimmed);
  const combined = new Map<string, PlaceSuggestion>();
  const addSuggestion = (item: PlaceSuggestion) => {
    const key = item.fullText.toLowerCase().trim();
    if (!key) return;
    if (!combined.has(key)) {
      combined.set(key, item);
    } else if (item.lat && item.lng && !combined.get(key)!.lat) {
      combined.set(key, item);
    }
  };

  // 1. Try Google Places API (New AutocompleteSuggestion first, then legacy AutocompleteService)
  if (normalized.length >= 2) {
    try {
      const maps: any = await loadGoogleMapsApi();
      const placesLib: any = typeof maps.importLibrary === 'function'
        ? await maps.importLibrary('places').catch(() => maps.places)
        : maps.places;

      if (placesLib?.AutocompleteSuggestion?.fetchAutocompleteSuggestions) {
        const res = await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: normalized,
          includedRegionCodes: ['in'],
          locationBias: { west: 87.8, south: 22.2, east: 89.1, north: 23.1 }
        });
        const list = res?.suggestions || [];
        for (const s of list) {
          const pred = s?.placePrediction;
          const full = pred?.text?.text;
          if (!full) continue;
          addSuggestion({
            mainText: pred?.mainText?.text || full.split(',')[0].trim(),
            secondaryText: pred?.secondaryText?.text || full.split(',').slice(1).join(',').trim(),
            fullText: full,
            source: 'google',
            resolveCoords: async () => {
              try {
                const place = pred.toPlace();
                await place.fetchFields({ fields: ['location', 'formattedAddress', 'displayName'] });
                const loc = place.location;
                if (loc) {
                  return {
                    lat: typeof loc.lat === 'function' ? loc.lat() : loc.lat,
                    lng: typeof loc.lng === 'function' ? loc.lng() : loc.lng,
                    formattedAddress: place.formattedAddress || full
                  };
                }
              } catch {}
              return geocodeAddressWithDetails(full);
            }
          });
        }
      } else if (placesLib?.AutocompleteService) {
        const service = new placesLib.AutocompleteService();
        const preds = await new Promise<any[]>((resolve) => {
          service.getPlacePredictions(
            {
              input: normalized,
              componentRestrictions: { country: 'in' }
            },
            (predictions: any[], status: any) => {
              resolve(status === 'OK' && Array.isArray(predictions) ? predictions : []);
            }
          );
        });
        preds.forEach((p: any) => {
          const full = p.description;
          if (!full) return;
          addSuggestion({
            mainText: p.structured_formatting?.main_text || full.split(',')[0].trim(),
            secondaryText: p.structured_formatting?.secondary_text || full.split(',').slice(1).join(',').trim(),
            fullText: full,
            source: 'google',
            resolveCoords: () => geocodeAddressWithDetails(full)
          });
        });
      }
    } catch {
      // Google Places unavailable or billing not enabled; fall through to local hubs & Nominatim
    }
  }

  // 2. Augment/Fallback with local WB hubs after Google results
  if (includeLocal && combined.size < limit) {
    matchLocalHubs(trimmed).forEach(addSuggestion);
  }

  // 3. Fallback / Augment with India & West Bengal biased Nominatim
  if (normalized.length >= 3 && combined.size < limit) {
    let osmResults = await queryNominatimSearch(normalized, limit, true);
    if (osmResults.length < 3) {
      const indiaWide = await queryNominatimSearch(normalized, limit, false);
      const seen = new Set(osmResults.map((x: any) => x.place_id));
      indiaWide.forEach((x: any) => {
        if (!seen.has(x.place_id)) osmResults.push(x);
      });
    }
    osmResults.forEach((item: any) => {
      const displayName = String(item.display_name || '').trim();
      if (!displayName) return;
      const parts = displayName.split(',').map((s: string) => s.trim()).filter(Boolean);
      const main = parts[0] || displayName;
      const sec = parts.slice(1, 4).join(', ');
      const lat = parseFloat(item.lat);
      const lng = parseFloat(item.lon);
      addSuggestion({
        mainText: main,
        secondaryText: sec,
        fullText: displayName,
        lat: !isNaN(lat) ? lat : undefined,
        lng: !isNaN(lng) ? lng : undefined,
        source: 'nominatim'
      });
    });
  }

  return Array.from(combined.values()).slice(0, limit);
};

const geocodeDetailCache = new Map<string, { lat: number; lng: number; formattedAddress?: string }>();

// Geocode address to lat/lng + formattedAddress with caching, progressive address fallback & OpenStreetMap fallback
export const geocodeAddressWithDetails = async (
  address: string
): Promise<{ lat: number; lng: number; formattedAddress?: string } | null> => {
  if (!address || !address.trim()) return null;

  // 0. Direct "lat, lng" coordinate input
  const directCoords = parseLatLngQuery(address);
  if (directCoords) {
    const rev = await reverseGeocodeCoords(directCoords.lat, directCoords.lng);
    return { ...directCoords, formattedAddress: rev.fullAddress || undefined };
  }

  const normalized = normalizePlaceQuery(address);
  const cleanAddr = normalized.toLowerCase();

  if (geocodeDetailCache.has(cleanAddr)) {
    return geocodeDetailCache.get(cleanAddr)!;
  }

  // 1. Try Google Maps Geocoder if SDK loads
  try {
    const maps = await loadGoogleMapsApi();
    if (maps && maps.Geocoder) {
      const geocoder = new maps.Geocoder();
      const result = await new Promise<{ lat: number; lng: number; formattedAddress?: string } | null>((resolve) => {
        geocoder.geocode(
          { address: normalized, componentRestrictions: { country: 'IN' } },
          (results: any, status: any) => {
            if (status === 'OK' && results && results[0]) {
              const loc = results[0].geometry.location;
              resolve({
                lat: loc.lat(),
                lng: loc.lng(),
                formattedAddress: results[0].formatted_address
              });
            } else {
              resolve(null);
            }
          }
        );
      });

      if (result) {
        geocodeDetailCache.set(cleanAddr, result);
        geocodeCache.set(cleanAddr, { lat: result.lat, lng: result.lng });
        return result;
      }
    }

    // 1b. Try Google Places (New) Text Search for POIs (hospitals, bus stops, railway stations, shops, landmarks)
    const placesLib: any = typeof (maps as any).importLibrary === 'function'
      ? await (maps as any).importLibrary('places').catch(() => (maps as any).places)
      : (maps as any).places;
    if (placesLib?.Place?.searchByText) {
      const textRes = await placesLib.Place.searchByText({
        textQuery: normalized,
        fields: ['location', 'formattedAddress', 'displayName'],
        region: 'IN',
        locationBias: { west: 87.8, south: 22.2, east: 89.1, north: 23.1 },
        maxResultCount: 1
      });
      const firstPlace = textRes?.places?.[0];
      const loc = firstPlace?.location;
      if (loc) {
        const result = {
          lat: typeof loc.lat === 'function' ? loc.lat() : loc.lat,
          lng: typeof loc.lng === 'function' ? loc.lng() : loc.lng,
          formattedAddress: firstPlace.formattedAddress || firstPlace.displayName || normalized
        };
        geocodeDetailCache.set(cleanAddr, result);
        geocodeCache.set(cleanAddr, { lat: result.lat, lng: result.lng });
        return result;
      }
    }
  } catch {
    // Google Maps API not available or key invalid, proceed to OSM/local fallback
  }

  // 2. Fallback to OpenStreetMap Nominatim (India + WB bias) with progressive segment fallback
  const queriesToTry: string[] = [normalized];
  const segments = normalized.split(',').map(s => s.trim()).filter(Boolean);
  if (segments.length > 2) {
    for (let i = 1; i < segments.length; i++) {
      const seg = segments[i];
      if (!/^(west bengal|india|kolkata|\d{6})$/i.test(seg)) {
        queriesToTry.push(`${seg}, West Bengal`);
      }
    }
  }
  const pinMatch = normalized.match(/\b\d{6}\b/);
  if (pinMatch) {
    queriesToTry.push(`${pinMatch[0]}, West Bengal`);
  }

  for (const q of queriesToTry) {
    const data = await queryNominatimSearch(q, 1, false);
    if (data[0]?.lat && data[0]?.lon) {
      const result = {
        lat: parseFloat(data[0].lat),
        lng: parseFloat(data[0].lon),
        formattedAddress: data[0].display_name || undefined
      };
      geocodeDetailCache.set(cleanAddr, result);
      geocodeCache.set(cleanAddr, { lat: result.lat, lng: result.lng });
      return result;
    }
  }

  // 3. Final fallback against curated West Bengal / Kolkata hubs
  const hubMatches = matchLocalHubs(normalized);
  if (hubMatches.length === 0 && segments.length > 0) {
    for (const seg of segments) {
      const segHubs = matchLocalHubs(seg);
      if (segHubs.length > 0) {
        hubMatches.push(...segHubs);
        break;
      }
    }
  }
  if (hubMatches[0]?.lat && hubMatches[0]?.lng) {
    const result = {
      lat: hubMatches[0].lat,
      lng: hubMatches[0].lng,
      formattedAddress: hubMatches[0].fullText
    };
    geocodeDetailCache.set(cleanAddr, result);
    geocodeCache.set(cleanAddr, { lat: result.lat, lng: result.lng });
    return result;
  }

  return null;
};

export const cleanPropertyAddressText = (val: any): string =>
  String(val || '')
    .replace(/,\s*Greater Kolkata\b/gi, '')
    .replace(/^Greater Kolkata,\s*/gi, '')
    .replace(/^Greater Kolkata$/gi, '')
    .trim();

export const getProperPropertyLocation = (p: any, fallback?: string): string => {
  const genericSet = new Set(['n/a', 'na', 'kolkata', 'locality hub', '-', 'kondapur, hyderabad']);
  const isGeneric = (s: string) => !s || genericSet.has(s.toLowerCase());

  if (p) {
    const parseCoord = (raw: any) => {
      const cleaned = String(raw || '').trim();
      if (!cleaned) return NaN;
      const num = parseFloat(cleaned.replace(/[^\d.\-+]/g, ''));
      if (isNaN(num)) return NaN;
      return /[SW]/i.test(cleaned) ? -Math.abs(num) : num;
    };
    const lat = parseCoord(p?.latitude ?? p?.lat ?? p?.gps_lat);
    const lng = parseCoord(p?.longitude ?? p?.lng ?? p?.lon ?? p?.gps_lng);
    if (!isNaN(lat) && !isNaN(lng) && !(lat === 0 && lng === 0)) {
      try {
        if (typeof window !== 'undefined') {
          const rawCache = window.localStorage.getItem('swaramayi_google_geo_cache_v1');
          if (rawCache) {
            const cache = JSON.parse(rawCache);
            const key = `${lat.toFixed(6)},${lng.toFixed(6)}`;
            const cachedFull = cleanPropertyAddressText(cache?.[key]?.fullAddress);
            if (!isGeneric(cachedFull)) return cachedFull;
            const cachedLoc = cleanPropertyAddressText(cache?.[key]?.locality);
            if (!isGeneric(cachedLoc)) return cachedLoc;
          }
        }
      } catch {}
    }

    const full = cleanPropertyAddressText(p?.full_address || p?.address || p?.location_address);
    if (!isGeneric(full) && !/\b(barrackpur|barasat)\s*-\s*[ivx0-9]+\b/i.test(full)) {
      return full;
    }

    const loc = cleanPropertyAddressText(p?.locality || p?.location || p?.city);
    if (!isGeneric(loc)) return loc;
  }

  const fb = cleanPropertyAddressText(fallback);
  if (!isGeneric(fb)) return fb;
  return '';
};

export const geocodeAddress = async (address: string): Promise<{ lat: number; lng: number } | null> => {
  if (!address || !address.trim()) return null;
  const cleanAddr = normalizePlaceQuery(address).toLowerCase();
  if (geocodeCache.has(cleanAddr)) {
    return geocodeCache.get(cleanAddr)!;
  }
  const detail = await geocodeAddressWithDetails(address);
  return detail ? { lat: detail.lat, lng: detail.lng } : null;
};

const reverseGeocodeCache = new Map<string, { fullAddress: string; locality: string; rawDetails: any }>();

// Extract a concise neighborhood/locality name (e.g. "Shaktipur, Agarpara") from Google/Nominatim reverse-geocode results
export const extractLocalityFromReverseGeocode = (fullAddress: string, rawDetails: any): string => {
  const parts: string[] = [];
  const pushUnique = (val?: string) => {
    const cleaned = String(val || '').trim();
    if (!cleaned) return;
    if (/^(west bengal|india|greater kolkata|\d{6})$/i.test(cleaned)) return;
    if (!parts.some(p => p.toLowerCase() === cleaned.toLowerCase())) {
      parts.push(cleaned);
    }
  };

  if (Array.isArray(rawDetails?.address_components)) {
    const comps = rawDetails.address_components;
    const findType = (t: string) =>
      comps.find((c: any) => Array.isArray(c.types) && c.types.includes(t))?.long_name;
    pushUnique(findType('sublocality_level_2'));
    pushUnique(findType('sublocality_level_1') || findType('sublocality') || findType('neighborhood'));
    if (parts.length < 2) {
      pushUnique(findType('locality') || findType('administrative_area_level_3'));
    }
  } else if (rawDetails && typeof rawDetails === 'object') {
    pushUnique(rawDetails.neighbourhood || rawDetails.quarter || rawDetails.residential);
    pushUnique(rawDetails.suburb || rawDetails.hamlet || rawDetails.locality);
    if (parts.length < 2) {
      pushUnique(rawDetails.town || rawDetails.city || rawDetails.village);
    }
  }

  if (parts.length > 0) {
    return parts.slice(0, 2).join(', ');
  }

  // Fallback from comma-separated formatted address: skip leading plot/house/road segments
  const segs = String(fullAddress || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  for (const seg of segs) {
    if (/^(plot|flat|house|no\.?|block|\d+[a-z0-9/-]*)$/i.test(seg)) continue;
    if (/\b(rd|road|street|st|lane|avenue|ave|sarani|bypass|highway|nh\s*\d+)\b/i.test(seg) && segs.length > 3) continue;
    pushUnique(seg);
    if (parts.length >= 2) break;
  }
  return parts.join(', ') || segs[0] || '';
};

// Reverse geocode lat/lng using Google Maps Geocoder first, then OpenStreetMap Nominatim fallback
export const reverseGeocodeCoords = async (
  lat: number,
  lng: number
): Promise<{ fullAddress: string; locality: string; rawDetails: any }> => {
  if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return { fullAddress: '', locality: '', rawDetails: null };
  }

  const cacheKey = `${lat.toFixed(6)},${lng.toFixed(6)}`;
  if (reverseGeocodeCache.has(cacheKey)) {
    return reverseGeocodeCache.get(cacheKey)!;
  }

  // 1. Try Google Maps Geocoder (loads SDK on demand if VITE_GOOGLE_MAPS_API_KEY is valid)
  try {
    const maps = await loadGoogleMapsApi();
    if (maps && maps.Geocoder) {
      const geocoder = new maps.Geocoder();
      const runGeocode = () =>
        new Promise<{ res: any; status: string }>((resolve) => {
          geocoder.geocode({ location: { lat, lng } }, (results: any, status: any) => {
            if (status === 'OK' && Array.isArray(results) && results.length > 0) {
              const detailed =
                results.find((r: any) => !Array.isArray(r.types) || !r.types.includes('plus_code')) ||
                results[0];
              resolve({ res: detailed, status });
            } else {
              resolve({ res: null, status: String(status || 'ERROR') });
            }
          });
        });

      let attempt = await runGeocode();
      if (!attempt.res && attempt.status === 'OVER_QUERY_LIMIT') {
        await new Promise((r) => setTimeout(r, 1100));
        attempt = await runGeocode();
      }
      const googleRes = attempt.res;

      if (googleRes?.formatted_address) {
        const locality = extractLocalityFromReverseGeocode(googleRes.formatted_address, googleRes);
        const entry = { fullAddress: googleRes.formatted_address, locality, rawDetails: googleRes };
        reverseGeocodeCache.set(cacheKey, entry);
        return entry;
      }
    }
  } catch (err) {
    // Google Maps API not available or Geocoding API not activated, proceed to OSM fallback
  }

  // 2. Fallback to OpenStreetMap Nominatim Reverse Geocoding
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);
    const resp = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
      { signal: controller.signal, headers: { 'Accept-Language': 'en' } }
    );
    clearTimeout(timeoutId);

    if (resp.ok) {
      const data = await resp.json();
      const addr = data.address || {};
      const rawParts = [
        addr.house_number || addr.building || addr.amenity || addr.shop || addr.office || addr.tourism || '',
        addr.road || addr.street || addr.pedestrian || addr.highway || '',
        addr.neighbourhood || addr.quarter || addr.residential || '',
        addr.suburb || addr.hamlet || addr.locality || '',
        addr.subdistrict || addr.town || addr.village || addr.city_district || addr.municipality || '',
        addr.city || addr.county || addr.state_district || '',
        addr.state ? (addr.postcode ? `${addr.state} - ${addr.postcode}` : addr.state) : (addr.postcode || ''),
        addr.country || 'India'
      ].filter(Boolean);

      const dedupedParts: string[] = [];
      rawParts.forEach((p: string) => {
        const trimmed = p.trim();
        if (trimmed && !dedupedParts.some(existing => existing.toLowerCase() === trimmed.toLowerCase())) {
          dedupedParts.push(trimmed);
        }
      });

      const constructed = dedupedParts.join(', ');
      const bestAddress = (data.display_name && data.display_name.length > constructed.length)
        ? data.display_name
        : (constructed || data.display_name || '');

      if (bestAddress) {
        const locality = extractLocalityFromReverseGeocode(bestAddress, addr);
        const entry = { fullAddress: bestAddress, locality, rawDetails: addr };
        reverseGeocodeCache.set(cacheKey, entry);
        return entry;
      }
    }
  } catch (osmErr) {}

  return { fullAddress: '', locality: '', rawDetails: null };
};

export interface RoadRouteLeg {
  path: Array<{ lat: number; lng: number }>;
  distanceKm: number;
  durationMin: number;
}

export interface MultiStopRoadRouteResult {
  legs: RoadRouteLeg[];
  provider: 'google_directions' | 'google_routes' | 'osrm';
  directionsResult?: any;
}

const roadRouteCache = new Map<string, MultiStopRoadRouteResult>();

// Decode Google Routes API encoded polyline (precision 1e5)
const decodeEncodedPolyline = (encoded: string): Array<{ lat: number; lng: number }> => {
  const poly: Array<{ lat: number; lng: number }> = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < encoded.length) {
    let b = 0;
    let shift = 0;
    let result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20 && index < encoded.length);
    const dlat = (result & 1) ? ~(result >> 1) : (result >> 1);
    lat += dlat;

    shift = 0;
    result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20 && index < encoded.length);
    const dlng = (result & 1) ? ~(result >> 1) : (result >> 1);
    lng += dlng;

    poly.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return poly;
};

// Compute multi-stop driving route: Google Directions -> Google Routes API v2 -> Free OSRM fallback
export const computeMultiStopRoadRoute = async (
  nodes: Array<{ lat: number; lng: number }>
): Promise<MultiStopRoadRouteResult | null> => {
  if (!Array.isArray(nodes) || nodes.length < 2) return null;

  const cacheKey = nodes.map(n => `${Number(n.lat).toFixed(5)},${Number(n.lng).toFixed(5)}`).join('|');
  if (roadRouteCache.has(cacheKey)) {
    return roadRouteCache.get(cacheKey)!;
  }

  // 1. Try Google Maps DirectionsService if SDK is loaded
  try {
    const maps: any = await loadGoogleMapsApi().catch(() => null);
    if (maps?.DirectionsService) {
      const dirService = new maps.DirectionsService();
      const origin = nodes[0];
      const destination = nodes[nodes.length - 1];
      const waypoints = nodes.slice(1, nodes.length - 1).map(n => ({
        location: { lat: n.lat, lng: n.lng },
        stopover: true
      }));

      const result: any = await new Promise((resolve) => {
        dirService.route(
          {
            origin: { lat: origin.lat, lng: origin.lng },
            destination: { lat: destination.lat, lng: destination.lng },
            waypoints,
            travelMode: maps.TravelMode.DRIVING
          },
          (res: any, status: string) => {
            resolve(status === 'OK' && res?.routes?.[0] ? res : null);
          }
        );
      });

      if (result?.routes?.[0]?.legs?.length) {
        const legs: RoadRouteLeg[] = result.routes[0].legs.map((gLeg: any, idx: number) => {
          const fromN = nodes[idx];
          const toN = nodes[idx + 1];
          const distKm = gLeg.distance?.value ? Math.round((gLeg.distance.value / 1000) * 10) / 10 : 0;
          const durMin = gLeg.duration?.value ? Math.max(1, Math.round(gLeg.duration.value / 60)) : 2;
          const legPath = (gLeg.steps || []).flatMap((step: any) =>
            (step.path || []).map((p: any) => ({ lat: p.lat(), lng: p.lng() }))
          );
          return {
            path: legPath.length > 0 ? legPath : [{ lat: fromN.lat, lng: fromN.lng }, { lat: toN.lat, lng: toN.lng }],
            distanceKm: distKm,
            durationMin: durMin
          };
        });
        const out: MultiStopRoadRouteResult = { legs, provider: 'google_directions', directionsResult: result };
        roadRouteCache.set(cacheKey, out);
        return out;
      }
    }
  } catch {}

  // 2. Try Google Routes API v2 (Compute Routes Essentials, TRAFFIC_UNAWARE = 10,000 free/mo)
  const apiKey = getGoogleMapsApiKey();
  if (apiKey && apiKey.startsWith('AIza')) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      const resp = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask': 'routes.legs.distanceMeters,routes.legs.duration,routes.legs.polyline.encodedPolyline'
        },
        body: JSON.stringify({
          origin: { location: { latLng: { latitude: nodes[0].lat, longitude: nodes[0].lng } } },
          destination: { location: { latLng: { latitude: nodes[nodes.length - 1].lat, longitude: nodes[nodes.length - 1].lng } } },
          intermediates: nodes.slice(1, -1).map(n => ({
            location: { latLng: { latitude: n.lat, longitude: n.lng } }
          })),
          travelMode: 'DRIVE',
          routingPreference: 'TRAFFIC_UNAWARE'
        })
      });
      clearTimeout(timeoutId);

      if (resp.ok) {
        const data = await resp.json();
        const rLegs = data?.routes?.[0]?.legs;
        if (Array.isArray(rLegs) && rLegs.length > 0) {
          const legs: RoadRouteLeg[] = rLegs.map((leg: any, idx: number) => {
            const fromN = nodes[idx];
            const toN = nodes[idx + 1];
            const distKm = leg.distanceMeters ? Math.round((leg.distanceMeters / 1000) * 10) / 10 : 0;
            const durSec = parseInt(String(leg.duration || '0').replace(/[^\d]/g, ''), 10) || 0;
            const durMin = durSec > 0 ? Math.max(1, Math.round(durSec / 60)) : Math.max(2, Math.round(distKm * 3));
            const encoded = leg.polyline?.encodedPolyline;
            const legPath = encoded ? decodeEncodedPolyline(encoded) : [];
            return {
              path: legPath.length > 0 ? legPath : [{ lat: fromN.lat, lng: fromN.lng }, { lat: toN.lat, lng: toN.lng }],
              distanceKm: distKm,
              durationMin: durMin
            };
          });
          const out: MultiStopRoadRouteResult = { legs, provider: 'google_routes' };
          roadRouteCache.set(cacheKey, out);
          return out;
        }
      }
    } catch {}
  }

  // 3. Free OSRM real-road fallback (requested once per route & cached)
  try {
    const coordStr = nodes.map(n => `${Number(n.lng).toFixed(6)},${Number(n.lat).toFixed(6)}`).join(';');
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5500);
    const resp = await fetch(
      `https://router.project-osrm.org/route/v1/driving/${coordStr}?overview=full&geometries=geojson&steps=true`,
      { signal: controller.signal }
    );
    clearTimeout(timeoutId);

    if (resp.ok) {
      const data = await resp.json();
      const osrmLegs = data?.routes?.[0]?.legs;
      if (data?.code === 'Ok' && Array.isArray(osrmLegs) && osrmLegs.length > 0) {
        const legs: RoadRouteLeg[] = osrmLegs.map((leg: any, idx: number) => {
          const fromN = nodes[idx];
          const toN = nodes[idx + 1];
          const distKm = leg.distance ? Math.round((leg.distance / 1000) * 10) / 10 : 0;
          const durMin = leg.duration ? Math.max(1, Math.round(leg.duration / 60)) : Math.max(2, Math.round(distKm * 3));
          const stepCoords: Array<{ lat: number; lng: number }> = (leg.steps || []).flatMap((st: any) =>
            (st.geometry?.coordinates || []).map((c: number[]) => ({ lat: c[1], lng: c[0] }))
          );
          return {
            path: stepCoords.length > 1 ? stepCoords : [{ lat: fromN.lat, lng: fromN.lng }, { lat: toN.lat, lng: toN.lng }],
            distanceKm: distKm,
            durationMin: durMin
          };
        });
        const out: MultiStopRoadRouteResult = { legs, provider: 'osrm' };
        roadRouteCache.set(cacheKey, out);
        return out;
      }
    }
  } catch {}

  return null;
};
