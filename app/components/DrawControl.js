"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { useMap } from "react-leaflet";
import L from "leaflet";
import * as turf from "@turf/turf";
import "leaflet-draw/dist/leaflet.draw.css";
import "leaflet-draw";

const DrawControl = forwardRef(function DrawControl({ bufferMiles, onLineChange, onBufferChange }, ref) {
  const map = useMap();
  const bufferMilesRef = useRef(bufferMiles);
  const lineGroupRef = useRef(null);
  const bufferGroupRef = useRef(null);
  const lastLineRef = useRef(null);

  function redrawBuffer(line) {
    const coords = line?.geometry?.coordinates || [];
    if (coords.length < 2) {
      console.warn("Skipped buffering — line had fewer than 2 points.");
      return;
    }

    const bufferGroup = bufferGroupRef.current;
    bufferGroup.clearLayers();

    const buffered = turf.buffer(line, bufferMilesRef.current, { units: "miles" });
    L.geoJSON(buffered, {
      style: { color: "#0F6E56", weight: 2, fillOpacity: 0.15 },
    }).addTo(bufferGroup);

    onBufferChange && onBufferChange(buffered);
  }

  useImperativeHandle(ref, () => ({
    clear() {
      if (lineGroupRef.current) lineGroupRef.current.clearLayers();
      if (bufferGroupRef.current) bufferGroupRef.current.clearLayers();
      lastLineRef.current = null;
      onLineChange && onLineChange(false);
      onBufferChange && onBufferChange(null);
    },
  }));

  useEffect(() => {
    bufferMilesRef.current = bufferMiles;
    if (lastLineRef.current && bufferGroupRef.current) {
      redrawBuffer(lastLineRef.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bufferMiles]);

  useEffect(() => {
    const lineGroup = new L.FeatureGroup();
    const bufferGroup = new L.FeatureGroup();
    lineGroupRef.current = lineGroup;
    bufferGroupRef.current = bufferGroup;
    map.addLayer(bufferGroup);
    map.addLayer(lineGroup);

    const drawControl = new L.Control.Draw({
      draw: {
        polygon: false,
        rectangle: false,
        circle: false,
        marker: false,
        circlemarker: false,
        polyline: true,
      },
      edit: {
        featureGroup: lineGroup,
      },
    });
    map.addControl(drawControl);

    map.on(L.Draw.Event.CREATED, function (event) {
      const line = event.layer.toGeoJSON();
      const coords = line?.geometry?.coordinates || [];

      if (coords.length < 2) {
        alert("That line was too short to search. Click at least two separate points, then press the Finish button (not a fast double-click).");
        return;
      }

      lineGroup.clearLayers();
      event.layer.setStyle({ color: "#0F6E56", weight: 3 });
      lineGroup.addLayer(event.layer);

      lastLineRef.current = line;
      redrawBuffer(line);
      onLineChange && onLineChange(true);
    });

    map.on(L.Draw.Event.EDITED, function (event) {
      event.layers.eachLayer((layer) => {
        const line = layer.toGeoJSON();
        const coords = line?.geometry?.coordinates || [];
        if (coords.length < 2) return;
        lastLineRef.current = line;
        redrawBuffer(line);
      });
    });

    map.on(L.Draw.Event.DELETED, function () {
      bufferGroupRef.current.clearLayers();
      lastLineRef.current = null;
      onLineChange && onLineChange(false);
      onBufferChange && onBufferChange(null);
    });

    return () => {
      map.removeControl(drawControl);
      map.removeLayer(lineGroup);
      map.removeLayer(bufferGroup);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);

  return null;
});

export default DrawControl;