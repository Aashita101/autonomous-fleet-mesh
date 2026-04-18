import React, { useEffect, useMemo } from "react";
import L from "leaflet";
import "leaflet.heat";
import { MapContainer, TileLayer, CircleMarker, Marker, Popup, Polyline, useMap } from "react-leaflet";

const ROUTE_PANE = "ceamRoutes";
const ROUTE_WEATHER_PANE = "ceamRouteWeather";
const HEATMAP_PANE = "heatmapPane";

/**
 * Leaflet tilePane is ~200. Heat must render above tiles to be visible.
 * User doc often says heat "z-index 10" meaning *below* routes — we use 250 for heat and 450 for routes
 * so the signal mesh never paints over the polyline.
 *
 * Route geometry follows computeNetworkAwareRoute → OSRM. Dijkstra edge costs use
 * SignalPenalty = MAX_SIGNAL − signal at edge midpoint so strong coverage lowers cost when w>0
 * (see routingEngine.js weightedEdgeCost — INVERSION FIX).
 */
const HEATMAP_PANE_Z = "250";
const ROUTE_PANE_Z = "450";

const FALLBACK_HEAT_TOWERS = [
  { lat: 12.9716, lng: 77.5946, signal_radius: 2.4 },
  { lat: 12.955, lng: 77.58, signal_radius: 1.8 },
  { lat: 12.985, lng: 77.61, signal_radius: 2.1 },
  { lat: 12.962, lng: 77.62, signal_radius: 1.5 },
  { lat: 12.978, lng: 77.57, signal_radius: 1.9 },
];

function EnsureHeatmapPane() {
  const map = useMap();
  useEffect(() => {
    if (!map.getPane(HEATMAP_PANE)) {
      const p = map.createPane(HEATMAP_PANE);
      p.style.zIndex = HEATMAP_PANE_Z;
    }
  }, [map]);
  return null;
}

function EnsureRoutePanes() {
  const map = useMap();

  useEffect(() => {
    if (!map.getPane(ROUTE_PANE)) {
      const p = map.createPane(ROUTE_PANE);
      p.style.zIndex = ROUTE_PANE_Z;
    }
    if (!map.getPane(ROUTE_WEATHER_PANE)) {
      const p = map.createPane(ROUTE_WEATHER_PANE);
      p.style.zIndex = "480";
      p.style.pointerEvents = "none";
    }
  }, [map]);

  return null;
}

function SignalHeatLayer({ towers }) {
  const map = useMap();

  const heatSource = useMemo(() => {
    if (Array.isArray(towers) && towers.length > 0) return towers;
    return FALLBACK_HEAT_TOWERS;
  }, [towers]);

  useEffect(() => {
    if (!map.getPane(HEATMAP_PANE)) {
      const p = map.createPane(HEATMAP_PANE);
      p.style.zIndex = HEATMAP_PANE_Z;
    }

    const maxRadius = Math.max(...heatSource.map((tower) => tower.signal_radius), 1);
    const heatPoints = heatSource.map((tower) => [
      tower.lat,
      tower.lng,
      Math.min(1, tower.signal_radius / maxRadius),
    ]);

    const heatLayer = L.heatLayer(heatPoints, {
      pane: HEATMAP_PANE,
      radius: 42,
      blur: 24,
      maxZoom: 16,
      minOpacity: 0.32,
      gradient: {
        0.15: "#1d4ed833",
        0.35: "#3b82f6",
        0.6: "#84cc16",
        0.8: "#eab308",
        1.0: "#ef4444",
      },
    }).addTo(map);

    return () => {
      map.removeLayer(heatLayer);
    };
  }, [map, heatSource]);

  return null;
}

function downsampleRouteForWeather(routeCoords, stride = 18) {
  if (!Array.isArray(routeCoords) || routeCoords.length === 0) return [];
  if (routeCoords.length <= 2) return [...routeCoords];
  const out = [];
  for (let i = 0; i < routeCoords.length; i += stride) {
    out.push(routeCoords[i]);
  }
  const last = routeCoords[routeCoords.length - 1];
  const prev = out[out.length - 1];
  if (!prev || prev.lat !== last.lat || prev.lng !== last.lng) {
    out.push(last);
  }
  return out;
}

