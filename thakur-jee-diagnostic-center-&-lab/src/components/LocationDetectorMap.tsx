import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
  type MapMouseEvent,
} from '@vis.gl/react-google-maps';
import { Crosshair, Loader2, LocateFixed, MapPin, Search, X } from 'lucide-react';

export interface DetectedLocation {
  lat: number;
  lng: number;
  formattedAddress: string;
  street: string;
  landmark: string;
  city: string;
  pincode: string;
  plusCode?: string;
}

interface LocationDetectorMapProps {
  initialLocation?: DetectedLocation | null;
  onLocationDetected?: (location: DetectedLocation) => void;
  heightClass?: string;
  compact?: boolean;
}

interface LatLngPoint {
  lat: number;
  lng: number;
}

interface PlaceLatLngLike {
  lat: (() => number) | number;
  lng: (() => number) | number;
}

interface PlaceLike {
  location?: PlaceLatLngLike | null;
  formattedAddress?: string | null;
  fetchFields: (opts: { fields: string[] }) => Promise<unknown>;
}

interface PlacePredictionLike {
  placeId?: string;
  text?: { text?: string };
  mainText?: { text?: string };
  secondaryText?: { text?: string };
  toPlace: () => PlaceLike;
}

interface AutocompleteSuggestionLike {
  placePrediction?: PlacePredictionLike;
}

interface PlacesLibraryLike {
  AutocompleteSessionToken: new () => unknown;
  AutocompleteSuggestion: {
    fetchAutocompleteSuggestions: (request: Record<string, unknown>) => Promise<{
      suggestions?: AutocompleteSuggestionLike[];
    }>;
  };
}

// Regional default viewport for Bhagalpur / NH 33 Bihar corridor before live GPS detection
const DEFAULT_VIEWPORT_CENTER: LatLngPoint = {
  lat: 25.2425,
  lng: 86.9842,
};

function isQuotaError(err: unknown): boolean {
  const text = err instanceof Error ? err.message : String(err ?? '');
  return /429|OVER_QUERY_LIMIT|RESOURCE_EXHAUSTED|QUOTA|QuotaExceeded/i.test(text);
}

function extractLatLng(pt: PlaceLatLngLike | null | undefined): LatLngPoint | null {
  if (!pt) return null;
  const lat = typeof pt.lat === 'function' ? pt.lat() : pt.lat;
  const lng = typeof pt.lng === 'function' ? pt.lng() : pt.lng;
  if (typeof lat !== 'number' || typeof lng !== 'number' || Number.isNaN(lat) || Number.isNaN(lng)) {
    return null;
  }
  return { lat, lng };
}

function MapCameraSync({
  target,
  zoom,
}: {
  target: LatLngPoint | null;
  zoom: number;
}) {
  const map = useMap();

  useEffect(() => {
    if (!map || !target) return;
    map.panTo(target);
    map.setZoom(zoom);
  }, [map, target?.lat, target?.lng, zoom]);

  return null;
}

