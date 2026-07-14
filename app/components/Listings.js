"use client";

import { Marker, Popup } from "react-leaflet";
import L from "leaflet";

const listingIcon = L.divIcon({
  className: "",
  html: '<div style="background:#0F6E56;width:14px;height:14px;border-radius:50%;border:2px solid white;box-shadow:0 1px 3px rgba(0,0,0,0.4);"></div>',
  iconSize: [14, 14],
  iconAnchor: [7, 7],
});

export default function Listings({ listings }) {
  return (
    <>
      {listings.map((listing) => (
        <Marker key={listing.id} position={[listing.latitude, listing.longitude]} icon={listingIcon}>
          <Popup>
            <strong>${listing.price}/mo</strong>
            <br />
            {listing.bedrooms} bed, {listing.bathrooms} bath
            <br />
            {listing.address}
          </Popup>
        </Marker>
      ))}
    </>
  );
}