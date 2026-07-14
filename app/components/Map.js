"use client";

import { useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer } from "react-leaflet";
import * as turf from "@turf/turf";
import "leaflet/dist/leaflet.css";
import DrawControl from "./DrawControl";
import TransitControl from "./TransitControl";
import Listings from "./Listings";
import { mockListings } from "../data/mockListings";

export default function Map() {
  const [bufferMiles, setBufferMiles] = useState(1);
  const [hasLine, setHasLine] = useState(false);
  const [bufferPolygon, setBufferPolygon] = useState(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const drawControlRef = useRef(null);

  const matchedListings = useMemo(() => {
    if (!bufferPolygon) return [];
    return mockListings.filter((listing) => {
      const point = turf.point([listing.longitude, listing.latitude]);
      return turf.booleanPointInPolygon(point, bufferPolygon);
    });
  }, [bufferPolygon]);

  return (
    <div style={{ position: "relative", height: "100vh", width: "100%" }}>
      <div
        className="w-[85vw] max-w-[240px]"
        style={{
          position: "absolute",
          top: "10px",
          right: "10px",
          zIndex: 1000,
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-end",
          gap: "8px",
        }}
      >
        <button
          onClick={() => setPanelOpen((open) => !open)}
          style={{
            background: "#0F6E56",
            color: "white",
            border: "none",
            borderRadius: "6px",
            padding: "8px 12px",
            fontSize: "13px",
            cursor: "pointer",
          }}
        >
          {panelOpen ? "✕ Close panel" : "☰ Show filters"}
        </button>

        {panelOpen && (
          <div
            style={{
              background: "white",
              color: "#1a1a1a",
              padding: "10px 14px",
              borderRadius: "8px",
              boxShadow: "0 1px 4px rgba(0,0,0,0.3)",
              width: "100%",
            }}
          >
            <label style={{ fontSize: "14px", fontWeight: "bold" }}>
              Buffer: {bufferMiles} mile{bufferMiles !== 1 ? "s" : ""}
            </label>
            <br />
            <input
              type="range"
              min="0.25"
              max="5"
              step="0.25"
              value={bufferMiles}
              onChange={(e) => setBufferMiles(parseFloat(e.target.value))}
              style={{ width: "100%" }}
            />
            <button
              onClick={() => drawControlRef.current?.clear()}
              disabled={!hasLine}
              style={{
                marginTop: "8px",
                width: "100%",
                padding: "6px",
                fontSize: "12px",
                background: hasLine ? "#A32D2D" : "#ccc",
                color: "white",
                border: "none",
                borderRadius: "6px",
                cursor: hasLine ? "pointer" : "default",
              }}
            >
              Clear corridor
            </button>
          </div>
        )}
      </div>

      <div
        className="w-[85vw] max-w-[260px]"
        style={{
          position: "absolute",
          bottom: "20px",
          left: "10px",
          zIndex: 1000,
          display: "flex",
          flexDirection: "column",
          gap: "8px",
        }}
      >
        <div
          style={{
            background: "white",
            color: "#1a1a1a",
            padding: "8px 12px",
            borderRadius: "8px",
            boxShadow: "0 1px 4px rgba(0,0,0,0.3)",
            fontSize: "11px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "4px" }}>
            <span style={{ width: "14px", height: "4px", background: "#0F6E56", display: "inline-block", borderRadius: "2px" }} />
            Search corridor
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "4px" }}>
            <span style={{ width: "14px", height: "4px", background: "#185FA5", display: "inline-block", borderRadius: "2px" }} />
            Train line
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <span style={{ width: "14px", height: "4px", background: "#BA7517", display: "inline-block", borderRadius: "2px" }} />
            Bus route
          </div>
        </div>

        <div
          style={{
            background: "white",
            color: "#1a1a1a",
            padding: "10px 12px",
            borderRadius: "8px",
            boxShadow: "0 1px 4px rgba(0,0,0,0.3)",
            maxHeight: "240px",
            overflowY: "auto",
          }}
        >
          <strong style={{ fontSize: "13px" }}>
            {bufferPolygon ? `${matchedListings.length} listings found` : "Draw a corridor to see listings"}
          </strong>
          {matchedListings.map((listing) => (
            <div key={listing.id} style={{ fontSize: "12px", marginTop: "8px", paddingTop: "8px", borderTop: "1px solid #eee" }}>
              <strong>${listing.price}/mo</strong> — {listing.bedrooms}bd/{listing.bathrooms}ba
              <br />
              <span style={{ color: "#555" }}>{listing.address}</span>
            </div>
          ))}
        </div>
      </div>

      <MapContainer
        center={[51.0447, -114.0719]}
        zoom={12}
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; OpenStreetMap contributors'
        />
        <DrawControl ref={drawControlRef} bufferMiles={bufferMiles} onLineChange={setHasLine} onBufferChange={setBufferPolygon} />
        <TransitControl visible={panelOpen} />
        <Listings listings={matchedListings} />
      </MapContainer>
    </div>
  );
}