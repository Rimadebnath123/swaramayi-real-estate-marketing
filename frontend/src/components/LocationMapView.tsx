import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Compass, Search, Target, MapPin, X, Building, Sliders, Navigation, Loader2, Globe } from 'lucide-react';
import {
  reverseGeocodeCoords,
  fetchPlaceSuggestions,
  geocodeAddressWithDetails,
  normalizePlaceQuery,
  PlaceSuggestion
} from '../utils/googleMapsLoader';

interface LocationMapViewProps {
  windowWidth?: number;
  currentRole?: string;
  isLight: boolean;
  selectedProperty: any;
  allProperties?: any[];
  developers?: any[];
  setSelectedProperty: (prop: any) => void;
  handleStartEditProperty: (prop: any) => void;
  handleDeleteProperty: (id: string, code: string) => void;
}

export function useLocationMap(properties: any[]) {
  const [activeRadius, setActiveRadius] = useState<'1KM' | '2KM' | '5KM' | '10KM' | '25KM'>('5KM');
  const [rawSelectedProperty, setSelectedProperty] = useState<any>(null);
  const selectedProperty = rawSelectedProperty || properties[0] || null;
  return {
    activeRadius,
    setActiveRadius,
    selectedProperty,
    setSelectedProperty
  };
}

const getPropLatLng = (p: any) => {
  if (!p) return { lat: null, lng: null };
  if (p.parsedLat && p.parsedLng) return { lat: p.parsedLat, lng: p.parsedLng };
  const rawLat = p.latitude || p.lat || p.gps_lat;
  const rawLng = p.longitude || p.lng || p.lon || p.gps_lng;
  if (rawLat && rawLng) {
    const lat = parseFloat(String(rawLat).replace(/[^\d.-]/g, ''));
    const lng = parseFloat(String(rawLng).replace(/[^\d.-]/g, ''));
    if (!isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0) {
      return { lat, lng };
    }
  }

  const localityCoords: { [key: string]: { lat: number; lng: number } } = {
    'Barasat': { lat: 22.722361, lng: 88.493403 },
    'Chapadali': { lat: 22.722361, lng: 88.493403 },
    'Dakbangla': { lat: 22.715420, lng: 88.479150 },
    'Colony': { lat: 22.725000, lng: 88.498000 },
    'Hela Battala': { lat: 22.718000, lng: 88.488000 },
    'Madhamgram': { lat: 22.698021, lng: 88.463723 },
    'Madhyamgram': { lat: 22.698021, lng: 88.463723 },
    'Durganagar': { lat: 22.695051, lng: 88.465127 },
    'Kolkata': { lat: 22.572646, lng: 88.363895 },
    'New Town': { lat: 22.575000, lng: 88.475000 },
    'Salt Lake': { lat: 22.580000, lng: 88.420000 },
    'Kondapur': { lat: 17.4622, lng: 78.3568 },
    'Gachibowli': { lat: 17.4401, lng: 78.3489 },
    'Hitec City': { lat: 17.4435, lng: 78.3772 },
    'Financial District': { lat: 17.4144, lng: 78.3444 },
    'Tellapur': { lat: 17.4728, lng: 78.2917 },
    'Kokapet': { lat: 17.3878, lng: 78.3307 }
  };

  const loc = p ? (p.locality || p.location || p.title || '') : '';
  const match = Object.keys(localityCoords).find(k => loc.toLowerCase().includes(k.toLowerCase()));
  if (match) {
    return localityCoords[match];
  }

  return { lat: null, lng: null };
};

