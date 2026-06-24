import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
import PropTypes from "prop-types";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Configure default marker icon
const DefaultIcon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});
L.Marker.prototype.options.icon = DefaultIcon;

export default function MapAddressPicker({
  center,
  value,
  address,
  onChange,
  height = 360,
  readOnly = false,
  draggable = true,
  showSearch = false,
  showAddressField = true,
  showStructuredFields = false,
  structuredAddress,
  defaultZoom = 13,
  countryCodes, // optional for geocoding bias, e.g., "ir"
  language = "en", // language for geocoding results and tile labels where possible
  markerLabel,
  rtl,
  manualGeocoding = false, // if true, shows "Update Location" button instead of auto-geocoding
}) {
  const mapRef = useRef(null);
  const mapEl = useRef(null);
  const [sAddr, setSAddr] = useState(() => {
    const s = structuredAddress || {};
    return {
      country: s.country || "",
      city: s.city || "",
      addressLine: s.addressLine || "",
    };
  });
  const markerRef = useRef(null);
  const labelMarkerRef = useRef(null);
  const [addr, setAddr] = useState(address ?? "");
  const [addrManuallyEdited, setAddrManuallyEdited] = useState(false);
  const addrEditedRef = useRef(false);
  const sAddrOriginRef = useRef(null); // 'user' | 'geo' | null
  const sAddrDebounceRef = useRef(null);
  const geocodedOnceRef = useRef(false);
  // Track last reverse-geocode request to avoid race conditions
  const reverseReqId = useRef(0);
  const addrRef = useRef(null);
  const addrValueRef = useRef(address ?? "");
  const onChangeRef = useRef(onChange);
  const isValidPoint = (p) => {
    if (!p) return false;
    const { lat, lng } = p;
    if (lat === null || lat === undefined) return false;
    if (lng === null || lng === undefined) return false;
    const nlat = Number(lat);
    const nlng = Number(lng);
    return Number.isFinite(nlat) && Number.isFinite(nlng);
  };
  const normalizePoint = useCallback((p) =>
    isValidPoint(p) ? { lat: Number(p.lat), lng: Number(p.lng) } : null, []);
  const [point, setPoint] = useState(normalizePoint(value));
  const [searchQ, setSearchQ] = useState("");
  const [searching, setSearching] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [userIsEditingAddress, setUserIsEditingAddress] = useState(false);
  const [mapInteractionEnabled, setMapInteractionEnabled] = useState(!readOnly);
  // Determine primary language and RTL based on app language, not keyboard
  const langPrimary = useMemo(() => {
    const first = (language || "").split(",")[0]?.trim();
    return first || "en";
  }, [language]);
  const isRtl = useMemo(() => {
    if (typeof rtl === "boolean") return rtl;
    const rtlLangs = ["fa", "ar", "he", "ur", "ps"];
    const code = (langPrimary || "").toLowerCase();
    return rtlLangs.includes(code);
  }, [rtl, langPrimary]);

  // Build a structured address focused on street-level details
  const computeStructuredFromNominatim = useCallback(
    (addrObj, displayName, p) => {
      const country = String(addrObj?.country || "").trim();
      const cityCandidate =
        addrObj?.city ||
        addrObj?.town ||
        addrObj?.village ||
        addrObj?.hamlet ||
        addrObj?.county ||
        addrObj?.state ||
        "";
      const city = String(cityCandidate || "").trim();
      const house = String(addrObj?.house_number || "").trim();
      const roadLike =
        addrObj?.road ||
        addrObj?.pedestrian ||
        addrObj?.residential ||
        addrObj?.footway ||
        addrObj?.path ||
        addrObj?.cycleway ||
        addrObj?.street ||
        "";
      const roadStr = String(roadLike || "").trim();
      const postcode = String(addrObj?.postcode || "").trim();
      let addressLine = "";
      if (roadStr && house) addressLine = `${roadStr} ${house}`;
      else if (roadStr) addressLine = roadStr;
      else if (house) addressLine = house;
      if (!addressLine) {
        // last resort: use displayName or lat,lng
        addressLine = String(displayName || "").trim() ||
          (p && Number.isFinite(p.lat) && Number.isFinite(p.lng)
            ? `${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}`
            : "");
      }
      // Don't include postcode in addressLine
      return { country, city, addressLine };
    },
    []
  );

  useEffect(() => {
    setAddr(address ?? "");
    // allow re-geocoding if address changes in read-only mode
    geocodedOnceRef.current = false;
    addrValueRef.current = address ?? "";
  }, [address]);
  useEffect(() => {
    // Don't update structured fields while user is editing in manual mode
    if (manualGeocoding && userIsEditingAddress) return;

    const s = structuredAddress || {};
    setSAddr({
      country: s.country || "",
      city: s.city || "",
      addressLine: s.addressLine || "",
    });
  }, [structuredAddress, manualGeocoding, userIsEditingAddress]);
  useEffect(() => {
    addrEditedRef.current = addrManuallyEdited;
  }, [addrManuallyEdited]);
  useEffect(() => setPoint(normalizePoint(value)), [value, normalizePoint]);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);
  useEffect(() => {
    addrValueRef.current = addr;
  }, [addr]);

  // Update mapInteractionEnabled when readOnly prop changes
  useEffect(() => {
    setMapInteractionEnabled(!readOnly);
  }, [readOnly]);

  // Update map interaction settings when mapInteractionEnabled changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (mapInteractionEnabled) {
      map.scrollWheelZoom.enable();
      map.doubleClickZoom.enable();
      map.touchZoom.enable();
      map.boxZoom.enable();
      map.keyboard.enable();
      map.dragging.enable();
    } else {
      map.scrollWheelZoom.disable();
      map.doubleClickZoom.disable();
      map.touchZoom.disable();
      map.boxZoom.disable();
      map.keyboard.disable();
      map.dragging.disable();
    }
  }, [mapInteractionEnabled]);

  // Auto-resize address textarea to fit content
  useEffect(() => {
    const el = addrRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [addr]);

  const currentCenter = useMemo(() => {
    if (isValidPoint(point)) return { lat: Number(point.lat), lng: Number(point.lng) };
    if (isValidPoint(center)) return { lat: Number(center.lat), lng: Number(center.lng) };
    return { lat: 35.6892, lng: 51.389 }; // Tehran default
  }, [point, center]);

  // Small helper to escape HTML for label content
  const escapeHtml = useCallback((str) => {
    const s = String(str ?? "");
    return s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }, []);

  // Create or update the label marker positioned above the main marker
  const upsertLabelMarker = useCallback((map, lat, lng) => {
    if (!map) return;
    if (markerLabel && (markerLabel + "").trim()) {
      const html = `<div dir="${isRtl ? "rtl" : "ltr"}" lang="${langPrimary}" style="transform: translate(-50%, calc(-100% - 6px)); white-space:nowrap; pointer-events:none; color:#111;">${escapeHtml(markerLabel)}\u200b</div>`;
      const icon = L.divIcon({
        className: "",
        html,
        iconSize: null,
        iconAnchor: [36, 36], // top-left at anchorpoint; transform centers text over marker
      });
      if (!labelMarkerRef.current) {
        labelMarkerRef.current = L.marker([Number(lat), Number(lng)], {
          interactive: false,
          keyboard: false,
          icon,
          zIndexOffset: 1000,
        }).addTo(map);
      } else {
        labelMarkerRef.current.setIcon(icon);
        labelMarkerRef.current.setLatLng([Number(lat), Number(lng)]);
      }
    } else if (labelMarkerRef.current) {
      try {
        map.removeLayer(labelMarkerRef.current);
      } catch (_) { }
      labelMarkerRef.current = null;
    }
  }, [isRtl, langPrimary, markerLabel, escapeHtml]);

  // Reverse geocode helper: get a human-readable address for a lat/lng
  const reverseGeocode = useCallback(async (p, bypassManualCheck = false) => {
    if (!p || !Number.isFinite(p.lat) || !Number.isFinite(p.lng)) return;
    // In manual geocoding mode, don't reverse geocode unless explicitly bypassed (user dragged marker)
    if (manualGeocoding && userIsEditingAddress && !bypassManualCheck) return;
    try {
      const id = ++reverseReqId.current;
      const cc = countryCodes ? `&countrycodes=${encodeURIComponent(countryCodes)}` : "";
      const lang = language ? `&accept-language=${encodeURIComponent(language)}` : "";
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1${cc}${lang}&lat=${encodeURIComponent(
        p.lat
      )}&lon=${encodeURIComponent(p.lng)}&zoom=16`;
      const res = await fetch(url, { headers: { Accept: "application/json", "Accept-Language": language || "en" } });
      if (!res.ok) return;
      const data = await res.json();
      // Ensure latest request wins
      if (id !== reverseReqId.current) return;
      const line = (data?.display_name || "").trim();
      const addrObj = data?.address || {};
      const structuredAddress = computeStructuredFromNominatim(addrObj, line, p);

      if (manualGeocoding && !bypassManualCheck) {
        // In manual geocoding mode, only update structured fields, don't change the address text
        sAddrOriginRef.current = "geo";
        setSAddr({
          country: structuredAddress.country || "",
          city: structuredAddress.city || "",
          addressLine: structuredAddress.addressLine || "",
        });
        onChangeRef.current?.({ location: p, address: addrValueRef.current, structuredAddress });
      } else if (manualGeocoding && bypassManualCheck) {
        // User dragged marker in manual mode - only update country/city, keep addressLine unchanged
        const currentSAddr = sAddr;
        const updatedSAddr = {
          country: structuredAddress.country || "",
          city: structuredAddress.city || "",
          addressLine: currentSAddr.addressLine || "", // Keep current addressLine
        };
        sAddrOriginRef.current = "geo";
        setSAddr(updatedSAddr);
        onChangeRef.current?.({ location: p, address: addrValueRef.current, structuredAddress: updatedSAddr });
      } else if (addrEditedRef.current) {
        // Respect manual edits to the textarea: do not overwrite address text,
        // but DO update structured fields so the three inputs reflect the marker.
        sAddrOriginRef.current = "geo";
        setSAddr({
          country: structuredAddress.country || "",
          city: structuredAddress.city || "",
          addressLine: structuredAddress.addressLine || "",
        });
        onChangeRef.current?.({ location: p, address: addrValueRef.current, structuredAddress });
      } else if (structuredAddress?.addressLine) {
        setAddr(structuredAddress.addressLine);
        sAddrOriginRef.current = "geo";
        setSAddr({
          country: structuredAddress.country || "",
          city: structuredAddress.city || "",
          addressLine: structuredAddress.addressLine || "",
        });
        onChangeRef.current?.({ location: p, address: structuredAddress.addressLine, structuredAddress });
      } else if (!addrValueRef.current) {
        const fallback = `${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}`;
        setAddr(fallback);
        onChangeRef.current?.({ location: p, address: fallback, structuredAddress: { ...structuredAddress, addressLine: fallback } });
      } // else: keep current address text
    } catch (_) {
      // ignore network errors silently
    }
  }, [countryCodes, language, computeStructuredFromNominatim, manualGeocoding, userIsEditingAddress]);

  // Compose a simple address string from structured fields
  const composeAddressFromStructured = useCallback((s) => {
    const parts = [];
    const line = String(s?.addressLine || "").trim();
    const city = String(s?.city || "").trim();
    const country = String(s?.country || "").trim();
    if (line) parts.push(line);
    if (city) parts.push(city);
    if (country) parts.push(country);
    return parts.join(", ");
  }, []);

  // Forward geocode based on structured fields (user edits)
  const forwardGeocodeFromStructured = useCallback(async (s) => {
    const q = composeAddressFromStructured(s).trim();
    if (!q) return;
    try {
      const cc = countryCodes ? `&countrycodes=${encodeURIComponent(countryCodes)}` : "";
      const lang = language ? `&accept-language=${encodeURIComponent(language)}` : "";
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=1${cc}${lang}&q=${encodeURIComponent(q)}`;
      const res = await fetch(url, { headers: { Accept: "application/json", "Accept-Language": language || "en" } });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        const top = data[0];
        const p = { lat: Number(top.lat), lng: Number(top.lon) };
        if (Number.isFinite(p.lat) && Number.isFinite(p.lng)) {
          // Move map/marker
          const map = mapRef.current;
          if (map) {
            try { map.setView([p.lat, p.lng], map.getZoom() || defaultZoom); setTimeout(() => map.invalidateSize(false), 0); } catch (_) { }
          }
          setPoint(p);
          // Ensure marker exists and update label position
          if (!markerRef.current && mapRef.current) {
            markerRef.current = L.marker([p.lat, p.lng], { draggable: draggable && !readOnly }).addTo(mapRef.current);
          } else if (markerRef.current) {
            markerRef.current.setLatLng([p.lat, p.lng]);
          }
          if (mapRef.current) upsertLabelMarker(mapRef.current, p.lat, p.lng);
          // Update main address text from structured input (authoritative)
          const nextAddr = composeAddressFromStructured(s);
          setAddr(nextAddr);
          addrValueRef.current = nextAddr;
          setAddrManuallyEdited(true);
          onChangeRef.current?.({ location: p, address: nextAddr, structuredAddress: s });
        }
      }
    } catch (_) {
      // ignore
    }
  }, [composeAddressFromStructured, countryCodes, language, defaultZoom, draggable, readOnly, upsertLabelMarker]);

  // Init map once
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!mapEl.current || mapRef.current) return;
    // If element has no size yet (display:none or not attached), delay init
    const rect = mapEl.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
      const id = setTimeout(() => {
        if (!mapRef.current) {
          try {
            const m = L.map(mapEl.current, {
              zoomAnimation: false,
              fadeAnimation: false,
              inertia: false,
              preferCanvas: false,
              scrollWheelZoom: mapInteractionEnabled,
              doubleClickZoom: mapInteractionEnabled,
              touchZoom: mapInteractionEnabled,
              boxZoom: mapInteractionEnabled,
              keyboard: mapInteractionEnabled,
              dragging: mapInteractionEnabled,
            }).setView([
              Number(currentCenter.lat),
              Number(currentCenter.lng),
            ], defaultZoom);
            mapRef.current = m;
            L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
              attribution:
                '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
              subdomains: "abcd",
              maxZoom: 20,
            }).addTo(m);
            setTimeout(() => m.invalidateSize(false), 0);
            // Attach click handler (mirrors main init path)
            m.on("click", (e) => {
              if (readOnly) return;
              const p = { lat: e.latlng.lat, lng: e.latlng.lng };
              setPoint(p);
              onChangeRef.current?.({ location: p, address: addrValueRef.current });
              setUserIsEditingAddress(false);
              reverseGeocode(p, true);
              if (!markerRef.current) {
                markerRef.current = L.marker([Number(p.lat), Number(p.lng)], {
                  draggable: draggable && !readOnly,
                }).addTo(m);
                upsertLabelMarker(m, Number(p.lat), Number(p.lng));
                if (draggable && !readOnly) {
                  markerRef.current.on("dragend", () => {
                    const ll = markerRef.current.getLatLng();
                    const np = { lat: ll.lat, lng: ll.lng };
                    setPoint(np);
                    onChangeRef.current?.({ location: np, address: addrValueRef.current });
                    setUserIsEditingAddress(false);
                    reverseGeocode(np, true);
                    upsertLabelMarker(m, Number(np.lat), Number(np.lng));
                  });
                }
              } else {
                markerRef.current.setLatLng([Number(p.lat), Number(p.lng)]);
                upsertLabelMarker(m, Number(p.lat), Number(p.lng));
              }
            });
          } catch (_) { }
        }
      }, 0);
      return () => clearTimeout(id);
    }
    // Disable zoom animation to avoid transitionend races in StrictMode
    const map = L.map(mapEl.current, {
      zoomAnimation: false,
      fadeAnimation: false,
      inertia: false,
      preferCanvas: false,
      scrollWheelZoom: mapInteractionEnabled,
      doubleClickZoom: mapInteractionEnabled,
      touchZoom: mapInteractionEnabled,
      boxZoom: mapInteractionEnabled,
      keyboard: mapInteractionEnabled,
      dragging: mapInteractionEnabled,
    }).setView([
      Number(currentCenter.lat),
      Number(currentCenter.lng),
    ], defaultZoom);
    mapRef.current = map;
    // Use CartoDB Positron which uses Latin/English labels
    L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
      subdomains: "abcd",
      maxZoom: 20,
    }).addTo(map);
    // Ensure proper sizing when inside flex containers
    try {
      // wait for next tick to ensure element has computed size
      setTimeout(() => {
        if (mapRef.current) mapRef.current.invalidateSize(false);
      }, 0);
    } catch (_) { }
    map.on("click", (e) => {
      if (readOnly) return;
      const p = { lat: e.latlng.lat, lng: e.latlng.lng };
      setPoint(p);
      // Immediately propagate new location, then try to reverse-geocode address
      onChangeRef.current?.({ location: p, address: addrValueRef.current });
      // User clicked map, so allow reverse geocoding
      setUserIsEditingAddress(false);
      reverseGeocode(p, true);
      // update marker
      if (!markerRef.current) {
        markerRef.current = L.marker([Number(p.lat), Number(p.lng)], {
          draggable: draggable && !readOnly,
        }).addTo(map);
        // place/update label above
        upsertLabelMarker(map, Number(p.lat), Number(p.lng));
        if (draggable && !readOnly) {
          markerRef.current.on("dragend", () => {
            const ll = markerRef.current.getLatLng();
            const np = { lat: ll.lat, lng: ll.lng };
            setPoint(np);
            onChangeRef.current?.({ location: np, address: addrValueRef.current });
            // User dragged marker, so allow reverse geocoding
            setUserIsEditingAddress(false);
            reverseGeocode(np, true);
            upsertLabelMarker(map, Number(np.lat), Number(np.lng));
          });
        }
      } else {
        markerRef.current.setLatLng([Number(p.lat), Number(p.lng)]);
        upsertLabelMarker(map, Number(p.lat), Number(p.lng));
      }
    });
    return () => {
      map.off();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      labelMarkerRef.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // When currentCenter changes before init or later, try to recenter
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    try {
      map.setView([
        Number(currentCenter.lat),
        Number(currentCenter.lng),
      ], map.getZoom());
      // adjust size when center changes due to layout
      setTimeout(() => {
        if (mapRef.current) mapRef.current.invalidateSize(false);
      }, 0);
    } catch (_) { }
  }, [currentCenter]);
  // When point updates (externally), move/create marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !point) return;
    if (!isValidPoint(point)) return;
    if (!markerRef.current) {
      markerRef.current = L.marker([Number(point.lat), Number(point.lng)], {
        draggable: draggable && !readOnly,
      }).addTo(map);
      upsertLabelMarker(map, Number(point.lat), Number(point.lng));
      // Ensure label follows marker and changes propagate when dragging existing marker
      // Clear any prior handlers (defensive) then attach fresh ones when draggable
      try { markerRef.current.off("drag"); markerRef.current.off("dragend"); } catch (_) { }
      if (draggable && !readOnly) {
        markerRef.current.on("drag", () => {
          const ll = markerRef.current.getLatLng();
          upsertLabelMarker(map, Number(ll.lat), Number(ll.lng));
        });
        markerRef.current.on("dragend", () => {
          const ll = markerRef.current.getLatLng();
          const np = { lat: ll.lat, lng: ll.lng };
          setPoint(np);
          onChangeRef.current?.({ location: np, address: addrValueRef.current });
          reverseGeocode(np);
          upsertLabelMarker(map, Number(np.lat), Number(np.lng));
        });
      }
    } else {
      markerRef.current.setLatLng([Number(point.lat), Number(point.lng)]);
      upsertLabelMarker(map, Number(point.lat), Number(point.lng));
      // Rebind drag handlers whenever draggability/readOnly may have changed,
      // and keep label in sync while dragging
      try { markerRef.current.off("drag"); markerRef.current.off("dragend"); } catch (_) { }
      if (draggable && !readOnly) {
        markerRef.current.dragging && markerRef.current.dragging.enable();
        markerRef.current.on("drag", () => {
          const ll = markerRef.current.getLatLng();
          upsertLabelMarker(map, Number(ll.lat), Number(ll.lng));
        });
        markerRef.current.on("dragend", () => {
          const ll = markerRef.current.getLatLng();
          const np = { lat: ll.lat, lng: ll.lng };
          setPoint(np);
          onChangeRef.current?.({ location: np, address: addrValueRef.current });
          reverseGeocode(np);
          upsertLabelMarker(map, Number(np.lat), Number(np.lng));
        });
      } else {
        markerRef.current.dragging && markerRef.current.dragging.disable();
      }
    }
  }, [point, draggable, readOnly, upsertLabelMarker, reverseGeocode]);

  // In read-only: if no coords but we do have an address, attempt a one-time geocode
  useEffect(() => {
    const map = mapRef.current;
    if (!readOnly || !map) return;
    const hasValidPoint = isValidPoint(point);
    const q = (addr || "").trim();
    if (hasValidPoint || !q || geocodedOnceRef.current) return;
    (async () => {
      try {
        geocodedOnceRef.current = true;
        const cc = countryCodes ? `&countrycodes=${encodeURIComponent(countryCodes)}` : "";
        const lang = language ? `&accept-language=${encodeURIComponent(language)}` : "";
        const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1${cc}${lang}&q=${encodeURIComponent(q)}`;
        const res = await fetch(url, {
          headers: { Accept: "application/json", "Accept-Language": language || "en" },
        });
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          const top = data[0];
          const p = { lat: Number(top.lat), lng: Number(top.lon) };
          if (Number.isFinite(p.lat) && Number.isFinite(p.lng)) {
            setPoint(p); // internal state only; do not fire onChange in read-only
            if (!markerRef.current) {
              markerRef.current = L.marker([p.lat, p.lng], { draggable: false }).addTo(map);
              upsertLabelMarker(map, p.lat, p.lng);
            } else {
              markerRef.current.setLatLng([p.lat, p.lng]);
              markerRef.current.dragging && markerRef.current.dragging.disable();
              upsertLabelMarker(map, p.lat, p.lng);
            }
            try {
              map.setView([p.lat, p.lng], map.getZoom() || defaultZoom);
              setTimeout(() => map.invalidateSize(false), 0);
            } catch (_) { }
          }
        }
      } catch (_) {
        // ignore network errors
      }
    })();
  }, [readOnly, addr, point, countryCodes, language, defaultZoom, upsertLabelMarker]);

  // Keep label content in sync with markerLabel prop
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !markerRef.current) return;
    const ll = markerRef.current.getLatLng();
    upsertLabelMarker(map, ll.lat, ll.lng);
  }, [markerLabel, upsertLabelMarker]);

  // Re-fetch reverse geocode when language changes (read-only view) so the displayed
  // address adapts to the new locale; do not call onChange to avoid persisting.
  useEffect(() => {
    if (!readOnly) return;
    if (!isValidPoint(point)) return;
    const fetchAddr = async () => {
      try {
        const cc = countryCodes ? `&countrycodes=${encodeURIComponent(countryCodes)}` : "";
        const lang = language ? `&accept-language=${encodeURIComponent(language)}` : "";
        const url = `https://nominatim.openstreetmap.org/reverse?format=json${cc}${lang}&lat=${encodeURIComponent(
          point.lat
        )}&lon=${encodeURIComponent(point.lng)}&zoom=16&addressdetails=0`;
        const res = await fetch(url, { headers: { Accept: "application/json", "Accept-Language": language || "en" } });
        if (!res.ok) return;
        const data = await res.json();
        const line = data?.display_name?.trim();
        if (line) setAddr(line);
      } catch (_) { }
    };
    fetchAddr();
  }, [language, readOnly, point, countryCodes]);

  // Rebuild label when direction/language toggles
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !markerRef.current) return;
    const ll = markerRef.current.getLatLng();
    upsertLabelMarker(map, ll.lat, ll.lng);
  }, [langPrimary, isRtl, upsertLabelMarker]);

  // Debounced forward geocoding when user edits structured fields (only if not manual mode)
  useEffect(() => {
    if (!showStructuredFields || readOnly || manualGeocoding) return;
    if (sAddrOriginRef.current !== "user") return;
    // debounce to avoid excessive requests while typing
    if (sAddrDebounceRef.current) clearTimeout(sAddrDebounceRef.current);
    sAddrDebounceRef.current = setTimeout(() => {
      // Reset origin so subsequent internal updates don't re-trigger
      sAddrDebounceRef.current = null;
      const snap = { ...sAddr };
      // Only run forward geocode for meaningful input
      const hasAny = (snap.country || snap.city || snap.addressLine || "").trim();
      if (hasAny) forwardGeocodeFromStructured(snap);
      // Keep origin at 'user' until forward geocode finishes; the geocode itself doesn't change sAddr
    }, 600);
    return () => {
      if (sAddrDebounceRef.current) {
        clearTimeout(sAddrDebounceRef.current);
        sAddrDebounceRef.current = null;
      }
    };
  }, [sAddr, showStructuredFields, readOnly, manualGeocoding, forwardGeocodeFromStructured]);

  const handleAddrChange = (e) => {
    const val = e.target.value;
    setAddr(val);
    setAddrManuallyEdited(true);
    onChange?.({ location: point, address: val });
  };

  // Manual geocoding function for the "Update Location" button
  const doManualGeocode = async () => {
    const snap = { ...sAddr };
    const hasAny = (snap.country || snap.city || snap.addressLine || "").trim();
    if (!hasAny) return;

    setGeocoding(true);
    try {
      // Compose query from current field values
      const q = composeAddressFromStructured(snap).trim();
      if (!q) return;

      const cc = countryCodes ? `&countrycodes=${encodeURIComponent(countryCodes)}` : "";
      const lang = language ? `&accept-language=${encodeURIComponent(language)}` : "";
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=1${cc}${lang}&q=${encodeURIComponent(q)}`;
      const res = await fetch(url, { headers: { Accept: "application/json", "Accept-Language": language || "en" } });

      if (!res.ok) return;
      const data = await res.json();

      if (Array.isArray(data) && data.length > 0) {
        const top = data[0];
        const p = { lat: Number(top.lat), lng: Number(top.lon) };

        if (Number.isFinite(p.lat) && Number.isFinite(p.lng)) {
          // Move map/marker to new location
          const map = mapRef.current;
          if (map) {
            try {
              map.setView([p.lat, p.lng], map.getZoom() || defaultZoom);
              setTimeout(() => map.invalidateSize(false), 0);
            } catch (_) { }
          }

          setPoint(p);

          // Update or create marker
          if (!markerRef.current && mapRef.current) {
            markerRef.current = L.marker([p.lat, p.lng], { draggable: draggable && !readOnly }).addTo(mapRef.current);
          } else if (markerRef.current) {
            markerRef.current.setLatLng([p.lat, p.lng]);
          }

          if (mapRef.current) upsertLabelMarker(mapRef.current, p.lat, p.lng);

          // Perform reverse geocoding to update fields with new location data
          try {
            const reverseUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&lat=${encodeURIComponent(p.lat)}&lon=${encodeURIComponent(p.lng)}&zoom=16`;
            const cc = countryCodes ? `&countrycodes=${encodeURIComponent(countryCodes)}` : "";
            const lang = language ? `&accept-language=${encodeURIComponent(language)}` : "";
            const reverseRes = await fetch(reverseUrl + cc + lang, {
              headers: { Accept: "application/json", "Accept-Language": language || "en" }
            });

            if (reverseRes.ok) {
              const reverseData = await reverseRes.json();
              const addrObj = reverseData?.address || {};
              const structuredAddress = computeStructuredFromNominatim(addrObj, reverseData?.display_name || "", p);

              // Update internal state
              sAddrOriginRef.current = "geo";
              setSAddr({
                country: structuredAddress.country || "",
                city: structuredAddress.city || "",
                addressLine: structuredAddress.addressLine || "", // Only street info, no city/country
              });

              // Update address text field to match addressLine only
              const newAddressText = structuredAddress.addressLine || "";
              setAddr(newAddressText);
              addrValueRef.current = newAddressText;

              // Notify parent with updated data
              onChangeRef.current?.({
                location: p,
                address: newAddressText,
                structuredAddress: {
                  country: structuredAddress.country || "",
                  city: structuredAddress.city || "",
                  addressLine: structuredAddress.addressLine || "",
                }
              });
            } else {
              // Fallback if reverse geocoding fails
              onChangeRef.current?.({
                location: p,
                address: ""
              });
            }
          } catch (reverseError) {
            console.error("Reverse geocoding in manual update failed:", reverseError);
            // Fallback if reverse geocoding fails
            onChangeRef.current?.({
              location: p,
              address: ""
            });
          }
        }
      }
    } catch (error) {
      console.error("Manual geocoding failed:", error);
    } finally {
      setGeocoding(false);
      // Keep userIsEditingAddress true to prevent reverse geocoding from overwriting manual fields
    }
  };

  const doSearch = async () => {
    const q = searchQ.trim();
    if (!q) return;
    try {
      setSearching(true);
      const cc = countryCodes ? `&countrycodes=${encodeURIComponent(countryCodes)}` : "";
      const lang = language ? `&accept-language=${encodeURIComponent(language)}` : "";
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=1${cc}${lang}&q=${encodeURIComponent(q)}`;
      const res = await fetch(url, {
        headers: { "Accept": "application/json", "Accept-Language": language || "en" },
      });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        const top = data[0];
        const p = { lat: Number(top.lat), lng: Number(top.lon) };
        if (Number.isFinite(p.lat) && Number.isFinite(p.lng)) {
          mapRef.current?.setView([p.lat, p.lng], defaultZoom);
          setPoint(p);
          // Always set the address from search result so description matches location
          const display = (top.display_name || "").trim();
          const tAddr = top.address || {};
          const structuredAddress = computeStructuredFromNominatim(tAddr, display, p);
          setSAddr({
            country: structuredAddress.country || "",
            city: structuredAddress.city || "",
            addressLine: structuredAddress.addressLine || "",
          });
          const nextAddr = structuredAddress.addressLine || addrValueRef.current || `${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}`;
          setAddr(nextAddr);
          setAddrManuallyEdited(false); // result came from search, allow future reverse-geocode updates until user edits
          onChangeRef.current?.({ location: p, address: nextAddr, structuredAddress });
          if (!markerRef.current) {
            markerRef.current = L.marker([p.lat, p.lng], { draggable: draggable && !readOnly }).addTo(mapRef.current);
          } else {
            markerRef.current.setLatLng([p.lat, p.lng]);
          }
          // update label position/content as well
          upsertLabelMarker(mapRef.current, p.lat, p.lng);
        }
      }
    } catch (_) {
      // ignore network errors silently
    } finally {
      setSearching(false);
    }
  };

  return (
    <div>
      {showSearch && (
        <div
          style={{
            marginBottom: showAddressField ? 8 : 0,
            display: "flex",
            gap: 8,
            // When there's no address field above the map, round the top corners like the map's bottom
            borderRadius: showAddressField ? undefined : "16px 16px 0 0",
            overflow: showAddressField ? undefined : "hidden",
          }}
        >
          <input
            type="text"
            placeholder={isRtl ? "جستجوی مکان (مثلاً تهران، ایران)" : "Search place (e.g., Tehran, Iran)"}
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") doSearch();
            }}
            dir={isRtl ? "rtl" : "ltr"}
            lang={langPrimary}
            style={{ flex: 1, padding: 8, textAlign: isRtl ? "right" : "left" }}
          />
          <button type="button" onClick={doSearch} disabled={searching}>
            {searching ? (isRtl ? "در حال جستجو..." : "Searching...") : (isRtl ? "جستجو" : "Search")}
          </button>
        </div>
      )}
      {showStructuredFields && (
        <form autoComplete="off" onSubmit={(e) => e.preventDefault()}>
          <div
            style={{
              borderRadius: "16px 16px 0 0",
              background: "#1f2830",
              border: "1px solid #38434c",
              padding: 8,
              marginBottom: 0,
            }}
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 8,
                marginBottom: 8,
              }}
            >
              <input
                type="text"
                name="location_country_field"
                placeholder={isRtl ? "کشور" : "Country"}
                value={sAddr.country}
                dir={isRtl ? "rtl" : "ltr"}
                lang={langPrimary}
                autoComplete="new-password"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck="false"
                data-lpignore="true"
                disabled={readOnly && !manualGeocoding}
                onChange={(e) => {
                  const next = { ...sAddr, country: e.target.value };
                  sAddrOriginRef.current = "user";
                  setSAddr(next);
                  setAddrManuallyEdited(true);
                  if (manualGeocoding) setUserIsEditingAddress(true);
                  onChangeRef.current?.({ location: point, address: addrValueRef.current, structuredAddress: next });
                }}
                style={{
                  background: "#1f2830",
                  border: "1px solid #38434c",
                  color: "#e0e6ee",
                  borderRadius: 6,
                  fontSize: 12,
                  padding: "6px 8px",
                  textAlign: isRtl ? "right" : "left",
                }}
              />
              <input
                type="text"
                name="location_city_field"
                placeholder={isRtl ? "شهر" : "City"}
                value={sAddr.city}
                dir={isRtl ? "rtl" : "ltr"}
                lang={langPrimary}
                autoComplete="new-password"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck="false"
                data-lpignore="true"
                disabled={readOnly && !manualGeocoding}
                onChange={(e) => {
                  const next = { ...sAddr, city: e.target.value };
                  sAddrOriginRef.current = "user";
                  setSAddr(next);
                  setAddrManuallyEdited(true);
                  if (manualGeocoding) setUserIsEditingAddress(true);
                  onChangeRef.current?.({ location: point, address: addrValueRef.current, structuredAddress: next });
                }}
                style={{
                  background: "#1f2830",
                  border: "1px solid #38434c",
                  color: "#e0e6ee",
                  borderRadius: 6,
                  fontSize: 12,
                  padding: "6px 8px",
                  textAlign: isRtl ? "right" : "left",
                }}
              />
            </div>
            <input
              type="text"
              name="location_address_field"
              placeholder={isRtl ? "نشانی (خیابان/پلاک/کدپستی)" : "Address line"}
              value={sAddr.addressLine}
              dir={isRtl ? "rtl" : "ltr"}
              lang={langPrimary}
              autoComplete="new-password"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck="false"
              data-lpignore="true"
              data-form-type="other"
              disabled={readOnly && !manualGeocoding}
              onChange={(e) => {
                const next = { ...sAddr, addressLine: e.target.value };
                sAddrOriginRef.current = "user";
                setSAddr(next);
                const addressValue = e.target.value;
                setAddr(addressValue);
                addrValueRef.current = addressValue;
                setAddrManuallyEdited(true);
                if (manualGeocoding) setUserIsEditingAddress(true);
                onChangeRef.current?.({ location: point, address: addressValue, structuredAddress: next });
              }}
              style={{
                background: "#1f2830",
                border: "1px solid #38434c",
                color: "#e0e6ee",
                borderRadius: 6,
                fontSize: 12,
                padding: "6px 8px",
                width: "100%",
                textAlign: isRtl ? "right" : "left",
              }}
            />
            {manualGeocoding && !readOnly && (
              <div style={{ marginTop: "8px" }}>
                <button
                  type="button"
                  onClick={doManualGeocode}
                  disabled={geocoding}
                  style={{
                    backgroundColor: geocoding ? "#4a5568" : "#3182ce",
                    color: "white",
                    border: "none",
                    borderRadius: "6px",
                    padding: "8px 16px",
                    fontSize: "12px",
                    cursor: geocoding ? "not-allowed" : "pointer",
                    opacity: geocoding ? 0.6 : 1,
                    fontWeight: "500",
                  }}
                >
                  {geocoding
                    ? (isRtl ? "در حال تغییر..." : "Updating...")
                    : (isRtl ? "تغییر مکان نما" : "Update Location")
                  }
                </button>
              </div>
            )}
          </div>
        </form>
      )}
      {showAddressField && (
        <div>
          <textarea
            ref={addrRef}
            placeholder={isRtl ? "آدرس / توضیحات مکان" : "Address / Location description"}
            value={addr}
            onChange={readOnly ? undefined : handleAddrChange}
            readOnly={readOnly}
            rows={1}
            dir={isRtl ? "rtl" : "ltr"}
            lang={langPrimary}
            style={{
              borderRadius: "16px 16px 0 0",
              width: "100%",
              padding: 8,
              resize: "none",
              overflow: "hidden",
              lineHeight: 1.4,
              boxSizing: "border-box",
              backgroundColor: "#1f2830",
              color: "#cfd9e1",
              border: "1px solid #38434c",
              textAlign: isRtl ? "right" : "left",
            }}
          />
        </div>
      )}
      <div style={{ position: "relative" }}>
        <div
          ref={mapEl}
          style={{
            height,
            width: "100%",
            borderRadius: "0 0 16px 16px",
            overflow: "hidden",
          }}
        />
        {readOnly && (
          <button
            type="button"
            onClick={() => setMapInteractionEnabled(!mapInteractionEnabled)}
            style={{
              position: "absolute",
              top: 10,
              [isRtl ? "left" : "right"]: 10,
              backgroundColor: mapInteractionEnabled ? "#dc3545" : "#28a745",
              color: "white",
              border: "none",
              borderRadius: "6px",
              padding: "8px 12px",
              fontSize: "12px",
              cursor: "pointer",
              zIndex: 1000,
              boxShadow: "0 2px 4px rgba(0,0,0,0.3)",
              fontWeight: "500",
            }}
            title={mapInteractionEnabled
              ? (isRtl ? "غیرفعال کردن حرکت نقشه" : "Disable map interaction")
              : (isRtl ? "فعال کردن حرکت نقشه" : "Enable map interaction")
            }
          >
            {mapInteractionEnabled
              ? (isRtl ? "🔒 قفل" : "🔒 Lock")
              : (isRtl ? "🔓 آزاد" : "🔓 Unlock")
            }
          </button>
        )}
      </div>
      <div style={{ marginTop: 8, fontSize: 12, opacity: 0.8 }}>
        {readOnly
          ? (isRtl ? "پیش‌نمایش موقعیت" : "Location preview")
          : (isRtl ? "برای ثبت مختصات، روی نقشه کلیک کنید یا مارکر را جابه‌جا کنید." : "Click the map or drag the marker to set coordinates.")}
      </div>
    </div>
  );
}

MapAddressPicker.propTypes = {
  center: PropTypes.shape({ lat: PropTypes.number, lng: PropTypes.number }),
  value: PropTypes.shape({ lat: PropTypes.number, lng: PropTypes.number }),
  address: PropTypes.string,
  onChange: PropTypes.func,
  height: PropTypes.number,
  readOnly: PropTypes.bool,
  draggable: PropTypes.bool,
  showSearch: PropTypes.bool,
  showAddressField: PropTypes.bool,
  showStructuredFields: PropTypes.bool,
  structuredAddress: PropTypes.shape({
    country: PropTypes.string,
    city: PropTypes.string,
    addressLine: PropTypes.string,
  }),
  defaultZoom: PropTypes.number,
  countryCodes: PropTypes.string,
  language: PropTypes.string,
  rtl: PropTypes.bool,
  markerLabel: PropTypes.string,
};
