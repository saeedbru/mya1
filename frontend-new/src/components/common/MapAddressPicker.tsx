import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Box,
  TextField, Button,
  CircularProgress, Typography,
  Popper, List,
  ListItem, ListItemText, ClickAwayListener } from '@mui/material';
import { LocationOn as LocationIcon, ManageSearchRounded as ManageSearchRoundedIcon } from '@mui/icons-material';
import { MapContainer,
  TileLayer, Marker, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { divIcon } from 'leaflet';

interface MapAddressPickerProps {
  value?: { address?: string; latitude?: number; longitude?: number };
  onChange: (value: { address?: string; latitude?: number; longitude?: number }) => void;
  label?: string;
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const GEOCODE_BASE = `${API_BASE_URL}/api/v1/geocoding`;
const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org';
const FETCH_TIMEOUT_MS = 8000;

function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = FETCH_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...init, signal: controller.signal }).finally(() => clearTimeout(timeoutId));
}

const pickerMarkerIcon = divIcon({
  className: 'map-address-picker-marker',
  html: '<div style="width:18px;height:18px;background:#1976d2;border-radius:50%;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,0.4);"></div>',
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

async function safeJson(res: Response) {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    const text = await res.text();
    throw new Error(`Expected JSON but got ${res.status}: ${text.slice(0, 200)}`);
  }
  return res.json();
}

async function reverseGeocode(lat: number, lng: number): Promise<{ address: string; latitude: number; longitude: number }> {
  const email = import.meta.env.VITE_NOMINATIM_EMAIL || '';
  const params = new URLSearchParams({ lat: String(lat), lon: String(lng), format: 'json', addressdetails: '1' });
  if (email) params.set('email', email);

  const proxyUrl = `${GEOCODE_BASE}/reverse?${params.toString()}`;
  const directUrl = `${NOMINATIM_BASE}/reverse?${params.toString()}`;

  let _lastError: any = null;

  try {
    const res = await fetchWithTimeout(proxyUrl, { headers: { Accept: 'application/json' } });
    if (res.ok) {
      const data = await safeJson(res);
      const address = data.display_name || buildAddress(data.address);
      return { address, latitude: lat, longitude: lng };
    }
    _lastError = new Error(`proxy_status_${res.status}`);
  } catch {
    _lastError = new Error('proxy_failed');
  }

  try {
    const res = await fetchWithTimeout(directUrl, {
      headers: {
        Accept: 'application/json',
        ...(email ? { 'User-Agent': `A1-Platform (${email})` } : {}),
      },
    });
    if (res.ok) {
      const data = await safeJson(res);
      const address = data.display_name || buildAddress(data.address);
      return { address, latitude: lat, longitude: lng };
    }
    _lastError = new Error(`direct_status_${res.status}`);
  } catch {
    _lastError = new Error('direct_failed');
  }

  return { address: '', latitude: lat, longitude: lng };
}

async function searchAddress(query: string): Promise<{ address: string; latitude: number; longitude: number } | null> {
  const email = import.meta.env.VITE_NOMINATIM_EMAIL || '';
  const params = new URLSearchParams({ q: query, format: 'json', limit: '5', addressdetails: '1' });
  if (email) params.set('email', email);

  const proxyUrl = `${GEOCODE_BASE}/search?${params.toString()}`;
  const directUrl = `${NOMINATIM_BASE}/search?${params.toString()}`;

  try {
    const res = await fetchWithTimeout(proxyUrl, { headers: { Accept: 'application/json' } });
    if (res.ok) {
      const data = await safeJson(res);
      if (Array.isArray(data) && data[0]) {
        const best = data[0];
        return { address: best.display_name || '', latitude: parseFloat(best.lat), longitude: parseFloat(best.lon) };
      }
    }
  } catch {
    // fallback below
  }

  try {
    const res = await fetchWithTimeout(directUrl, {
      headers: {
        Accept: 'application/json',
        ...(email ? { 'User-Agent': `A1-Platform (${email})` } : {}),
      },
    });
    if (res.ok) {
      const data = await safeJson(res);
      if (Array.isArray(data) && data[0]) {
        const best = data[0];
        return { address: best.display_name || '', latitude: parseFloat(best.lat), longitude: parseFloat(best.lon) };
      }
    }
  } catch {
    // ignore
  }

  return null;
}

function buildAddress(address: any): string {
  if (!address || typeof address !== 'object') return '';
  const parts = [
    address.road || address.house_number || '',
    address.city || address.town || address.village || '',
    address.country || '',
  ];
  return parts.filter(Boolean).join(', ');
}

const MapCenterUpdater: React.FC<{ lat?: number; lng?: number; zoom?: number }> = ({ lat, lng, zoom }) => {
  const map = useMap();

  useEffect(() => {
    if (lat != null && lng != null) {
      map.setView([lat, lng], zoom || 13);
    }
  }, [lat, lng, zoom, map]);

  return null;
};

const MapClickHandler: React.FC<{ onPick: (lat: number, lng: number) => void }> = ({ onPick }) => {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
};

const MapAddressPicker: React.FC<MapAddressPickerProps> = ({
  value,
  onChange,
  label = 'آدرس',
}) => {
  const { t } = useTranslation();
  const [search, setSearch] = useState(value?.address || '');
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<Array<{ display_name: string; lat: string; lon: string }>>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const anchorRef = useRef<HTMLDivElement>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const reverseGeocodeAttemptedRef = useRef(false);

  useEffect(() => {
    setSearch(value?.address ?? '');
  }, [value?.address]);

  useEffect(() => {
    if (!value?.address && value?.latitude != null && value?.longitude != null && !reverseGeocodeAttemptedRef.current) {
      reverseGeocodeAttemptedRef.current = true;
      let cancelled = false;
      const lat = value.latitude;
      const lng = value.longitude;
      reverseGeocode(lat, lng).then(result => {
        if (!cancelled) {
          if (result.address) {
            setSearch(result.address);
            onChange(result);
          } else {
            const fallbackAddress = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
            setSearch(fallbackAddress);
            onChange({ ...result, address: fallbackAddress });
          }
        }
      }).catch(err => {
        if (!cancelled) {
          console.error('Reverse geocode failed', err);
          const fallbackAddress = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
          setSearch(fallbackAddress);
          onChange({ address: fallbackAddress, latitude: lat, longitude: lng });
        }
      });
      return () => {
        cancelled = true;
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onChange is a stable prop callback
  }, [value?.latitude, value?.longitude, value?.address]);

  const fetchSuggestions = async (query: string) => {
    if (!query.trim() || query.length < 3) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    setSearchLoading(true);
    try {
      const result = await searchAddress(query);
      if (result) {
        const suggestion = { display_name: result.address, lat: String(result.latitude), lon: String(result.longitude) };
        setSuggestions([suggestion]);
        setShowSuggestions(true);
      } else {
        setSuggestions([]);
        setShowSuggestions(false);
      }
    } catch (e) {
      console.error('ManageSearchRounded suggestions failed', e);
      setSuggestions([]);
      setShowSuggestions(false);
    } finally {
      setSearchLoading(false);
    }
  };

  const handleSearchInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setSearch(newValue);

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      fetchSuggestions(newValue);
    }, 300);
  };

  const handleSuggestionClick = async (suggestion: { display_name: string; lat: string; lon: string }) => {
    const lat = parseFloat(suggestion.lat);
    const lon = parseFloat(suggestion.lon);
    const address = suggestion.display_name;

    setSearch(address);
    setShowSuggestions(false);
    setSuggestions([]);
    onChange({ address, latitude: lat, longitude: lon });
  };

  const handleSearch = async () => {
    if (!search.trim()) return;
    setShowSuggestions(false);
    setSuggestions([]);
    setLoading(true);
    try {
      const result = await searchAddress(search);
      if (result) {
        setSearch(result.address);
        onChange({ address: result.address, latitude: result.latitude, longitude: result.longitude });
      }
    } catch (e) {
      console.error('ManageSearchRounded failed', e);
    } finally {
      setLoading(false);
    }
  };

  const handlePick = async (lat: number, lng: number) => {
    onChange({ latitude: lat, longitude: lng });
    setLoading(true);
    try {
      const result = await reverseGeocode(lat, lng);
      if (result.address) {
        setSearch(result.address);
        onChange(result);
      }
    } catch (err) {
      console.error('Reverse geocode failed', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box ref={anchorRef}>
      <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
        <Box sx={{ position: 'relative', flex: 1 }}>
          <TextField
            fullWidth
            label={label}
            value={search}
            onChange={handleSearchInputChange}
            onFocus={() => {
              if (suggestions.length > 0) {
                setShowSuggestions(true);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                setShowSuggestions(false);
                setSuggestions([]);
                handleSearch();
              }
            }}
            InputProps={{
              startAdornment: <LocationIcon sx={{ mr: 1, color: 'text.secondary' }} />,
            }}
          />
          {showSuggestions && suggestions.length > 0 && (
            <Popper
              open={showSuggestions}
              anchorEl={anchorRef.current}
              placement="bottom-start"
              style={{ width: anchorRef.current?.offsetWidth, zIndex: 9999 }}
            >
              <ClickAwayListener onClickAway={() => setShowSuggestions(false)}>
                <Box
                  sx={{
                    bgcolor: 'background.paper',
                    border: '1px solid',
                    borderColor: 'grey.300',
                    maxHeight: 300,
                    overflow: 'auto',
                    boxShadow: 2,
                  }}
                >
                  <List dense>
                    {suggestions.map((suggestion, index) => (
                      <ListItem
                        key={index}
                        button
                        onClick={() => handleSuggestionClick(suggestion)}
                        sx={{
                          '&:hover': {
                            bgcolor: 'action.hover',
                          },
                        }}
                      >
                        <ListItemText
                          primary={suggestion.display_name}
                          primaryTypographyProps={{
                            variant: 'body2',
                            noWrap: true,
                          }}
                        />
                      </ListItem>
                    ))}
                  </List>
                </Box>
              </ClickAwayListener>
            </Popper>
          )}
          {searchLoading && (
            <Box sx={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)' }}>
              <CircularProgress size={16} />
            </Box>
          )}
        </Box>
        <Button variant="outlined" onClick={handleSearch} disabled={loading || searchLoading}>
          <ManageSearchRoundedIcon />
        </Button>
      </Box>
      <Box
        sx={{
          height: 300,
          borderRadius: 2,
          overflow: 'hidden',
          border: '1px solid',
          borderColor: 'grey.300',
          cursor: 'pointer',
        }}
      >
        <MapContainer center={[value?.latitude ?? 35.6892, value?.longitude ?? 51.389]} zoom={13} style={{ height: '100%', width: '100%' }}>
          <MapClickHandler onPick={handlePick} />
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          <MapCenterUpdater lat={value?.latitude} lng={value?.longitude} zoom={13} />
          {value?.latitude && value?.longitude && (
            <Marker
              position={[value.latitude, value.longitude]}
              icon={pickerMarkerIcon}
              draggable
              eventHandlers={{
                dragend: (e: any) => {
                  const { lat, lng } = e.target.getLatLng();
                  handlePick(lat, lng);
                },
              }}
            />
          )}
        </MapContainer>
      </Box>
      {loading && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }}>
          <CircularProgress size={16} />
          <Typography variant="caption">{t('map_looking_up_address') || 'در حال جستجوی آدرس...'}</Typography>
        </Box>
      )}
    </Box>
  );
};

export default MapAddressPicker;