const createPropertyMarkerIcon = (L: any, projName: string, isSelected: boolean) =>
  L.divIcon({
    className: 'leaflet-custom-marker-wrapper',
    html: `
      <div style="display: flex; flex-direction: column; align-items: center; transform: translate(-50%, -100%); cursor: pointer; will-change: transform;">
        <div style="background: ${isSelected ? '#0284c7' : 'rgba(15, 23, 42, 0.94)'}; color: #ffffff; border: ${isSelected ? '2px solid #38bdf8' : '1.5px solid rgba(56, 189, 248, 0.5)'}; padding: 4px 10px; border-radius: 8px; font-size: 11px; font-weight: 900; white-space: nowrap; box-shadow: 0 4px 14px rgba(0,0,0,0.6); margin-bottom: 2px; display: flex; align-items: center;">
          <span style="color: ${isSelected ? '#ffffff' : '#38bdf8'}">🏢 ${projName}</span>
        </div>
        <div style="width: ${isSelected ? '32px' : '26px'}; height: ${isSelected ? '32px' : '26px'}; background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%); border-radius: 50% 50% 50% 0; transform: rotate(-45deg); display: flex; align-items: center; justify-content: center; border: 2px solid #ffffff; box-shadow: 0 2px 8px rgba(0,0,0,0.4);">
          <div style="width: ${isSelected ? '10px' : '8px'}; height: ${isSelected ? '10px' : '8px'}; background: #ffffff; border-radius: 50%; transform: rotate(45deg);"></div>
        </div>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0]
  });

const InteractiveLeafletMap = React.memo(function InteractiveLeafletMap({
  properties,
  selectedProperty,
  setSelectedProperty,
  showAllOnMap,
  radiusKm,
  searchedLocationPin
}: any) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersRef = useRef<{ [key: string]: { marker: any; prop: any; projName: string } }>({});
  const searchedMarkerRef = useRef<any>(null);
  const circleRef = useRef<any>(null);
  const [leafletReady, setLeafletReady] = useState<boolean>(false);
  const lastAnimatedIdRef = useRef<string | null>(null);
  const lastSelectedKeyRef = useRef<string | null>(null);
  const lastShowAllRef = useRef<boolean>(showAllOnMap);
  const lastSearchedPinKeyRef = useRef<string | null>(null);
  const setSelectedPropertyRef = useRef(setSelectedProperty);
  setSelectedPropertyRef.current = setSelectedProperty;

  useEffect(() => {
    if ((window as any).L) {
      setLeafletReady(true);
      return;
    }

    if (!document.getElementById('leaflet-css')) {
      const cssLink = document.createElement('link');
      cssLink.id = 'leaflet-css';
      cssLink.rel = 'stylesheet';
      cssLink.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(cssLink);
    }

    let checkInterval: any = null;
    if (!document.getElementById('leaflet-js')) {
      const script = document.createElement('script');
      script.id = 'leaflet-js';
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      script.onload = () => setLeafletReady(true);
      document.head.appendChild(script);
    } else {
      checkInterval = setInterval(() => {
        if ((window as any).L) {
          setLeafletReady(true);
          clearInterval(checkInterval);
        }
      }, 100);
    }

    return () => {
      if (checkInterval) clearInterval(checkInterval);
    };
  }, []);

  useEffect(() => {
    if (!leafletReady || !mapContainerRef.current) return;
    const L = (window as any).L;
    if (!L) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        zoomControl: true,
        scrollWheelZoom: true,
        preferCanvas: true
      }).setView([22.722361, 88.493403], 12);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors | Swaramayi Real Estate CRM'
      }).addTo(map);

      mapInstanceRef.current = map;

      if ('geolocation' in navigator) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            if (mapInstanceRef.current) {
              mapInstanceRef.current.setView([pos.coords.latitude, pos.coords.longitude], 13);
            }
          },
          () => {
            // Geolocation fallback already at Barasat WB
          },
          { enableHighAccuracy: true, timeout: 5000 }
        );
      }
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markersRef.current = {};
        searchedMarkerRef.current = null;
        circleRef.current = null;
      }
    };
  }, [leafletReady]);

  // Effect 1: Build/sync property markers ONLY when the properties list changes
  useEffect(() => {
    if (!leafletReady || !mapInstanceRef.current) return;
    const L = (window as any).L;
    if (!L) return;
    const map = mapInstanceRef.current;

    Object.values(markersRef.current).forEach((entry) => map.removeLayer(entry.marker));
    markersRef.current = {};
    lastSelectedKeyRef.current = null;

    properties.forEach((p: any) => {
      const { lat, lng } = getPropLatLng(p);
      if (!lat || !lng) return;

      const projName = p.title || p.projectName || p.project_name || p.name || 'Project';
      const markerKey = String(p.id || projName);
      const isSelected = Boolean(
        selectedProperty && (selectedProperty.id === p.id || selectedProperty.title === p.title)
      );
      if (isSelected) lastSelectedKeyRef.current = markerKey;

      const locName = (p.locality && p.locality.toLowerCase() !== 'location' && p.locality.toLowerCase() !== 'greater kolkata')
        ? p.locality
        : (p.full_address || p.address || '');

      const marker = L.marker([lat, lng], {
        icon: createPropertyMarkerIcon(L, projName, isSelected),
        zIndexOffset: isSelected ? 1000 : 0
      }).addTo(map);

      const popupHtml = `
        <div style="font-family: system-ui, sans-serif; padding: 6px; color: #0f172a; min-width: 190px;">
          <div style="font-size: 13px; font-weight: 900; color: #0284c7; margin-bottom: 3px;">🏢 ${projName}</div>
          <div style="font-size: 11px; font-weight: 800; color: #334155; margin-bottom: 3px;">📍 Location: <span style="color: #0284c7;">${locName}</span></div>
          <div style="font-size: 11px; color: #64748b; margin-bottom: 3px;">👤 Developer: <strong>${p.developer || 'N/A'}</strong></div>
          <div style="font-size: 11px; color: #16a34a; font-weight: 900; margin-bottom: 4px;">💰 ${p.final_price || 'Price on Request'}</div>
          <div style="font-size: 10px; font-family: monospace; color: #0284c7; background: #e0f2fe; padding: 2px 6px; border-radius: 4px; display: inline-block;">📍 GPS: ${lat.toFixed(5)}, ${lng.toFixed(5)}</div>
        </div>
      `;
      marker.bindPopup(popupHtml);
      marker.on('click', () => {
        if (setSelectedPropertyRef.current) setSelectedPropertyRef.current(p);
      });

      markersRef.current[markerKey] = { marker, prop: p, projName };
    });
  }, [leafletReady, properties]);

  // Effect 2: Update only the active marker icon & smooth camera movement on selection / toggle
  useEffect(() => {
    if (!leafletReady || !mapInstanceRef.current) return;
    const L = (window as any).L;
    if (!L) return;
    const map = mapInstanceRef.current;

    const nextKey = selectedProperty
      ? String(selectedProperty.id || selectedProperty.title || selectedProperty.projectName || selectedProperty.project_name || selectedProperty.name || 'Project')
      : null;

    if (lastSelectedKeyRef.current && lastSelectedKeyRef.current !== nextKey && markersRef.current[lastSelectedKeyRef.current]) {
      const prev = markersRef.current[lastSelectedKeyRef.current];
      prev.marker.setIcon(createPropertyMarkerIcon(L, prev.projName, false));
      prev.marker.setZIndexOffset(0);
    }
    if (nextKey && markersRef.current[nextKey]) {
      const curr = markersRef.current[nextKey];
      curr.marker.setIcon(createPropertyMarkerIcon(L, curr.projName, true));
      curr.marker.setZIndexOffset(1000);
    }
    lastSelectedKeyRef.current = nextKey;

    const currentSelectedId = selectedProperty ? selectedProperty.id : null;
    const isNewSelection = currentSelectedId !== lastAnimatedIdRef.current;
    const isToggleShowAll = showAllOnMap !== lastShowAllRef.current;

    if (isNewSelection && selectedProperty) {
      const { lat, lng } = getPropLatLng(selectedProperty);
      if (lat && lng) {
        map.flyTo([lat, lng], showAllOnMap ? 14 : 16, { duration: 0.7 });
        lastAnimatedIdRef.current = currentSelectedId;
      }
    } else if (isToggleShowAll) {
      const bounds: any[] = [];
      if (searchedLocationPin?.lat && searchedLocationPin?.lng) {
        bounds.push([Number(searchedLocationPin.lat), Number(searchedLocationPin.lng)]);
      }
      properties.forEach((p: any) => {
        const { lat, lng } = getPropLatLng(p);
        if (lat && lng) bounds.push([lat, lng]);
      });

      if (showAllOnMap && bounds.length > 0) {
        map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
      } else if (searchedLocationPin?.lat && searchedLocationPin?.lng) {
        map.flyTo([Number(searchedLocationPin.lat), Number(searchedLocationPin.lng)], 14, { duration: 0.7 });
      } else if (selectedProperty) {
        const { lat, lng } = getPropLatLng(selectedProperty);
        if (lat && lng) {
          map.flyTo([lat, lng], 16, { duration: 0.7 });
        }
      }
      lastShowAllRef.current = showAllOnMap;
    }
  }, [leafletReady, properties, selectedProperty, showAllOnMap, searchedLocationPin]);

  // Effect 3: Update searched location pin and radius circle without rebuilding property markers
  useEffect(() => {
    if (!leafletReady || !mapInstanceRef.current) return;
    const L = (window as any).L;
    if (!L) return;
    const map = mapInstanceRef.current;

    if (searchedMarkerRef.current) {
      map.removeLayer(searchedMarkerRef.current);
      searchedMarkerRef.current = null;
    }
    if (circleRef.current) {
      map.removeLayer(circleRef.current);
      circleRef.current = null;
    }

    if (searchedLocationPin && searchedLocationPin.lat && searchedLocationPin.lng) {
      const pinLat = Number(searchedLocationPin.lat);
      const pinLng = Number(searchedLocationPin.lng);

      const searchedIcon = L.divIcon({
        className: 'leaflet-searched-location-marker-wrapper',
        html: `
          <div style="display: flex; flex-direction: column; align-items: center; transform: translate(-50%, -100%); cursor: pointer; z-index: 9999;">
            <div style="background: linear-gradient(135deg, #0284c7 0%, #0f172a 100%); color: #38bdf8; border: 2px solid #38bdf8; padding: 4px 10px; border-radius: 8px; font-size: 11px; font-weight: 900; white-space: nowrap; box-shadow: 0 4px 14px rgba(2, 132, 199, 0.6); margin-bottom: 2px;">
              📍 Searched: ${searchedLocationPin.name || 'Location'}
            </div>
            <div style="width: 32px; height: 32px; background: linear-gradient(135deg, #38bdf8 0%, #0284c7 100%); border-radius: 50% 50% 50% 0; transform: rotate(-45deg); display: flex; align-items: center; justify-content: center; border: 3px solid #ffffff; box-shadow: 0 4px 12px rgba(0,0,0,0.5);">
              <div style="width: 10px; height: 10px; background: #ffffff; border-radius: 50%; transform: rotate(45deg);"></div>
            </div>
          </div>
        `,
        iconSize: [0, 0],
        iconAnchor: [0, 0]
      });

      searchedMarkerRef.current = L.marker([pinLat, pinLng], { icon: searchedIcon }).addTo(map);
      searchedMarkerRef.current.bindPopup(`
        <div style="font-family: system-ui, sans-serif; padding: 6px; color: #0f172a; min-width: 190px;">
          <div style="font-size: 13px; font-weight: 900; color: #0284c7; margin-bottom: 3px;">📍 ${searchedLocationPin.name || 'Searched Location'}</div>
          ${searchedLocationPin.address ? `<div style="font-size: 11px; font-weight: 700; color: #334155; margin-bottom: 4px;">${searchedLocationPin.address}</div>` : ''}
          <div style="font-size: 10px; font-family: monospace; color: #0284c7; background: #e0f2fe; padding: 2px 6px; border-radius: 4px; display: inline-block;">GPS: ${pinLat.toFixed(6)}, ${pinLng.toFixed(6)}</div>
        </div>
      `);

      const currentSearchedPinKey = `${searchedLocationPin.lat}_${searchedLocationPin.lng}`;
      if (currentSearchedPinKey !== lastSearchedPinKeyRef.current) {
        map.flyTo([pinLat, pinLng], 14, { duration: 0.7 });
        lastSearchedPinKeyRef.current = currentSearchedPinKey;
      }
    } else {
      lastSearchedPinKeyRef.current = null;
    }

    let circleCenterLat: number | null = null;
    let circleCenterLng: number | null = null;

    if (searchedLocationPin && searchedLocationPin.lat && searchedLocationPin.lng) {
      circleCenterLat = Number(searchedLocationPin.lat);
      circleCenterLng = Number(searchedLocationPin.lng);
    } else if (selectedProperty) {
      const { lat, lng } = getPropLatLng(selectedProperty);
      if (lat && lng) {
        circleCenterLat = lat;
        circleCenterLng = lng;
      }
    }

    if (radiusKm && Number(radiusKm) > 0 && circleCenterLat && circleCenterLng) {
      circleRef.current = L.circle([circleCenterLat, circleCenterLng], {
        radius: Number(radiusKm) * 1000,
        color: '#0284c7',
        fillColor: '#38bdf8',
        fillOpacity: 0.15,
        weight: 2,
        dashArray: '6, 6'
      }).addTo(map);
    }
  }, [leafletReady, radiusKm, searchedLocationPin, selectedProperty]);

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <div ref={mapContainerRef} style={{ width: '100%', height: '100%', position: 'absolute', inset: 0, zIndex: 1 }} />
    </div>
  );
});

interface SearchedPin {
  name: string;
  address?: string;
  lat: number;
  lng: number;
}

// Haversine formula to compute distance in kilometers between two GPS coordinates
const getDistanceKm = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  if (!lat1 || !lon1 || !lat2 || !lon2) return 0;
  const R = 6371; // Earth radius in kilometers
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
};

// Helper to safely parse lat/lng from property object
const parseLatLng = (p: any) => {
  const lat = parseFloat(String(p?.latitude || '').replace(/[^\d.-]/g, ''));
  const lng = parseFloat(String(p?.longitude || '').replace(/[^\d.-]/g, ''));
  return {
    lat: !isNaN(lat) && lat !== 0 ? lat : 22.722361,
    lng: !isNaN(lng) && lng !== 0 ? lng : 88.493403
  };
};

// Helper to safely format asking price with fallback to backend price fields
const formatPropertyPrice = (p: any): string => {
  if (!p) return '₹0';
  if (p.final_price && p.final_price !== '₹0' && p.final_price !== '0') return p.final_price;
  const rawNum = p.base_price || p.final_estimated_price || p.asking_price || p.price;
  const num = typeof rawNum === 'number' ? rawNum : parseFloat(String(rawNum || '').replace(/[^0-9.]/g, ''));
  if (!isNaN(num) && num > 0) return `₹${Math.round(num).toLocaleString('en-IN')}`;
  return '₹0';
};

// Helper to safely format rate / sq.ft. with fallback to backend rate fields
const formatPropertyRateSqft = (p: any): string => {
  if (!p) return '₹0 / sq.ft.';
  if (p.price_sqft && p.price_sqft !== '₹0 / sq.ft.' && p.price_sqft !== '0') return p.price_sqft;
  const rawSqft = p.price_per_sqft || p.rate_sqft;
  const numSqft = typeof rawSqft === 'number' ? rawSqft : parseFloat(String(rawSqft || '').replace(/[^0-9.]/g, ''));
  if (!isNaN(numSqft) && numSqft > 0) return `₹${Math.round(numSqft).toLocaleString('en-IN')}/Sq.Ft.`;
  const priceStr = formatPropertyPrice(p);
  const priceNum = parseFloat(String(priceStr).replace(/[^0-9.]/g, ''));
  const areaNum = parseFloat(String(p.super_builtup_area || p.carpet_area || p.areaSqft || p.built_up_area_sqft || '').replace(/[^0-9.]/g, ''));
  if (!isNaN(priceNum) && priceNum > 0 && !isNaN(areaNum) && areaNum > 0) {
    return `₹${Math.round(priceNum / areaNum).toLocaleString('en-IN')}/Sq.Ft.`;
  }
  return '₹0 / sq.ft.';
};

// Helper to resolve proper, readable location name without dummy fallbacks
export const getResolvedLocation = (p: any, devList: any[] = []): string => {
  if (!p) return 'Greater Kolkata';

  // 1. Check direct address / locality fields
  const candidates = [
    p.full_address,
    p.locality,
    p.address,
    p.location,
    p.city,
    p.project_location,
    p.project_address,
    p.sector
  ];
  for (const c of candidates) {
    if (c && typeof c === 'string') {
      const trimmed = c.trim();
      const lower = trimmed.toLowerCase();
      if (
        trimmed !== '' &&
        lower !== 'location' &&
        lower !== 'n/a' &&
        lower !== 'null' &&
        lower !== 'undefined'
      ) {
        return trimmed;
      }
    }
  }

  // 2. Check matched master project in developers list if available
  if (Array.isArray(devList) && devList.length > 0) {
    for (const d of devList) {
      if (Array.isArray(d.projects)) {
        const matched = d.projects.find((proj: any) =>
          (p.project_id && (proj.id === p.project_id || proj.code === p.project_id)) ||
          (p.title && proj.title && proj.title.toLowerCase().trim() === p.title.toLowerCase().trim())
        );
        if (matched) {
          const mCandidates = [matched.full_address, matched.locality, matched.address, matched.location];
          for (const mc of mCandidates) {
            if (mc && typeof mc === 'string') {
              const trimmed = mc.trim();
              const lower = mc.toLowerCase();
              if (trimmed !== '' && lower !== 'location' && lower !== 'n/a') {
                return trimmed;
              }
            }
          }
        }
      }
    }
  }

  // 3. Coordinate-based smart geocoding fallback for standard Bengal/Kolkata hub regions
  const lat = parseFloat(String(p.latitude || p.lat || p.parsedLat || '').replace(/[^\d.-]/g, ''));
  const lng = parseFloat(String(p.longitude || p.lng || p.parsedLng || '').replace(/[^\d.-]/g, ''));

  if (!isNaN(lat) && !isNaN(lng) && lat > 0 && lng > 0) {
    // Madhyamgram area: ~22.67 - 22.71, ~88.42 - 88.48
    if (lat >= 22.67 && lat <= 22.71 && lng >= 88.42 && lng <= 88.48) {
      return 'Madhyamgram, Greater Kolkata';
    }
    // Barasat area: ~22.70 - 22.76, ~88.46 - 88.54
    if (lat >= 22.70 && lat <= 22.76 && lng >= 88.46 && lng <= 88.54) {
      return 'Barasat, North 24 Parganas';
    }
    // Dum Dum / Jessore Road / Airport
    if (lat >= 22.62 && lat <= 22.68 && lng >= 88.40 && lng <= 88.46) {
      return 'Dum Dum / Jessore Road, Kolkata';
    }
    // New Town / Rajarhat
    if (lat >= 22.56 && lat <= 22.63 && lng >= 88.44 && lng <= 88.53) {
      return 'New Town / Rajarhat, Kolkata';
    }
    // Salt Lake (Bidhannagar)
    if (lat >= 22.56 && lat <= 22.61 && lng >= 88.39 && lng <= 88.44) {
      return 'Salt Lake (Bidhannagar), Kolkata';
    }
    // Greater Kolkata broad coordinate range
    if (lat >= 22.30 && lat <= 22.90 && lng >= 88.15 && lng <= 88.65) {
      return 'Greater Kolkata';
    }
  }

  return 'Greater Kolkata';
};

export const LocationMapView: React.FC<LocationMapViewProps> = ({
  windowWidth: propWindowWidth,
  currentRole,
  isLight,
  selectedProperty = {},
  allProperties = [],
  developers = [],
  setSelectedProperty,
  handleStartEditProperty,
  handleDeleteProperty,
}) => {
  const [selectedLocality, setSelectedLocality] = useState<string>('ALL');
  const [showAllOnMap, setShowAllOnMap] = useState<boolean>(true);
  const filteredProperties = useMemo(() => {
    return (allProperties || []).filter((p: any) =>
      selectedLocality === 'ALL' ||
      (p.locality || '').toLowerCase().replace(/\s+/g, '') === selectedLocality.toLowerCase().replace(/\s+/g, '')
    );
  }, [allProperties, selectedLocality]);
  const [winWidth, setWinWidth] = useState<number>(propWindowWidth || (typeof window !== 'undefined' ? window.innerWidth : 1200));

  // Dynamic reverse-geocoding cache for real-world GPS coordinates
  const [reverseGeoMap, setReverseGeoMap] = useState<Record<string, string>>({});
  const [isResolvingActiveLoc, setIsResolvingActiveLoc] = useState<boolean>(false);

  const parseCoordNum = (raw: any): number => {
    const cleaned = String(raw || '').trim();
    if (!cleaned) return NaN;
    const num = parseFloat(cleaned.replace(/[^\d.\-+]/g, ''));
    if (isNaN(num)) return NaN;
    return /[SW]/i.test(cleaned) ? -Math.abs(num) : num;
  };

  const isGenericLoc = (loc?: string, title?: string): boolean => {
    const trimmed = String(loc || '').trim();
    const lower = trimmed.toLowerCase();
    const titleLower = String(title || '').trim().toLowerCase();
    return (
      !trimmed ||
      lower === 'location' ||
      lower === 'n/a' ||
      lower === 'na' ||
      lower === 'null' ||
      lower === 'undefined' ||
      lower === 'greater kolkata' ||
      lower === 'kolkata' ||
      lower === 'locality hub' ||
      (titleLower !== '' && lower === titleLower) ||
      (!trimmed.includes(',') && trimmed.length < 30)
    );
  };

  const resolvePropLoc = (p: any): string => {
    if (!p) return 'Greater Kolkata';
    const lat = parseCoordNum(p.latitude ?? p.lat ?? p.parsedLat);
    const lng = parseCoordNum(p.longitude ?? p.lng ?? p.parsedLng);
    const key = (!isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0) ? `${lat.toFixed(6)}_${lng.toFixed(6)}` : '';
    if (key && reverseGeoMap[key]) {
      return reverseGeoMap[key];
    }
    return getResolvedLocation(p, developers);
  };

  useEffect(() => {
    if (propWindowWidth) {
      setWinWidth(propWindowWidth);
      return;
    }
    const handleResize = () => setWinWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [propWindowWidth]);
  const roleUpper = (currentRole || '').toUpperCase().replace(/_/g, ' ');
  const isStrictSuperAdmin = !currentRole || roleUpper.includes('SUPER') || roleUpper.includes('OWNER');
  const isSuperAdmin = isStrictSuperAdmin;

  // Search & Radius State
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedRadius, setSelectedRadius] = useState<string>('ALL'); // 'ALL', '1', '3', '5', '10', '15', '25', '50'
  const [debouncedRadius, setDebouncedRadius] = useState<string>('ALL');
  const [showRadiusSelectionList, setShowRadiusSelectionList] = useState<boolean>(true);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedRadius(selectedRadius), 150);
    return () => clearTimeout(t);
  }, [selectedRadius]);
  
  // Real-World Location Geocoding State
  const [searchedLocationPin, setSearchedLocationPin] = useState<SearchedPin | null>(null);
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [isSearchingLocation, setIsSearchingLocation] = useState<boolean>(false);
  const [showSuggestionsDropdown, setShowSuggestionsDropdown] = useState<boolean>(false);
  const [searchStatusMsg, setSearchStatusMsg] = useState<string | null>(null);
  const skipNextSuggestRef = useRef<boolean>(false);

  // STRICTLY extract valid projects with latitude & longitude, filtering dummy/empty placeholder entries
  const basePropertiesList = useMemo(() => {
    const combined: any[] = [];
    const seenKeys = new Set<string>();

    const devList = developers || [];

    const addIfValid = (item: any) => {
      if (!item) return;
      const rawTitle = item.title || item.projectName || item.project_name || item.name || item.propertyTitle;
      if (!rawTitle || typeof rawTitle !== 'string') return;
      const cleanTitle = rawTitle.trim();

      // Skip dummy / placeholder records
      if (
        cleanTitle.toLowerCase().includes('no properties available') ||
        
        
        item.property_code === 'NO_PROPERTIES'
      ) {
        return;
      }

      const rawLat = item.latitude || item.lat || item.gps_lat;
      const rawLng = item.longitude || item.lng || item.lon || item.gps_lng;

      if (!rawLat || !rawLng) return;

      const latNum = parseFloat(String(rawLat).replace(/[^\d.-]/g, ''));
      const lngNum = parseFloat(String(rawLng).replace(/[^\d.-]/g, ''));

      if (isNaN(latNum) || isNaN(lngNum) || (latNum === 0 && lngNum === 0)) return;

      const key = `${cleanTitle.toLowerCase()}_${latNum.toFixed(4)}_${lngNum.toFixed(4)}`;
      if (seenKeys.has(key)) return;
      seenKeys.add(key);

      const localityStr = getResolvedLocation(item, devList);
      const devStr = item.developer || item.developer_name || item.builder || item.developerName || 'Developer Partner';
      const codeStr = item.property_code || item.propertyCode || item.project_code || item.id || `PROJ-${Date.now()}`;

      combined.push({
        ...item,
        id: item.id || key,
        title: cleanTitle,
        locality: localityStr,
        developer: devStr,
        property_code: codeStr,
        latitude: latNum,
        longitude: lngNum,
        parsedLat: latNum,
        parsedLng: lngNum,
      });
    };

    const pool = allProperties.length > 0 ? allProperties : filteredProperties;
    pool.forEach(p => addIfValid(p));

    if (Array.isArray(devList)) {
      devList.forEach((d: any) => {
        const devName = d.developer_name || d.name || d.developer || 'Developer';
        if (Array.isArray(d.projects)) {
          d.projects.forEach((proj: any) => addIfValid({ ...proj, developer: devName }));
        }
      });
    }

    return combined;
  }, [allProperties, filteredProperties, developers]);

  // Background reverse geocode for current property to display full real-world physical address
  useEffect(() => {
    const active = selectedProperty || basePropertiesList[0];
    if (!active) {
      setIsResolvingActiveLoc(false);
      return;
    }
    const lat = parseCoordNum(active.latitude ?? active.lat ?? active.parsedLat);
    const lng = parseCoordNum(active.longitude ?? active.lng ?? active.parsedLng);
    if (isNaN(lat) || isNaN(lng) || (lat === 0 && lng === 0)) {
      setIsResolvingActiveLoc(false);
      return;
    }

    const key = `${lat.toFixed(6)}_${lng.toFixed(6)}`;
    if (reverseGeoMap[key]) {
      setIsResolvingActiveLoc(false);
      return;
    }

    const directFullAddr = String(active.full_address || active.address || '').trim();
    if (directFullAddr && !isGenericLoc(directFullAddr, active.title)) {
      setIsResolvingActiveLoc(false);
      return;
    }

    let cancelled = false;
    setIsResolvingActiveLoc(true);

    const timer = setTimeout(async () => {
      const revRes = await reverseGeocodeCoords(lat, lng);
      const resolved = revRes.fullAddress;

      if (!cancelled) {
        if (resolved) {
          setReverseGeoMap(prev => ({ ...prev, [key]: resolved }));
        }
        setIsResolvingActiveLoc(false);
      }
    }, 150);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [selectedProperty, basePropertiesList, reverseGeoMap]);

  // Live Location Suggestions (Local WB hubs -> Google Places -> India/WB Nominatim)
  useEffect(() => {
    if (skipNextSuggestRef.current) {
      skipNextSuggestRef.current = false;
      return;
    }

    const q = searchQuery.trim();
    if (!q || q.length < 2) {
      setSuggestions([]);
      setShowSuggestionsDropdown(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        setIsSearchingLocation(true);
        const results = await fetchPlaceSuggestions(q, { includeLocal: true, limit: 7 });
        if (!cancelled) {
          setSuggestions(results);
          setShowSuggestionsDropdown(results.length > 0);
        }
      } catch (err) {
        console.error('Location suggestion fetch failed:', err);
      } finally {
        if (!cancelled) setIsSearchingLocation(false);
      }
    }, 280);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  // Execute explicit search on Form Submit / Enter Key
  const handlePerformLocationSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const rawQ = searchQuery.trim();
    if (!rawQ) return;

    setSearchStatusMsg(null);
    const qRawLow = rawQ.toLowerCase();
    const qNormLow = normalizePlaceQuery(rawQ).toLowerCase();

    // Check if search query matches existing property title, code, or address/locality
    const directPropMatch = basePropertiesList.find((p) => {
      const fields = [p.title, p.property_code, p.locality, p.full_address, p.address, p.city];
      return fields.some(f => {
        const val = String(f || '').toLowerCase();
        return val && (val.includes(qRawLow) || val.includes(qNormLow));
      });
    });

    if (directPropMatch) {
      setSelectedProperty(directPropMatch);
    }

    // Geocode via Google Geocoder -> India/WB Nominatim (with segment/PIN fallback) -> Local hubs
    try {
      setIsSearchingLocation(true);
      const geo = await geocodeAddressWithDetails(rawQ);
      if (geo) {
        const cleanPinName = normalizePlaceQuery(rawQ).split(',')[0] || rawQ;
        const resolvedAddr = geo.formattedAddress || rawQ;
        setSearchedLocationPin({
          name: cleanPinName,
          address: resolvedAddr,
          lat: geo.lat,
          lng: geo.lng
        });
        setShowSuggestionsDropdown(false);
      } else if (!directPropMatch) {
        setSearchStatusMsg(`Could not pinpoint "${rawQ}" on map. Try area name + Kolkata/PIN (e.g. Agarpara, 700109, Madhyamgram) or lat, lng.`);
      } else {
        setShowSuggestionsDropdown(false);
      }
    } catch (err) {
      console.error('Geocoding submit failed:', err);
      if (!directPropMatch) {
        setSearchStatusMsg('Location lookup failed. Check network or try searching by locality/PIN.');
      }
    } finally {
      setIsSearchingLocation(false);
    }
  };

  // Select location from suggestion dropdown
  const handleSelectSuggestion = async (s: PlaceSuggestion) => {
    skipNextSuggestRef.current = true;
    const pinName = s.mainText || s.fullText.split(',')[0] || searchQuery;
    setSearchQuery(s.fullText);
    setShowSuggestionsDropdown(false);
    setSearchStatusMsg(null);

    if (s.lat !== undefined && s.lng !== undefined && !isNaN(s.lat) && !isNaN(s.lng)) {
      setSearchedLocationPin({ name: pinName, address: s.fullText, lat: s.lat, lng: s.lng });
      return;
    }

    try {
      setIsSearchingLocation(true);
      const coords = s.resolveCoords ? await s.resolveCoords() : await geocodeAddressWithDetails(s.fullText);
      if (coords) {
        setSearchedLocationPin({
          name: pinName,
          address: (coords as any).formattedAddress || s.fullText,
          lat: coords.lat,
          lng: coords.lng
        });
      } else {
        setSearchStatusMsg(`Selected "${pinName}", but coordinates could not be resolved.`);
      }
    } finally {
      setIsSearchingLocation(false);
    }
  };

  // Center anchor for distance calculation (searchedLocationPin takes priority over selectedProperty)
  const anchorCoords = useMemo(() => {
    if (searchedLocationPin && searchedLocationPin.lat && searchedLocationPin.lng) {
      return { lat: searchedLocationPin.lat, lng: searchedLocationPin.lng };
    }
    if (selectedProperty && selectedProperty.id) {
      return parseLatLng(selectedProperty);
    }
    return parseLatLng(basePropertiesList[0]);
  }, [searchedLocationPin, selectedProperty, basePropertiesList]);

  // Calculate distance for all properties relative to the anchor point
  const propertiesWithDistance = useMemo(() => {
    return basePropertiesList.map((p) => {
      const coords = parseLatLng(p);
      const dist = (searchedLocationPin === null && selectedProperty && selectedProperty.id === p.id)
        ? 0
        : getDistanceKm(anchorCoords.lat, anchorCoords.lng, coords.lat, coords.lng);
      return { ...p, distanceKm: dist };
    });
  }, [basePropertiesList, selectedProperty, searchedLocationPin, anchorCoords]);

  // Filter properties based on Locality and Radius Filter around anchor
  const finalFilteredProperties = useMemo(() => {
    return propertiesWithDistance.filter((p) => {
      // 1. Locality Filter (only if explicit locality selected)
      if (selectedLocality !== 'ALL') {
        const pLoc = normalizePlaceQuery(p.locality || p.full_address || '').toLowerCase().replace(/\s+/g, '');
        const sLoc = normalizePlaceQuery(selectedLocality).toLowerCase().replace(/\s+/g, '');
        if (pLoc !== sLoc && !pLoc.includes(sLoc) && !sLoc.includes(pLoc)) return false;
      }

      // 2. Radius Filter
      if (debouncedRadius !== 'ALL') {
        const maxDist = parseFloat(debouncedRadius);
        if (!isNaN(maxDist) && p.distanceKm > maxDist) {
          return false;
        }
      }

      return true;
    });
  }, [propertiesWithDistance, selectedLocality, debouncedRadius]);

  // Sort properties by distance from anchor
  const radiusWiseProjects = useMemo(() => {
    return [...finalFilteredProperties].sort((a, b) => a.distanceKm - b.distanceKm);
  }, [finalFilteredProperties]);

  const radiusOptions = ['ALL', '1', '3', '5', '10', '15', '25', '50'];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      
      {/* CATEGORY HEADER */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: winWidth <= 640 ? 'flex-start' : 'center', flexDirection: winWidth <= 640 ? 'column' : 'row', gap: '12px' }}>
        <div>
          <h2 style={{ fontSize: winWidth <= 480 ? '1.05rem' : (winWidth <= 640 ? '1.18rem' : '1.4rem'), fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Compass size={winWidth <= 640 ? 20 : 24} color="#38bdf8" /> Project Location Wise Interactive Geographical Radar Map
          </h2>
          <p style={{ fontSize: winWidth <= 640 ? '0.78rem' : '0.85rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '2px' }}>
            Search any real-world location (e.g. Madhyamgram station) or project name to pinpoint and view all nearby properties radius-wise.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', width: winWidth <= 640 ? '100%' : 'auto' }}>
          <button 
            onClick={() => { 
              setSelectedLocality('ALL'); 
              setSearchQuery(''); 
              setSelectedRadius('ALL'); 
              setSearchedLocationPin(null);
              setSearchStatusMsg(null);
              setShowSuggestionsDropdown(false);
            }} 
            style={{ 
              padding: '6px 16px', 
              borderRadius: '6px', 
              border: 'none', 
              cursor: 'pointer', 
              background: (selectedLocality === 'ALL' && selectedRadius === 'ALL' && !searchQuery && !searchedLocationPin) ? '#0284c7' : (isLight ? '#e2e8f0' : '#1e293b'), 
              color: (selectedLocality === 'ALL' && selectedRadius === 'ALL' && !searchQuery && !searchedLocationPin) ? '#ffffff' : (isLight ? '#334155' : '#94a3b8'), 
              fontSize: '0.8rem', 
              fontWeight: '800',
              width: winWidth <= 640 ? '100%' : 'auto',
              boxShadow: (selectedLocality === 'ALL' && selectedRadius === 'ALL' && !searchQuery && !searchedLocationPin) ? '0 2px 8px rgba(2, 132, 199, 0.35)' : 'none'
            }}
          >
            🌐 Reset All Filters
          </button>
        </div>
      </div>

      {/* SEARCH BAR & RADIUS SELECTION CONTROLS PANEL */}
      <div style={{ 
        background: isLight ? '#ffffff' : '#0f172a', 
        border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', 
        borderRadius: '14px', 
        padding: winWidth <= 640 ? '12px' : '16px', 
        display: 'flex', 
        flexDirection: 'column', 
        gap: '14px', 
        boxShadow: isLight ? '0 2px 8px rgba(0,0,0,0.04)' : 'none' 
      }}>
        
        {/* ROW 1: REAL-WORLD LOCATION SEARCH + PROJECT QUICK SELECTOR DROPDOWN */}
        {searchStatusMsg && (
          <div style={{
            fontSize: '0.76rem',
            fontWeight: '700',
            color: isLight ? '#b45309' : '#fbbf24',
            background: isLight ? '#fef3c7' : 'rgba(245, 158, 11, 0.12)',
            border: '1px solid rgba(245, 158, 11, 0.4)',
            borderRadius: '8px',
            padding: '7px 12px'
          }}>
            ⚠️ {searchStatusMsg}
          </div>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: winWidth <= 1024 ? '1fr' : 'minmax(0, 1fr) minmax(0, 340px)', gap: '12px', alignItems: 'center' }}>
          
          {/* LOCATION SEARCH INPUT FORM WITH AUTOCOMPLETE */}
          <form onSubmit={handlePerformLocationSearch} style={{ position: 'relative', display: 'flex', alignItems: 'center', minWidth: 0, width: '100%' }}>
            <Search size={18} color="#38bdf8" style={{ position: 'absolute', left: '12px', pointerEvents: 'none', zIndex: 5 }} />
            <input 
              type="text" 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => { if (suggestions.length > 0) setShowSuggestionsDropdown(true); }}
              placeholder={winWidth <= 640 ? "Search location or project title..." : "Search location (e.g. Madhyamgram station, Barasat, Salt Lake) or Project Title..."}
              style={{
                width: '100%',
                padding: winWidth <= 640 ? '10px 85px 10px 34px' : '10px 100px 10px 38px',
                borderRadius: '8px',
                border: searchedLocationPin ? '2px solid #0284c7' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'),
                background: isLight ? '#f8fafc' : '#1e293b',
                color: isLight ? '#0f172a' : '#ffffff',
                fontSize: winWidth <= 640 ? '0.8rem' : '0.85rem',
                fontWeight: '700',
                outline: 'none'
              }}
            />
            
            <div style={{ position: 'absolute', right: '8px', display: 'flex', alignItems: 'center', gap: '4px' }}>
              {isSearchingLocation && (
                <Loader2 size={16} className="animate-spin" color="#0284c7" />
              )}
              {searchQuery && (
                <button 
                  type="button"
                  onClick={() => { setSearchQuery(''); setSearchedLocationPin(null); setSuggestions([]); setShowSuggestionsDropdown(false); setSearchStatusMsg(null); }}
                  style={{ background: 'transparent', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '4px' }}
                  title="Clear Search"
                >
                  <X size={16} color={isLight ? '#64748b' : '#94a3b8'} />
                </button>
              )}
              <button
                type="submit"
                style={{
                  background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                  color: '#ffffff',
                  border: 'none',
                  padding: '5px 12px',
                  borderRadius: '6px',
                  fontSize: '0.75rem',
                  fontWeight: '800',
                  cursor: 'pointer',
                  boxShadow: '0 2px 6px rgba(2, 132, 199, 0.4)'
                }}
              >
                Find Pin
              </button>
            </div>

            {/* LIVE AUTOCOMPLETE SUGGESTIONS DROPDOWN */}
            {showSuggestionsDropdown && suggestions.length > 0 && (
              <div 
                style={{ 
                  position: 'absolute', 
                  top: '100%', 
                  left: 0, 
                  right: 0, 
                  marginTop: '4px', 
                  background: isLight ? '#ffffff' : '#0f172a', 
                  border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', 
                  borderRadius: '8px', 
                  boxShadow: '0 8px 24px rgba(0,0,0,0.3)', 
                  zIndex: 1000, 
                  maxHeight: '240px', 
                  overflowY: 'auto' 
                }}
              >
                {suggestions.map((s, idx) => (
                  <div
                    key={idx}
                    onClick={() => handleSelectSuggestion(s)}
                    style={{
                      padding: '10px 14px',
                      cursor: 'pointer',
                      borderBottom: idx < suggestions.length - 1 ? (isLight ? '1px solid #f1f5f9' : '1px solid #1e293b') : 'none',
                      fontSize: '0.8rem',
                      color: isLight ? '#0f172a' : '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      transition: 'background 0.15s'
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = isLight ? '#e0f2fe' : 'rgba(2, 132, 199, 0.25)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
                      <Globe size={14} color={s.source === 'google' ? '#22c55e' : '#38bdf8'} style={{ flexShrink: 0 }} />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontWeight: '800', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.mainText}</div>
                        {s.secondaryText && (
                          <div style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.secondaryText}</div>
                        )}
                      </div>
                    </div>
                    <span style={{
                      fontSize: '0.65rem',
                      fontWeight: '800',
                      padding: '2px 6px',
                      borderRadius: '4px',
                      flexShrink: 0,
                      background: s.source === 'google' ? 'rgba(34,197,94,0.15)' : (s.source === 'local' ? 'rgba(56,189,248,0.15)' : 'rgba(148,163,184,0.15)'),
                      color: s.source === 'google' ? '#22c55e' : (s.source === 'local' ? '#38bdf8' : (isLight ? '#475569' : '#94a3b8'))
                    }}>
                      {s.source === 'google' ? 'Google' : (s.source === 'local' ? 'WB Hub' : 'India Map')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </form>

          {/* QUICK PROJECT SELECTOR DROPDOWN */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, width: '100%', maxWidth: '100%', overflow: 'hidden' }}>
            <Building size={18} color="#0284c7" style={{ flexShrink: 0 }} />
            <select
              value={selectedProperty?.id || ''}
              onChange={(e) => {
                const found = basePropertiesList.find((p) => String(p.id) === e.target.value);
                if (found) {
                  setSelectedProperty(found);
                  setSearchedLocationPin(null); // Switch focus back to selected property pin
                }
              }}
              style={{
                flex: 1,
                minWidth: 0,
                width: '100%',
                maxWidth: '100%',
                textOverflow: 'ellipsis',
                overflow: 'hidden',
                whiteSpace: 'nowrap',
                padding: '9px 12px',
                borderRadius: '8px',
                border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                background: isLight ? '#f8fafc' : '#1e293b',
                color: isLight ? '#0f172a' : '#ffffff',
                fontSize: winWidth <= 640 ? '0.8rem' : '0.85rem',
                fontWeight: '700',
                outline: 'none',
                cursor: 'pointer'
              }}
            >
              <option value="">{basePropertiesList.length > 0 ? `-- Select Project / Pin (${basePropertiesList.length} GPS Synced Projects) --` : '-- No Projects with GPS Lat/Lng Found --'}</option>
              {basePropertiesList.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.property_code ? `[${p.property_code}] ` : ''}🏢 {p.title} — 📍 {p.locality} (GPS: {p.latitude}, {p.longitude})
                </option>
              ))}
            </select>
          </div>

        </div>

        {/* ROW 2: RADIUS SELECTION PILLS & STATUS */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: winWidth <= 640 ? 'stretch' : 'center', flexDirection: winWidth <= 640 ? 'column' : 'row', gap: '10px', borderTop: isLight ? '1px solid #e2e8f0' : '1px solid #1e293b', paddingTop: '12px' }}>
          
          {/* RADIUS FILTER BUTTONS */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', width: winWidth <= 640 ? '100%' : 'auto' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginRight: '4px' }}>
              <Target size={18} color="#0284c7" />
              <span style={{ fontSize: '0.8rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff' }}>
                Radius Wise Selection:
              </span>
            </div>

            <div 
              className={winWidth <= 640 ? "horizontal-scroll-touch" : ""}
              style={{ 
                display: 'flex', 
                gap: '4px', 
                background: isLight ? '#f1f5f9' : '#1e293b', 
                padding: '4px', 
                borderRadius: '8px', 
                border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', 
                alignItems: 'center', 
                flexWrap: winWidth <= 640 ? 'nowrap' : 'wrap',
                overflowX: winWidth <= 640 ? 'auto' : 'visible',
                width: winWidth <= 640 ? '100%' : 'auto',
                maxWidth: '100%'
              }}
            >
              {radiusOptions.map((rad) => {
                const isActive = selectedRadius === rad;
                return (
                  <button
                    key={rad}
                    onClick={() => setSelectedRadius(rad)}
                    style={{
                      padding: '4px 10px',
                      borderRadius: '6px',
                      border: 'none',
                      cursor: 'pointer',
                      background: isActive ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)' : 'transparent',
                      color: isActive ? '#ffffff' : (isLight ? '#475569' : '#94a3b8'),
                      fontSize: '0.75rem',
                      fontWeight: isActive ? '900' : '700',
                      boxShadow: isActive ? '0 2px 6px rgba(2, 132, 199, 0.4)' : 'none',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                      transition: 'all 0.15s ease'
                    }}
                  >
                    {rad === 'ALL' ? '🌐 All Radii' : `🎯 ${rad} km`}
                  </button>
                );
              })}

              {/* EDITABLE CUSTOM RADIUS NUMBER INPUT */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '0 6px', borderLeft: isLight ? '1px solid #cbd5e1' : '1px solid #334155', flexShrink: 0 }}>
                <span style={{ fontSize: '0.72rem', fontWeight: '800', color: isLight ? '#64748b' : '#94a3b8', whiteSpace: 'nowrap' }}>✏️ Custom:</span>
                <input
                  type="number"
                  min="0.1"
                  max="500"
                  step="0.5"
                  value={selectedRadius === 'ALL' ? '' : selectedRadius}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '' || parseFloat(val) <= 0) {
                      setSelectedRadius('ALL');
                    } else {
                      setSelectedRadius(val);
                    }
                  }}
                  placeholder="e.g. 2.5"
                  style={{
                    width: '62px',
                    padding: '3px 6px',
                    borderRadius: '4px',
                    border: '1px solid #0284c7',
                    background: isLight ? '#ffffff' : '#0f172a',
                    color: isLight ? '#0f172a' : '#ffffff',
                    fontSize: '0.75rem',
                    fontWeight: '800',
                    textAlign: 'center',
                    outline: 'none'
                  }}
                />
                <span style={{ fontSize: '0.72rem', fontWeight: '800', color: '#0284c7' }}>km</span>
              </div>

              {/* INTERACTIVE RADIUS SLIDER */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', paddingLeft: '4px', borderLeft: isLight ? '1px solid #cbd5e1' : '1px solid #334155', flexShrink: 0 }}>
                <input
                  type="range"
                  min="0.5"
                  max="50"
                  step="0.5"
                  value={selectedRadius === 'ALL' ? 50 : (parseFloat(selectedRadius) || 5)}
                  onChange={(e) => setSelectedRadius(e.target.value)}
                  title={`Adjust Radius Slider: ${selectedRadius} km`}
                  style={{ width: '80px', cursor: 'pointer', accentColor: '#0284c7' }}
                />
              </div>

            </div>
          </div>

          {/* VIEW ALL MAP / FOCUS TOGGLE */}
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', width: winWidth <= 640 ? '100%' : 'auto', justifyContent: winWidth <= 640 ? 'space-between' : 'flex-end' }}>
            <div style={{ background: isLight ? '#f1f5f9' : '#1e293b', borderRadius: '6px', padding: '3px', display: 'flex', gap: '4px', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', flex: winWidth <= 640 ? 1 : 'initial' }}>
              <button 
                onClick={() => setShowAllOnMap(true)} 
                style={{ flex: 1, background: showAllOnMap ? '#0284c7' : 'transparent', color: showAllOnMap ? '#ffffff' : (isLight ? '#64748b' : '#94a3b8'), border: 'none', padding: '4px 8px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: '800', cursor: 'pointer', textAlign: 'center', whiteSpace: 'nowrap' }}
              >
                🌐 View All Pins
              </button>
              <button 
                onClick={() => setShowAllOnMap(false)} 
                style={{ flex: 1, background: !showAllOnMap ? '#0284c7' : 'transparent', color: !showAllOnMap ? '#ffffff' : (isLight ? '#64748b' : '#94a3b8'), border: 'none', padding: '4px 8px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: '800', cursor: 'pointer', textAlign: 'center', whiteSpace: 'nowrap' }}
              >
                📍 Focus Pin
              </button>
            </div>

            <button
              onClick={() => setShowRadiusSelectionList(!showRadiusSelectionList)}
              style={{
                background: showRadiusSelectionList ? 'rgba(56, 189, 248, 0.15)' : (isLight ? '#e2e8f0' : '#1e293b'),
                color: showRadiusSelectionList ? '#0284c7' : (isLight ? '#475569' : '#94a3b8'),
                border: '1px solid #0284c7',
                padding: '5px 12px',
                borderRadius: '6px',
                fontSize: '0.75rem',
                fontWeight: '800',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                whiteSpace: 'nowrap'
              }}
            >
              <Sliders size={14} />
              {showRadiusSelectionList ? (winWidth <= 640 ? 'Hide List' : 'Hide Radius Panel') : (winWidth <= 640 ? 'Show List' : 'Show Radius Projects List')}
            </button>
          </div>

        </div>

      </div>

      {/* SELECTED ANCHOR PROPERTY OR SEARCHED LOCATION BAR */}
      <div style={{ 
        background: searchedLocationPin ? (isLight ? '#f0fdf4' : '#064e3b') : (isLight ? '#f0f9ff' : '#0c4a6e'), 
        border: searchedLocationPin ? '1px solid #22c55e' : '1px solid #0284c7', 
        borderRadius: '10px', 
        padding: '10px 14px', 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: winWidth <= 640 ? 'flex-start' : 'center', 
        flexDirection: winWidth <= 640 ? 'column' : 'row', 
        gap: '8px' 
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', width: winWidth <= 640 ? '100%' : 'auto' }}>
          <MapPin size={18} color={searchedLocationPin ? '#4ade80' : '#38bdf8'} />
          <span style={{ fontSize: '0.85rem', fontWeight: '800', color: searchedLocationPin ? (isLight ? '#166534' : '#dcfce7') : (isLight ? '#0369a1' : '#e0f2fe'), wordBreak: 'break-word' }}>
            {searchedLocationPin
              ? `📍 Searched Target Location: ${searchedLocationPin.address && searchedLocationPin.address !== searchedLocationPin.name ? `${searchedLocationPin.name} — ${searchedLocationPin.address}` : searchedLocationPin.name}`
              : `Center Anchor: ${selectedProperty?.title || 'Property Location'}`}
          </span>
          <span style={{ fontSize: '0.72rem', fontFamily: 'monospace', color: searchedLocationPin ? '#4ade80' : '#38bdf8', background: searchedLocationPin ? 'rgba(34, 197, 94, 0.2)' : 'rgba(2, 132, 199, 0.2)', padding: '2px 8px', borderRadius: '4px', fontWeight: '800' }}>
            GPS: {anchorCoords.lat.toFixed(4)}, {anchorCoords.lng.toFixed(4)}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', width: winWidth <= 640 ? '100%' : 'auto', justifyContent: winWidth <= 640 ? 'space-between' : 'flex-end' }}>
          {searchedLocationPin && (
            <button
              onClick={() => setSearchedLocationPin(null)}
              style={{ background: '#ef4444', color: '#ffffff', border: 'none', padding: '4px 8px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: '800', cursor: 'pointer' }}
            >
              Clear Searched Pin
            </button>
          )}
          <span style={{ fontSize: '0.78rem', fontWeight: '800', color: searchedLocationPin ? '#22c55e' : (isLight ? '#0284c7' : '#38bdf8') }}>
            Matches: {finalFilteredProperties.length} Projects {selectedRadius !== 'ALL' ? `(${selectedRadius} km)` : ''}
          </span>
          <a 
            href={`https://www.google.com/maps?q=${anchorCoords.lat},${anchorCoords.lng}+(${encodeURIComponent(searchedLocationPin ? searchedLocationPin.name : selectedProperty?.title || 'Location')})`}
            target="_blank"
            rel="noopener noreferrer"
            style={{ background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)', color: '#ffffff', textDecoration: 'none', padding: '4px 10px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: '900', display: 'flex', alignItems: 'center', gap: '4px' }}
          >
            Google Maps ↗
          </a>
        </div>
      </div>

      {/* MAIN CONTENT GRID (MAP LEFT, DETAILS & RADIUS LIST RIGHT) */}
      <div style={{ display: 'grid', gridTemplateColumns: winWidth <= 900 ? '1fr' : (showRadiusSelectionList ? '1fr 400px' : '1fr 360px'), gap: '20px' }}>
        
        {/* MAP CANVAS CONTAINER */}
        <div style={{ background: isLight ? '#ffffff' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', height: winWidth <= 640 ? '380px' : (winWidth <= 900 ? '450px' : '620px'), position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column', boxShadow: '0 6px 20px rgba(0,0,0,0.15)' }}>
          <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
            <InteractiveLeafletMap 
              properties={finalFilteredProperties}
              selectedProperty={selectedProperty}
              setSelectedProperty={(p: any) => {
                setSelectedProperty(p);
              }}
              showAllOnMap={showAllOnMap}
              isLight={isLight}
              radiusKm={debouncedRadius !== 'ALL' ? Number(debouncedRadius) : null}
              searchedLocationPin={searchedLocationPin}
            />

            {/* BOTTOM MAP STATUS OVERLAY */}
            <div style={{ position: 'absolute', bottom: '12px', left: '12px', right: '12px', zIndex: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '4px', background: isLight ? 'rgba(255, 255, 255, 0.94)' : 'rgba(15, 23, 42, 0.94)', backdropFilter: 'blur(8px)', padding: '6px 12px', borderRadius: '8px', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', fontSize: '0.72rem', color: isLight ? '#0f172a' : '#ffffff', fontWeight: '700' }}>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: winWidth <= 640 ? '100%' : '65%' }}>
                📍 GPS Engine • {searchedLocationPin ? `Searched: ${searchedLocationPin.name}` : (selectedProperty ? selectedProperty.title : 'Barasat Core')} ({anchorCoords.lat.toFixed(4)}, {anchorCoords.lng.toFixed(4)})
              </span>
              <span style={{ color: '#22c55e', fontWeight: '800', whiteSpace: 'nowrap' }}>
                ● Radar Active ({finalFilteredProperties.length} Tracked {selectedRadius !== 'ALL' ? `@ ${selectedRadius}km` : ''})
              </span>
            </div>
          </div>
        </div>

        {/* RIGHT SIDE PANEL: SPECIFICATIONS & RADIUS WISE SELECTION LIST */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxHeight: winWidth <= 900 ? 'none' : '620px', overflowY: winWidth <= 900 ? 'visible' : 'auto' }}>
          
          {/* PROPERTY SPECIFICATION CARD */}
          <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #334155', paddingBottom: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.75rem', fontFamily: 'monospace', color: '#38bdf8', fontWeight: '800', background: 'rgba(56, 189, 248, 0.1)', padding: '2px 8px', borderRadius: '4px' }}>
                  {selectedProperty?.property_code || 'N/A'}
                </span>
                <span style={{ fontSize: '0.7rem', color: '#22c55e', fontWeight: '800', background: 'rgba(34, 197, 94, 0.12)', padding: '2px 8px', borderRadius: '4px' }}>
                  ✓ GPS Synced
                </span>
              </div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff', marginTop: '6px', wordBreak: 'break-word', overflowWrap: 'break-word', lineHeight: '1.3' }}>
                🏢 {selectedProperty?.title || (basePropertiesList.length > 0 ? basePropertiesList[0].title : 'No GPS Project Selected')}
              </h3>
              <p style={{ fontSize: '0.82rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '4px', fontWeight: '800', lineHeight: '1.4' }}>
                📍 Location: <span style={{ color: '#0284c7' }}>
                  {isResolvingActiveLoc
                    ? 'Resolving full location from GPS...'
                    : resolvePropLoc(selectedProperty || basePropertiesList[0])}
                </span>
              </p>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', background: isLight ? '#f8fafc' : '#0f172a', padding: '10px 12px', borderRadius: '8px', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155' }}>
              <div>
                <span style={{ fontSize: '0.65rem', color: isLight ? '#64748b' : '#94a3b8', display: 'block' }}>Asking Price</span>
                <span style={{ fontSize: '1.2rem', color: '#4ade80', fontWeight: '900' }}>{formatPropertyPrice(selectedProperty || basePropertiesList[0])}</span>
              </div>
              <div>
                <span style={{ fontSize: '0.65rem', color: isLight ? '#64748b' : '#94a3b8', display: 'block' }}>Rate / Sq.Ft.</span>
                <span style={{ fontSize: '0.88rem', color: '#38bdf8', fontWeight: '800' }}>{formatPropertyRateSqft(selectedProperty || basePropertiesList[0])}</span>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px', fontSize: '0.78rem' }}>
              <div style={{ background: isLight ? '#f8fafc' : '#0f172a', padding: '8px 10px', borderRadius: '8px', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', overflow: 'hidden' }}>
                <span style={{ color: isLight ? '#64748b' : '#94a3b8', display: 'block', fontSize: '0.65rem' }}>Developer</span>
                <strong style={{ color: isLight ? '#0f172a' : '#ffffff', wordBreak: 'break-word' }}>👤 {selectedProperty?.developer || basePropertiesList[0]?.developer || 'N/A'}</strong>
              </div>
              <div style={{ background: isLight ? '#f8fafc' : '#0f172a', padding: '8px 10px', borderRadius: '8px', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155' }}>
                <span style={{ color: isLight ? '#64748b' : '#94a3b8', display: 'block', fontSize: '0.65rem' }}>Exact GPS Coordinates</span>
                <strong style={{ color: '#38bdf8', fontFamily: 'monospace', fontSize: '0.72rem' }}>📍 {selectedProperty?.latitude || basePropertiesList[0]?.latitude || 'N/A'}, {selectedProperty?.longitude || basePropertiesList[0]?.longitude || ''}</strong>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '8px', paddingTop: '4px' }}>
              <button onClick={() => handleStartEditProperty(selectedProperty || basePropertiesList[0])} style={{ flex: 1, background: '#f59e0b', color: isLight ? '#0f172a' : '#ffffff', border: 'none', padding: '8px', borderRadius: '6px', fontWeight: '700', fontSize: '0.78rem', cursor: 'pointer' }}>Edit Record</button>
              {isStrictSuperAdmin && (
                <button onClick={() => handleDeleteProperty((selectedProperty || basePropertiesList[0])?.id, (selectedProperty || basePropertiesList[0])?.property_code)} style={{ flex: 1, background: '#ef4444', color: '#ffffff', border: 'none', padding: '8px', borderRadius: '6px', fontWeight: '700', fontSize: '0.78rem', cursor: 'pointer' }}>Delete</button>
              )}
            </div>
          </div>

          {/* RADIUS-WISE PROJECT SELECTION LIST PANEL */}
          {showRadiusSelectionList && (
            <div style={{ background: isLight ? '#ffffff' : '#1e293b', border: isLight ? '1px solid #cbd5e1' : '1px solid #334155', borderRadius: '16px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isLight ? '1px solid #e2e8f0' : '1px solid #334155', paddingBottom: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Navigation size={16} color="#0284c7" />
                  <h4 style={{ fontSize: '0.9rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff' }}>
                    Nearby Projects ({radiusWiseProjects.length})
                  </h4>
                </div>
                <span style={{ fontSize: '0.7rem', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '600' }}>
                  Distance from {searchedLocationPin ? searchedLocationPin.name : (selectedProperty?.title || 'Anchor')}
                </span>
              </div>

              {radiusWiseProjects.length === 0 ? (
                <div style={{ padding: '18px', textAlign: 'center', color: isLight ? '#64748b' : '#94a3b8', fontSize: '0.8rem', display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'center' }}>
                  <span>No projects found within {selectedRadius !== 'ALL' ? `${selectedRadius} km` : 'this filter'} of this location.</span>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
                    {selectedRadius !== 'ALL' && Number(selectedRadius) < 10 && (
                      <button
                        type="button"
                        onClick={() => setSelectedRadius('10')}
                        style={{ background: '#0284c7', color: '#ffffff', border: 'none', borderRadius: '6px', padding: '5px 10px', fontSize: '0.74rem', fontWeight: '800', cursor: 'pointer' }}
                      >
                        Try 10 km Radius
                      </button>
                    )}
                    {selectedRadius !== 'ALL' && (
                      <button
                        type="button"
                        onClick={() => setSelectedRadius('ALL')}
                        style={{ background: isLight ? '#e2e8f0' : '#0f172a', color: isLight ? '#0f172a' : '#38bdf8', border: '1px solid #0284c7', borderRadius: '6px', padding: '5px 10px', fontSize: '0.74rem', fontWeight: '800', cursor: 'pointer' }}
                      >
                        🌐 Show All Radii
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '300px', overflowY: 'auto', paddingRight: '4px' }}>
                  {radiusWiseProjects.map((p) => {
                    const isSelected = selectedProperty && selectedProperty.id === p.id;
                    const isAnchorProp = !searchedLocationPin && selectedProperty && selectedProperty.id === p.id;

                    return (
                      <div
                        key={p.id}
                        onClick={() => {
                          setSelectedProperty(p);
                        }}
                        style={{
                          background: isSelected 
                            ? (isLight ? '#e0f2fe' : 'rgba(2, 132, 199, 0.25)') 
                            : (isLight ? '#f8fafc' : '#0f172a'),
                          border: isSelected 
                            ? '1px solid #0284c7' 
                            : (isLight ? '1px solid #e2e8f0' : '1px solid #334155'),
                          borderRadius: '8px',
                          padding: '10px 12px',
                          cursor: 'pointer',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <div style={{ flex: 1, minWidth: 0, paddingRight: '8px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{ fontSize: '0.82rem', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {p.title || 'Property'}
                            </span>
                          </div>
                          <div style={{ fontSize: '0.72rem', color: isLight ? '#64748b' : '#94a3b8', display: 'flex', gap: '6px', alignItems: 'center', marginTop: '2px' }}>
                            <span>📍 {resolvePropLoc(p)}</span>
                            <span>•</span>
                            <span style={{ color: '#4ade80', fontWeight: '700' }}>{formatPropertyPrice(p)}</span>
                          </div>
                        </div>

                        {/* DISTANCE BADGE */}
                        <div>
                          {isAnchorProp ? (
                            <span style={{ fontSize: '0.68rem', fontWeight: '900', color: '#ffffff', background: '#0284c7', padding: '3px 8px', borderRadius: '6px', whiteSpace: 'nowrap' }}>
                              📍 Anchor
                            </span>
                          ) : (
                            <span style={{ fontSize: '0.68rem', fontWeight: '800', color: '#38bdf8', background: 'rgba(56, 189, 248, 0.12)', border: '1px solid rgba(56, 189, 248, 0.3)', padding: '3px 8px', borderRadius: '6px', whiteSpace: 'nowrap' }}>
                              🎯 {p.distanceKm} km away
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

        </div>

      </div>
    </div>
  );
};