const routeRainGlyphIcon = L.divIcon({
  className: "route-anchored-rain-icon",
  html: `<div style="font-size:18px;line-height:1;opacity:0.88;filter:drop-shadow(0 1px 2px rgba(0,0,0,0.35));">${String.fromCodePoint(0x1f327)}${String.fromCodePoint(0xfe0f)}</div>`,
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

const fleetCarIcon = L.divIcon({
  className: "fleet-car-marker",
  html: '<div style="font-size:16px;line-height:1;">🚙</div>',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

/**
 * One routing polyline only: solid blue when !isSOSActive; thick dashed red when SOS active.
 * Heat stays on `heatmapPane` (below `ceamRoutes`).
 */
export default function MapComponent({
  center,
  towers,
  vehicleMode = "Normal",
  isSOSActive = false,
  routePath = [],
  fleetMarkerPositions = [],
  origin,
  destination,
  deadZones = [],
  degradingTowers = [],
  routeStyle = { color: "#FF0000", weight: 8 },
  alerts = {},
}) {
  const degradingIcon = L.divIcon({
    className: "degrading-tower-icon",
    html: '<div class="degrading-tower-pulse"></div>',
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });

  const isNormalAv = vehicleMode === "Normal";
  const isAmbulance = vehicleMode === "Ambulance";
  const showEmergencyBanners = vehicleMode === "Ambulance" && isSOSActive;
  const showSharedInfrastructure = isNormalAv || isAmbulance;

  const routePositions = useMemo(() => {
    if (!routePath?.length) return [];
    return routePath.map((point) => [point.lat, point.lng]);
  }, [routePath]);

  /** Single main route — blue when SOS off, dashed red when SOS on (no duplicate polylines). */
  const mainRoutePathOptions = useMemo(() => {
    if (isSOSActive) {
      return {
        color: "#FF0000",
        weight: routeStyle.weight ?? 8,
        opacity: 1,
        dashArray: "14 12",
        lineCap: "round",
        lineJoin: "round",
      };
    }
    return {
      color: "#2563eb",
      weight: 5,
      opacity: 1,
    };
  }, [isSOSActive, routeStyle.weight]);

  const showMainRoute = showSharedInfrastructure && routePositions.length > 1;

  const routeWeatherPoints = useMemo(() => {
    if (!routePath?.length || !alerts.environmentalHazards) return [];
    if (!showSharedInfrastructure) return [];
    if (isNormalAv) return downsampleRouteForWeather(routePath, 18);
    if (isAmbulance && isSOSActive) return downsampleRouteForWeather(routePath, 18);
    return [];
  }, [
    routePath,
    alerts.environmentalHazards,
    isNormalAv,
    isAmbulance,
    isSOSActive,
    showSharedInfrastructure,
  ]);

  const showNetworkLegend = showSharedInfrastructure || showEmergencyBanners;

  return (
    <div className="bg-slate-200 rounded-xl overflow-hidden relative w-full h-full min-h-[400px] border border-slate-300 shadow-inner">
      {showSharedInfrastructure && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[700] flex flex-col gap-2 w-[min(92%,680px)]">
          {isNormalAv && alerts.degradation && (
            <div className="rounded-lg bg-yellow-300/95 text-yellow-950 text-sm font-semibold px-4 py-2 shadow-lg text-center">
              {`${String.fromCodePoint(0x1f52e)} PREDICTIVE AI: Impending node failure detected. Rerouting...`}
            </div>
          )}
          {isNormalAv && alerts.crowdsourced && (
            <div className="rounded-lg bg-blue-600/95 text-white text-sm font-semibold px-4 py-2 shadow-lg text-center">
              {`${String.fromCodePoint(0x1f4e1)} CROWDSOURCED ALERTS: Re-routing around dead zones.`}
            </div>
          )}
          {isNormalAv && alerts.rain && (
            <div className="rounded-lg bg-sky-700/95 text-white text-sm font-semibold px-4 py-2 shadow-lg text-center">
              {`${String.fromCodePoint(0x1f327)}${String.fromCodePoint(0xfe0f)} ENVIRONMENTAL ALERT: Wet road friction applied to routing logic.`}
            </div>
          )}
          {isAmbulance && !isSOSActive && alerts.degradation && (
            <div className="rounded-lg bg-yellow-300/95 text-yellow-950 text-sm font-semibold px-4 py-2 shadow-lg text-center">
              {`${String.fromCodePoint(0x1f52e)} PREDICTIVE AI: Impending node failure detected. Rerouting...`}
            </div>
          )}
          {isAmbulance && !isSOSActive && alerts.crowdsourced && (
            <div className="rounded-lg bg-blue-600/95 text-white text-sm font-semibold px-4 py-2 shadow-lg text-center">
              {`${String.fromCodePoint(0x1f4e1)} CROWDSOURCED ALERTS: Re-routing around dead zones.`}
            </div>
          )}
          {isAmbulance && !isSOSActive && alerts.rain && (
            <div className="rounded-lg bg-sky-700/95 text-white text-sm font-semibold px-4 py-2 shadow-lg text-center">
              {`${String.fromCodePoint(0x1f327)}${String.fromCodePoint(0xfe0f)} ENVIRONMENTAL ALERT: Wet road friction applied to routing logic.`}
            </div>
          )}
          {showEmergencyBanners && alerts.sos && (
            <div className="animate-pulse rounded-lg bg-red-600/95 text-white text-sm font-semibold px-4 py-2 shadow-lg text-center">
              {`${String.fromCodePoint(0x1f6a8)} EMERGENCY SOS ACTIVE: Shortest Path Enforced.`}
            </div>
          )}
          {showEmergencyBanners && alerts.moses && (
            <div className="animate-pulse rounded-lg bg-rose-800/95 text-white text-sm font-semibold px-4 py-2 shadow-lg text-center ring-2 ring-red-400/50">
              {`${String.fromCodePoint(0x1f6a8)} MOSES PROTOCOL ACTIVE: Rerouting commercial fleet to clear emergency corridor.`}
            </div>
          )}
          {showEmergencyBanners && alerts.degradation && (
            <div className="rounded-lg bg-yellow-300/95 text-yellow-950 text-sm font-semibold px-4 py-2 shadow-lg text-center">
              {`${String.fromCodePoint(0x1f52e)} PREDICTIVE AI: Impending node failure detected. Rerouting...`}
            </div>
          )}
          {showEmergencyBanners && alerts.crowdsourced && (
            <div className="rounded-lg bg-blue-600/95 text-white text-sm font-semibold px-4 py-2 shadow-lg text-center">
              {`${String.fromCodePoint(0x1f4e1)} CROWDSOURCED ALERTS: Re-routing around dead zones.`}
            </div>
          )}
          {showEmergencyBanners && alerts.rain && (
            <div className="rounded-lg bg-sky-700/95 text-white text-sm font-semibold px-4 py-2 shadow-lg text-center">
              {`${String.fromCodePoint(0x1f327)}${String.fromCodePoint(0xfe0f)} ENVIRONMENTAL ALERT: Wet road friction applied to routing logic.`}
            </div>
          )}
        </div>
      )}

      <MapContainer center={[center.lat, center.lng]} zoom={12} className="h-full w-full z-0">
        <EnsureHeatmapPane />
        <EnsureRoutePanes />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <SignalHeatLayer towers={towers} />

        {showSharedInfrastructure && (
          <>
            {deadZones.map((zone) => (
              <CircleMarker
                key={zone.id}
                center={[zone.lat, zone.lng]}
                radius={8}
                pathOptions={{ color: "#000000", fillColor: "#000000", fillOpacity: 0.95 }}
              >
                <Popup>Dead Zone Alert: High traversal penalty enforced.</Popup>
              </CircleMarker>
            ))}

            {degradingTowers.map((tower) => (
              <Marker key={`degrading-${tower.id}`} position={[tower.lat, tower.lng]} icon={degradingIcon}>
                <Popup>Warning: Impending Signal Drop (Tower {tower.id})</Popup>
              </Marker>
            ))}

            {showMainRoute && (
              <Polyline pane={ROUTE_PANE} positions={routePositions} pathOptions={mainRoutePathOptions} />
            )}

            {routeWeatherPoints.map((pt, idx) => (
              <Marker
                key={`route-rain-${idx}-${pt.lat.toFixed(5)}-${pt.lng.toFixed(5)}`}
                pane={ROUTE_WEATHER_PANE}
                position={[pt.lat, pt.lng]}
                icon={routeRainGlyphIcon}
              />
            ))}

            <CircleMarker
              center={[origin.lat, origin.lng]}
              radius={7}
              pathOptions={{ color: "#16a34a", fillColor: "#16a34a", fillOpacity: 1 }}
            />
            <CircleMarker
              center={[destination.lat, destination.lng]}
              radius={7}
              pathOptions={{ color: "#dc2626", fillColor: "#dc2626", fillOpacity: 1 }}
            />

            {isAmbulance &&
              fleetMarkerPositions.map((pos, idx) => (
                <Marker key={`fleet-${idx}`} position={[pos.lat, pos.lng]} icon={fleetCarIcon}>
                  <Popup>Commercial fleet unit {idx + 1}</Popup>
                </Marker>
              ))}
          </>
        )}
      </MapContainer>

      {showNetworkLegend && (
        <div className="absolute bottom-6 left-6 bg-slate-900/95 text-white p-4 rounded-lg shadow-lg border border-slate-700/50 min-w-[280px] z-[500]">
          <div className="text-[10px] font-bold text-slate-400 tracking-wider mb-1">NETWORK LAYER</div>
          <div className="text-sm font-medium mb-2">Bengaluru Signal Mesh</div>
          <div className="text-xs text-slate-300">
            {isSOSActive
              ? "Emergency: dashed red route on top of heat; fleet dispersal after broadcast."
              : "Standard: solid blue route on top of heat; fleet markers in Ambulance mode only."}
          </div>
        </div>
      )}
    </div>
  );
}
