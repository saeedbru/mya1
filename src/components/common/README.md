MapAddressPicker.jsx

- A simple reusable component based on react-leaflet to select a point and edit an address string.
- Props:
  - center?: {lat,lng} initial map center
  - value?: {lat,lng} current selection
  - address?: string current address text
  - onChange?: ({location, address}) => void
  - height?: number map height px (default 260)

Usage:

import MapAddressPicker from "../components/common/MapAddressPicker";

<MapAddressPicker
center={{ lat: 35.7, lng: 51.4 }}
value={locationDraft}
address={addressDraft}
onChange={({ location, address }) => {
setLocationDraft(location);
setAddressDraft(address);
}}
/>