function PlaceSearchOverlay({
  onSelectCoordinates,
  disabled,
}: {
  onSelectCoordinates: (lat: number, lng: number) => void;
  disabled: boolean;
}) {
  const placesLib = useMapsLibrary('places') as unknown as PlacesLibraryLike | null;
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<AutocompleteSuggestionLike[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  const sessionTokenRef = useRef<unknown>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutsideClick = (ev: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const resetSession = useCallback(() => {
    sessionTokenRef.current = null;
    lastFetchedKeyRef.current = null;
    setSuggestions([]);
    setSearchError(null);
    setIsSearching(false);
  }, []);

  useEffect(() => {
    if (!placesLib) return;
    const trimmed = query.trim();

    if (trimmed.length < 2) {
      lastFetchedKeyRef.current = null;
      setSuggestions([]);
      setSearchError(null);
      setIsSearching(false);
      return;
    }

    if (lastFetchedKeyRef.current === trimmed) return;

    let cancelled = false;
    let completed = false;

    const timerId = window.setTimeout(() => {
      if (cancelled) return;
      lastFetchedKeyRef.current = trimmed;

      const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new AutocompleteSessionToken();
      }

      setIsSearching(true);
      setSearchError(null);

      AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: trimmed,
        sessionToken: sessionTokenRef.current,
        includedRegionCodes: ['in'],
        locationBias: {
          center: DEFAULT_VIEWPORT_CENTER,
          radius: 50000,
        },
      })
        .then((res) => {
          if (cancelled) return;
          completed = true;
          setSuggestions(res.suggestions ?? []);
          setOpen(true);
          setIsSearching(false);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          completed = true;
          setSuggestions([]);
          setIsSearching(false);
          if (isQuotaError(err)) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
            setSearchError('Search limit reached. Tap directly on the map to place your pin.');
          } else {
            setSearchError('Could not load suggestions. Tap directly on the map to pin your location.');
          }
        });
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      if (!completed) {
        if (lastFetchedKeyRef.current === trimmed) {
          lastFetchedKeyRef.current = null;
        }
        setIsSearching(false);
      }
    };
  }, [placesLib, query]);

  const handleSelectSuggestion = useCallback(
    async (suggestion: AutocompleteSuggestionLike) => {
      const pred = suggestion.placePrediction;
      if (!pred) return;

      setSelecting(true);
      setSearchError(null);
      setOpen(false);
      try {
        const place = pred.toPlace();
        await place.fetchFields({
          fields: ['location', 'formattedAddress'],
        });
        const coords = extractLatLng(place.location);
        if (coords) {
          setQuery(place.formattedAddress || pred.text?.text || '');
          resetSession();
          onSelectCoordinates(coords.lat, coords.lng);
        } else {
          setSearchError('Selected place has no map coordinates. Try tapping directly on the map.');
        }
      } catch (err: unknown) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          setSearchError('Search limit reached. Tap directly on the map to place your pin.');
        } else {
          setSearchError('Could not open that place. Tap directly on the map to pin your location.');
        }
      } finally {
        setSelecting(false);
      }
    },
    [onSelectCoordinates, resetSession]
  );

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <Search className="w-4 h-4 text-stone-400 absolute left-3 pointer-events-none" />
        <input
          type="text"
          value={query}
          disabled={disabled || selecting}
          onFocus={() => {
            if (suggestions.length > 0) setOpen(true);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder="Search your village, mohalla, road, landmark or pincode on Google Maps..."
          className="w-full pl-9 pr-9 py-2.5 text-sm bg-white border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B6B4A]/30 focus:border-[#1B6B4A] text-[#1C1917] placeholder:text-stone-400"
        />
        {(isSearching || selecting) ? (
          <Loader2 className="w-4 h-4 text-[#1B6B4A] animate-spin absolute right-3" />
        ) : query ? (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              resetSession();
            }}
            aria-label="Clear search"
            className="absolute right-2.5 p-0.5 text-stone-400 hover:text-stone-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        ) : null}
      </div>

      {searchError && (
        <p className="mt-1.5 text-xs text-amber-800">{searchError}</p>
      )}

      {open && suggestions.length > 0 && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 top-full mt-1 z-30 bg-white border border-stone-200 rounded-lg shadow-lg max-h-60 overflow-y-auto divide-y divide-stone-100"
        >
          {suggestions.map((suggestion, idx) => {
            const pred = suggestion.placePrediction;
            if (!pred) return null;
            const mainText = pred.mainText?.text || pred.text?.text || 'Location';
            const secondaryText = pred.secondaryText?.text || '';
            return (
              <li key={pred.placeId || `${mainText}-${idx}`}>
                <button
                  type="button"
                  onClick={() => {
                    void handleSelectSuggestion(suggestion);
                  }}
                  className="w-full text-left px-3.5 py-2.5 hover:bg-stone-50 flex items-start gap-2.5 transition-colors cursor-pointer"
                >
                  <MapPin className="w-4 h-4 text-[#7A1C33] shrink-0 mt-0.5" />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-[#1C1917] truncate">
                      {mainText}
                    </span>
                    {secondaryText && (
                      <span className="block text-xs text-stone-500 truncate">
                        {secondaryText}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function InteractiveLocationCanvas({
  detected,
  detecting,
  resolvingAddress,
  onDetectClick,
  onPinMoved,
}: {
  detected: DetectedLocation | null;
  detecting: boolean;
  resolvingAddress: boolean;
  onDetectClick: () => void;
  onPinMoved: (lat: number, lng: number) => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [infoOpen, setInfoOpen] = useState(true);

  useEffect(() => {
    if (detected) {
      setInfoOpen(true);
    }
  }, [detected?.lat, detected?.lng]);

  const handleMapClick = useCallback(
    (ev: MapMouseEvent) => {
      const latLng = ev.detail.latLng;
      if (!latLng) return;
      onPinMoved(latLng.lat, latLng.lng);
    },
    [onPinMoved]
  );

  const handleMarkerDragEnd = useCallback(
    (ev: { latLng?: { lat: () => number; lng: () => number } | null }) => {
      const lat = ev.latLng?.lat();
      const lng = ev.latLng?.lng();
      if (typeof lat === 'number' && typeof lng === 'number') {
        onPinMoved(lat, lng);
      }
    },
    [onPinMoved]
  );

  return (
    <div className="relative w-full h-full">
      <GoogleMap
        defaultCenter={detected ? { lat: detected.lat, lng: detected.lng } : DEFAULT_VIEWPORT_CENTER}
        defaultZoom={detected ? 17 : 12}
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        gestureHandling="greedy"
        mapTypeControl={true}
        zoomControl={true}
        fullscreenControl={true}
        streetViewControl={false}
        onClick={handleMapClick}
        style={{ width: '100%', height: '100%' }}
      >
        <MapCameraSync
          target={detected ? { lat: detected.lat, lng: detected.lng } : null}
          zoom={17}
        />

        {detected && (
          <>
            <AdvancedMarker
              ref={markerRef}
              position={{ lat: detected.lat, lng: detected.lng }}
              draggable={true}
              onDragEnd={handleMarkerDragEnd}
              onClick={() => setInfoOpen(true)}
              title="Your Home Sample Collection Location (drag to adjust)"
            >
              <Pin
                background="#7A1C33"
                borderColor="#5B1224"
                glyphColor="#FFFFFF"
                scale={1.15}
              />
            </AdvancedMarker>

            {infoOpen && marker && (
              <InfoWindow
                anchor={marker}
                maxWidth={270}
                onCloseClick={() => setInfoOpen(false)}
              >
                <div className="text-xs text-[#1C1917] space-y-1 pr-1">
                  <p className="font-semibold text-[#1B6B4A]">
                    {resolvingAddress ? 'Resolving exact address...' : 'Selected Pickup Location'}
                  </p>
                  <p className="text-stone-700 leading-snug">
                    {detected.formattedAddress ||
                      `${detected.lat.toFixed(6)}, ${detected.lng.toFixed(6)}`}
                  </p>
                  <p className="text-[11px] font-mono text-stone-500">
                    {detected.lat.toFixed(5)}, {detected.lng.toFixed(5)}
                  </p>
                </div>
              </InfoWindow>
            )}
          </>
        )}
      </GoogleMap>

      {/* Google Maps-style floating My Location target button */}
      <button
        type="button"
        onClick={onDetectClick}
        disabled={detecting || resolvingAddress}
        title="Detect my current GPS location"
        aria-label="Detect my current GPS location"
        className="absolute right-3 bottom-24 z-10 w-10 h-10 bg-white hover:bg-stone-50 disabled:opacity-70 text-[#1C1917] border border-stone-300 rounded-sm shadow-md flex items-center justify-center cursor-pointer"
      >
        {detecting || resolvingAddress ? (
          <Loader2 className="w-5 h-5 text-[#1B6B4A] animate-spin" />
        ) : (
          <Crosshair className="w-5 h-5 text-[#1B6B4A]" />
        )}
      </button>
    </div>
  );
}

export default function LocationDetectorMap({
  initialLocation = null,
  onLocationDetected,
  heightClass = 'h-[360px]',
  compact = false,
}: LocationDetectorMapProps) {
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  const [detected, setDetected] = useState<DetectedLocation | null>(initialLocation);
  const [detecting, setDetecting] = useState(false);
  const [resolvingAddress, setResolvingAddress] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialLocation) {
      setDetected(initialLocation);
    }
  }, [initialLocation?.lat, initialLocation?.lng, initialLocation?.formattedAddress]);

  const resolveCoordinates = useCallback(
    async (lat: number, lng: number) => {
      setResolvingAddress(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/maps/reverse-geocode?lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(String(lng))}`
        );
        const data = (await res.json().catch(() => ({}))) as {
          formattedAddress?: string;
          street?: string;
          landmark?: string;
          city?: string;
          pincode?: string;
          plusCode?: string;
          quotaExceeded?: boolean;
          error?: string;
        };

        if (res.status === 429 || data.quotaExceeded) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          setError('Location address lookup quota was reached. You can still type your address manually.');
          const fallbackLoc: DetectedLocation = {
            lat,
            lng,
            formattedAddress: `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
            street: '',
            landmark: '',
            city: '',
            pincode: '',
          };
          setDetected(fallbackLoc);
          return;
        }

        const nextLocation: DetectedLocation = {
          lat,
          lng,
          formattedAddress:
            data.formattedAddress || `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
          street: data.street || '',
          landmark: data.landmark || '',
          city: data.city || '',
          pincode: data.pincode || '',
          plusCode: data.plusCode || '',
        };
        setDetected(nextLocation);
        onLocationDetected?.(nextLocation);
      } catch {
        const fallbackLoc: DetectedLocation = {
          lat,
          lng,
          formattedAddress: `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
          street: '',
          landmark: '',
          city: '',
          pincode: '',
        };
        setDetected(fallbackLoc);
        setError('Pinned on map, but could not fetch street name. Please review your address fields.');
      } finally {
        setResolvingAddress(false);
      }
    },
    [onLocationDetected]
  );

  const handleDetectMyLocation = useCallback(() => {
    setError(null);
    if (!navigator.geolocation) {
      setError('Location detection is not supported by this browser. Search your address above or tap directly on the Google Map.');
      return;
    }

    setDetecting(true);

    const onSuccess = (pos: GeolocationPosition) => {
      setDetecting(false);
      void resolveCoordinates(pos.coords.latitude, pos.coords.longitude);
    };

    const onFinalError = (geoErr: GeolocationPositionError) => {
      setDetecting(false);
      if (geoErr.code === geoErr.PERMISSION_DENIED) {
        setError(
          'Browser location permission is turned off. Allow location in your browser address bar, search your street/village above, or tap directly on the Google Map to drop your pin.'
        );
      } else if (geoErr.code === geoErr.TIMEOUT) {
        setError(
          'GPS signal timed out. Please try again, search your area above, or tap directly on the Google Map.'
        );
      } else {
        setError(
          'Unable to detect current GPS location. Search your area above or tap directly on the Google Map to place your pin.'
        );
      }
    };

    navigator.geolocation.getCurrentPosition(
      onSuccess,
      (firstErr) => {
        // Retry once with network/coarse accuracy if high-accuracy GPS timed out or was unavailable
        if (firstErr.code === firstErr.TIMEOUT || firstErr.code === firstErr.POSITION_UNAVAILABLE) {
          navigator.geolocation.getCurrentPosition(onSuccess, onFinalError, {
            enableHighAccuracy: false,
            timeout: 10000,
            maximumAge: 60000,
          });
          return;
        }
        onFinalError(firstErr);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  }, [resolveCoordinates]);

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-[#1C1917] flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-[#1B6B4A] shrink-0" />
            <span>{compact ? 'Pin or Detect Your Location on Google Maps' : 'Detect My Location'}</span>
          </p>
          <p className="text-xs text-stone-600 mt-0.5">
            Click &ldquo;Detect My Location&rdquo;, search your street/village, or tap and drag the pin on Google Maps.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDetectMyLocation}
          disabled={detecting || resolvingAddress}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#1B6B4A] hover:bg-[#145338] disabled:opacity-65 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {detecting || resolvingAddress ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <LocateFixed className="w-4 h-4" />
          )}
          {detecting
            ? 'Detecting GPS...'
            : resolvingAddress
            ? 'Fetching Address...'
            : 'Detect My Location'}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-md"
        >
          {error}
        </div>
      )}

      {apiKey ? (
        <APIProvider apiKey={apiKey} language="en" region="IN" libraries={['marker', 'places']}>
          <div className="space-y-2.5">
            <PlaceSearchOverlay
              onSelectCoordinates={resolveCoordinates}
              disabled={detecting || resolvingAddress}
            />

            <div
              className={`w-full ${heightClass} rounded-xl overflow-hidden border border-stone-300 bg-stone-100 shadow-xs`}
            >
              <InteractiveLocationCanvas
                detected={detected}
                detecting={detecting}
                resolvingAddress={resolvingAddress}
                onDetectClick={handleDetectMyLocation}
                onPinMoved={resolveCoordinates}
              />
            </div>
          </div>
        </APIProvider>
      ) : (
        <div className="p-5 text-sm text-stone-600 bg-stone-50 border border-stone-200 rounded-lg">
          Google Maps key is being initialized. Refresh once Maps setup completes, or enter your address manually below.
        </div>
      )}

      {detected && (
        <div className="p-3.5 bg-white border border-[#1B6B4A]/30 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#1B6B4A]">Detected Google Maps Location</p>
            <p className="text-sm text-[#1C1917] font-medium mt-0.5 break-words">
              {detected.formattedAddress}
            </p>
            <p className="text-[11px] font-mono-tabular text-stone-500 mt-0.5">
              GPS: {detected.lat.toFixed(6)}, {detected.lng.toFixed(6)}
              {detected.plusCode ? ` · Plus Code: ${detected.plusCode}` : ''}
            </p>
          </div>
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
              `${detected.lat},${detected.lng}`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-semibold text-[#7A1C33] hover:underline whitespace-nowrap shrink-0"
          >
            Open in Google Maps
          </a>
        </div>
      )}
    </div>
  );
}
