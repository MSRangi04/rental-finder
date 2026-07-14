"use client";

import { useState, useEffect } from "react";
import { useMap } from "react-leaflet";
import L from "leaflet";

const TRAIN_COLOR = "#185FA5";
const BUS_COLOR = "#BA7517";
const MAX_BUS_ROUTES = 10;
const REQUEST_TIMEOUT_MS = 30000;

function matchesFilter(route, mode) {
  const isBus = route.type === "bus";
  if (mode === "train") return !isBus;
  if (mode === "bus") return isBus;
  return true;
}

export default function TransitControl({ visible = true }) {
  const map = useMap();
  const [routes, setRoutes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [viewMode, setViewMode] = useState("both");

  async function loadTransit() {
    setLoading(true);
    setError(null);

    routes.forEach((r) => map.removeLayer(r.layerGroup));
    setRoutes([]);

    const b = map.getBounds();
    const bbox = `${b.getSouth()},${b.getWest()},${b.getNorth()},${b.getEast()}`;

    const query = `
      [out:json][timeout:25];
      (
        relation["route"~"^(light_rail|subway|tram)$"](${bbox});
        relation["route"="bus"](${bbox});
      );
      (._;>;);
      out geom;
    `;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch("https://overpass-api.de/api/interpreter", {
        method: "POST",
        body: query,
        signal: controller.signal,
      });

      if (response.status === 429) {
        throw new Error("Too many requests right now — wait a few seconds and try again.");
      }
      if (response.status === 504 || response.status === 400) {
        throw new Error("This area is too large for the server to process. Zoom in closer and try again.");
      }
      if (!response.ok) {
        throw new Error(`Something went wrong (error ${response.status}). Try again in a moment.`);
      }

      const data = await response.json();
      const parsed = parseOverpassData(data);

      const built = parsed.map((route) => {
        const layerGroup = L.layerGroup(
          route.ways.map((coords) =>
            L.polyline(coords, {
              color: route.type === "bus" ? BUS_COLOR : TRAIN_COLOR,
              weight: route.type === "bus" ? 2 : 4,
              opacity: 0.8,
            })
          )
        );
        return { ...route, layerGroup, visible: false };
      });

      setRoutes(built);
    } catch (err) {
      if (err.name === "AbortError") {
        setError("This took too long and timed out. Try zooming into a smaller area.");
      } else if (err.message === "Failed to fetch") {
        setError("Couldn't reach the transit data server. Check your internet connection.");
      } else {
        setError(err.message || "Something went wrong loading transit data.");
      }
    } finally {
      clearTimeout(timeoutId);
      setLoading(false);
      setHasSearched(true);
    }
  }

  function toggleRoute(id) {
    setRoutes((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        r.visible ? map.removeLayer(r.layerGroup) : r.layerGroup.addTo(map);
        return { ...r, visible: !r.visible };
      })
    );
  }

  function setGroupVisibility(ids, makeVisible) {
    setRoutes((prev) =>
      prev.map((r) => {
        if (!ids.includes(r.id)) return r;
        if (makeVisible && !r.visible) {
          r.layerGroup.addTo(map);
          return { ...r, visible: true };
        }
        if (!makeVisible && r.visible) {
          map.removeLayer(r.layerGroup);
          return { ...r, visible: false };
        }
        return r;
      })
    );
  }

  useEffect(() => {
    setRoutes((prev) =>
      prev.map((r) => {
        if (!matchesFilter(r, viewMode) && r.visible) {
          map.removeLayer(r.layerGroup);
          return { ...r, visible: false };
        }
        return r;
      })
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode]);

  const trainRoutes = routes.filter((r) => r.type !== "bus");
  const busRoutes = routes.filter((r) => r.type === "bus").slice(0, MAX_BUS_ROUTES);
  const showTrains = viewMode !== "bus";
  const showBuses = viewMode !== "train";
  const allTrainsSelected = trainRoutes.length > 0 && trainRoutes.every((r) => r.visible);
  const allBusesSelected = busRoutes.length > 0 && busRoutes.every((r) => r.visible);

  if (!visible) return null;

  return (
    <div
      className="w-[85vw] max-w-[240px]"
      style={{
        position: "absolute",
        bottom: "10px",
        right: "10px",
        zIndex: 1000,
        background: "white",
        color: "#1a1a1a",
        padding: "12px 14px",
        borderRadius: "8px",
        boxShadow: "0 1px 4px rgba(0,0,0,0.3)",
        maxHeight: "340px",
        overflowY: "auto",
      }}
    >
      <button
        onClick={loadTransit}
        disabled={loading}
        style={{
          width: "100%",
          padding: "8px",
          fontSize: "13px",
          background: "#0F6E56",
          color: "white",
          border: "none",
          borderRadius: "6px",
          cursor: loading ? "default" : "pointer",
          opacity: loading ? 0.6 : 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "8px",
        }}
      >
        {loading && (
          <span
            className="animate-spin"
            style={{
              width: "12px",
              height: "12px",
              border: "2px solid rgba(255,255,255,0.4)",
              borderTopColor: "white",
              borderRadius: "50%",
              display: "inline-block",
            }}
          />
        )}
        {loading ? "Loading..." : "Load transit routes here"}
      </button>

      {hasSearched && !error && (
        <div style={{ display: "flex", gap: "4px", marginTop: "10px" }}>
          {["train", "bus", "both"].map((mode) => (
            <button
              key={mode}
              onClick={() => setViewMode(mode)}
              style={{
                flex: 1,
                padding: "4px 6px",
                fontSize: "11px",
                background: viewMode === mode ? "#0F6E56" : "#eee",
                color: viewMode === mode ? "white" : "#333",
                border: "none",
                borderRadius: "4px",
                cursor: "pointer",
              }}
            >
              {mode === "train" ? "Train" : mode === "bus" ? "Bus" : "Both"}
            </button>
          ))}
        </div>
      )}

      {error && <p style={{ fontSize: "12px", color: "#A32D2D", marginTop: "8px" }}>{error}</p>}

      {hasSearched && !loading && !error && routes.length === 0 && (
        <p style={{ fontSize: "12px", marginTop: "8px" }}>No transit routes found here.</p>
      )}

      {showTrains && trainRoutes.length > 0 && (
        <div style={{ marginTop: "10px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <strong style={{ fontSize: "13px" }}>Train lines</strong>
            <button
              onClick={() => setGroupVisibility(trainRoutes.map((r) => r.id), !allTrainsSelected)}
              style={{
                fontSize: "11px",
                background: "none",
                border: "none",
                color: "#0F6E56",
                cursor: "pointer",
                padding: 0,
                textDecoration: "underline",
              }}
            >
              {allTrainsSelected ? "Deselect all" : "Select all"}
            </button>
          </div>
          {trainRoutes.map((route) => (
            <label key={route.id} style={{ display: "block", fontSize: "12px", padding: "3px 0" }}>
              <input type="checkbox" checked={route.visible} onChange={() => toggleRoute(route.id)} /> {route.name}
            </label>
          ))}
        </div>
      )}

      {showBuses && busRoutes.length > 0 && (
        <div style={{ marginTop: "10px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <strong style={{ fontSize: "13px" }}>Bus routes</strong>
            <button
              onClick={() => setGroupVisibility(busRoutes.map((r) => r.id), !allBusesSelected)}
              style={{
                fontSize: "11px",
                background: "none",
                border: "none",
                color: "#0F6E56",
                cursor: "pointer",
                padding: 0,
                textDecoration: "underline",
              }}
            >
              {allBusesSelected ? "Deselect all" : "Select all"}
            </button>
          </div>
          {busRoutes.map((route) => (
            <label key={route.id} style={{ display: "block", fontSize: "12px", padding: "3px 0" }}>
              <input type="checkbox" checked={route.visible} onChange={() => toggleRoute(route.id)} /> {route.name}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

function parseOverpassData(data) {
  const ways = {};
  const relations = [];

  data.elements.forEach((el) => {
    if (el.type === "way" && el.geometry) {
      ways[el.id] = el.geometry.map((pt) => [pt.lat, pt.lon]);
    }
    if (el.type === "relation" && el.tags && el.tags.route) {
      relations.push(el);
    }
  });

  return relations
    .map((rel) => {
      const wayCoords = rel.members
        .filter((m) => m.type === "way" && ways[m.ref])
        .map((m) => ways[m.ref]);
      const name = rel.tags.name || (rel.tags.ref ? `Route ${rel.tags.ref}` : `Route ${rel.id}`);
      return { id: rel.id, name, type: rel.tags.route, ways: wayCoords };
    })
    .filter((r) => r.ways.length > 0);
}