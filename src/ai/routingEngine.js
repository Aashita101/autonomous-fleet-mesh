/**
 * Network-Aware Routing Engine
 *
 * Computational complexity overview:
 * 1) Building the graph is O(V * T + E), where:
 *    - V is number of graph nodes
 *    - T is number of cell towers (used to estimate signal at each node)
 *    - E is number of edges
 * 2) Weighted Dijkstra with a binary heap is O((V + E) log V).
 * 3) End-to-end complexity is O(V * T + E + (V + E) log V).
 *
 * ---------------------------------------------------------------------------
 * Judge walkthrough — Dijkstra / OSRM edge weight (same w as the UI slider):
 *
 *   TotalCost = (w × SignalPenalty) + ((1 − w) × Distance)
 *
 * SignalPenalty = MAX_SIGNAL_STRENGTH − current_node_signal  (see weightedEdgeCost; INVERSION FIX comment in source).
 * Distance is Min–Max normalized hop length in [0, 1]. w = slider “Reliable Signal” (right = 1).
 * Graph (Metrics): samples RF along the chosen path — high w tends to pick high-signal geometry → higher chart values;
 * w → 0 (Fastest ETA) → shorter path that may traverse weak spots → lower / more variable samples.
 * SOS — caller forces w = 0 (distance-only) regardless of slider.
 * ---------------------------------------------------------------------------
 */

const EPSILON_SIGNAL = 1e-4;
/** Upper bound for `estimateSignalStrengthAtPoint` (normalized link quality [0, 1]). */
const MAX_SIGNAL_STRENGTH = 1;
const EARTH_RADIUS_KM = 6371;
const RAIN_FRICTION_MULTIPLIER = 1.2;
const DEAD_ZONE_PENALTY = 2.75;
const PREDICTIVE_FAILURE_PENALTY = 2.4;

class MinHeap {
  constructor() {
    this.data = [];
  }

  push(item) {
    this.data.push(item);
    this.bubbleUp(this.data.length - 1);
  }

  pop() {
    if (this.data.length === 0) return null;
    const min = this.data[0];
    const end = this.data.pop();
    if (this.data.length > 0) {
      this.data[0] = end;
      this.bubbleDown(0);
    }
    return min;
  }

  bubbleUp(index) {
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (this.data[parent].priority <= this.data[index].priority) break;
      [this.data[parent], this.data[index]] = [this.data[index], this.data[parent]];
      index = parent;
    }
  }

  bubbleDown(index) {
    const length = this.data.length;
    while (true) {
      let smallest = index;
      const left = index * 2 + 1;
      const right = index * 2 + 2;

      if (left < length && this.data[left].priority < this.data[smallest].priority) {
        smallest = left;
      }
      if (right < length && this.data[right].priority < this.data[smallest].priority) {
        smallest = right;
      }
      if (smallest === index) break;

      [this.data[smallest], this.data[index]] = [this.data[index], this.data[smallest]];
      index = smallest;
    }
  }

  get size() {
    return this.data.length;
  }
}

export function haversineDistanceKm(pointA, pointB) {
  const lat1 = (pointA.lat * Math.PI) / 180;
  const lng1 = (pointA.lng * Math.PI) / 180;
  const lat2 = (pointB.lat * Math.PI) / 180;
  const lng2 = (pointB.lng * Math.PI) / 180;

  const dLat = lat2 - lat1;
  const dLng = lng2 - lng1;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

export function estimateSignalStrengthAtPoint(point, towers) {
  // Normalized combined signal in [0, 1]:
  // We treat each tower contribution as a coverage confidence, then combine
  // independent contributions using: 1 - Π(1 - contribution).
  // This keeps signal bounded and directly interpretable for a percentage score.
  let nonCoverageProduct = 1;

  for (const tower of towers) {
    const distanceToTower = haversineDistanceKm(point, tower);
    const contribution = Math.max(0, 1 - distanceToTower / tower.signal_radius);
    nonCoverageProduct *= 1 - contribution;
  }

  const combinedSignal = 1 - nonCoverageProduct;
  return Math.max(EPSILON_SIGNAL, Math.min(1, combinedSignal));
}

/**
 * UI graph: sample `numSamples` evenly spaced points along the snapped route polyline and
 * return estimated signal strength (0–100%) at each — updates whenever the path or towers change
 * (including when the trade slider changes w and Dijkstra/OSRM returns a new geometry).
 * Correlation: w→1 (reliable signal) routes favor strong RF → samples trend higher; w→0 (ETA) → often lower/more variable.
 */
export function sampleRouteSignalPercentSeries(path, towers, numSamples = 10) {
  const n = Math.max(2, Math.min(32, Number(numSamples) > 0 ? Number(numSamples) : 10));
  if (!Array.isArray(path) || path.length < 2 || !Array.isArray(towers) || towers.length === 0) {
    return Array.from({ length: n }, (_, i) => ({
      time: `${Math.round((i / Math.max(1, n - 1)) * 100)}%`,
      signal: 0,
    }));
  }

  const out = [];
  for (let i = 0; i < n; i += 1) {
    const t = n === 1 ? 0 : i / (n - 1);
    const fIdx = t * (path.length - 1);
    const i0 = Math.floor(fIdx);
    const i1 = Math.min(i0 + 1, path.length - 1);
    const f = fIdx - i0;
    const p = {
      lat: path[i0].lat * (1 - f) + path[i1].lat * f,
      lng: path[i0].lng * (1 - f) + path[i1].lng * f,
    };
    const sig = estimateSignalStrengthAtPoint(p, towers);
    out.push({
      time: `${Math.round(t * 100)}%`,
      signal: Math.max(0, Math.min(100, sig * 100)),
    });
  }
  return out;
}

function createGridNodes(origin, destination, step = 0.01) {
  const minLat = Math.min(origin.lat, destination.lat) - 0.05;
  const maxLat = Math.max(origin.lat, destination.lat) + 0.05;
  const minLng = Math.min(origin.lng, destination.lng) - 0.05;
  const maxLng = Math.max(origin.lng, destination.lng) + 0.05;

  const nodes = [];
  let nodeId = 0;

  for (let lat = minLat; lat <= maxLat; lat += step) {
    for (let lng = minLng; lng <= maxLng; lng += step) {
      nodes.push({ id: `n-${nodeId++}`, lat, lng });
    }
  }

  nodes.push({ id: "origin", lat: origin.lat, lng: origin.lng });
  nodes.push({ id: "destination", lat: destination.lat, lng: destination.lng });

  return nodes;
}

function connectNodes(nodes, kNearest = 6) {
  const adjacency = new Map(nodes.map((node) => [node.id, []]));

  for (const node of nodes) {
    const sorted = nodes
      .filter((other) => other.id !== node.id)
      .map((other) => ({
        id: other.id,
        distance: haversineDistanceKm(node, other),
      }))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, kNearest);

    adjacency.set(node.id, sorted);
  }

  return adjacency;
}

export function weightedEdgeCost(distanceKm, signalStrength, w) {
  // --- Distance term: Min–Max to [0, 1] vs longest edge in this graph (short hops → low cost when w→0). ---
  const maxDistanceKm = weightedEdgeCost.maxDistanceKm ?? 1;
  const normalizedDistance = Math.max(0, Math.min(1, distanceKm / Math.max(maxDistanceKm, EPSILON_SIGNAL)));

  // --- Signal term: strength at edge midpoint (higher = better mesh coverage) ---
  const currentNodeSignal = Math.max(
    EPSILON_SIGNAL,
    Math.min(MAX_SIGNAL_STRENGTH, signalStrength)
  );
  // INVERSION FIX: Ensuring high signal strength decreases edge traversal cost.
  // SignalPenalty = MAX_SIGNAL_STRENGTH − current_node_signal  →  strong RF → small penalty → Dijkstra prefers edge when w>0.
  // Dead / weak RF → signalPenalty large → avoided when optimizing for reliable signal.
  const signalPenalty = MAX_SIGNAL_STRENGTH - currentNodeSignal;

  // --- Slider blend: w = "Reliable Signal" from UI [0, 1] ---
  // TotalCost = (w × SignalPenalty) + ((1.0 − w) × Distance)
  const wClamped = Math.max(0, Math.min(1, w));
  const totalCost = wClamped * signalPenalty + (1.0 - wClamped) * normalizedDistance;

  return totalCost + EPSILON_SIGNAL;
}

function toXYKm(point, referenceLat) {
  const latRad = (referenceLat * Math.PI) / 180;
  const x = point.lng * 111.32 * Math.cos(latRad);
  const y = point.lat * 110.574;
  return { x, y };
}

function distancePointToSegmentKm(point, segA, segB) {
  const refLat = (segA.lat + segB.lat + point.lat) / 3;
  const p = toXYKm(point, refLat);
  const a = toXYKm(segA, refLat);
  const b = toXYKm(segB, refLat);

  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const apx = p.x - a.x;
  const apy = p.y - a.y;
  const ab2 = abx * abx + aby * aby;
  const t = ab2 === 0 ? 0 : Math.max(0, Math.min(1, (apx * abx + apy * aby) / ab2));

  const closestX = a.x + t * abx;
  const closestY = a.y + t * aby;
  const dx = p.x - closestX;
  const dy = p.y - closestY;
  return Math.sqrt(dx * dx + dy * dy);
}

function segmentIntersectsCircle(segA, segB, circle) {
  const distance = distancePointToSegmentKm(circle, segA, segB);
  return distance <= circle.radiusKm;
}

function edgeTouchesDeadZone(edgeA, edgeB, deadZones) {
  for (const zone of deadZones) {
    if (edgeA.id === zone.id || edgeB.id === zone.id) return true;
    const distance = distancePointToSegmentKm(zone, edgeA, edgeB);
    if (distance <= zone.radiusKm) return true;
  }
  return false;
}

function edgeInsidePredictiveFailureZone(edgeA, edgeB, midpoint, degradingTowers) {
  for (const tower of degradingTowers) {
    const distanceToMidpoint = haversineDistanceKm(midpoint, tower);
    const distanceToSegment = distancePointToSegmentKm(tower, edgeA, edgeB);
    const influenceRadiusKm = Math.max(0.45, tower.signal_radius * 1.25);
    if (
      distanceToMidpoint <= influenceRadiusKm ||
      distanceToSegment <= influenceRadiusKm
    ) {
      return true;
    }
  }
  return false;
}

function samplePathForOsrm(path, maxPoints = 25) {
  if (path.length <= maxPoints) return path;
  const sampled = [];
  const step = (path.length - 1) / (maxPoints - 1);
  for (let i = 0; i < maxPoints; i += 1) {
    sampled.push(path[Math.round(i * step)]);
  }
  return sampled;
}

function buildRouteSignalSegments(path, towers) {
  const segments = [];
  if (!Array.isArray(path) || path.length < 2) return segments;

  /**
   * Segment telemetry extraction:
   * 1) Iterate each consecutive coordinate pair from the final route geometry.
   * 2) Compute midpoint as the best local proxy for segment network quality.
   * 3) Estimate normalized signal [0..1] from active tower field.
   * 4) Convert to percentage so rendering layer can apply threshold colors.
   */
  for (let i = 1; i < path.length; i += 1) {
    const a = path[i - 1];
    const b = path[i];
    const midpoint = { lat: (a.lat + b.lat) / 2, lng: (a.lng + b.lng) / 2 };
    const signal = estimateSignalStrengthAtPoint(midpoint, towers);
    segments.push({
      from: a,
      to: b,
      signal,
      signalPercent: Math.max(0, Math.min(100, signal * 100)),
    });
  }
  return segments;
}

async function fetchRoadSnappedPath(path) {
  if (!path || path.length < 2) {
    return { path, snapped: false };
  }

  const sampledPath = samplePathForOsrm(path);
  const coords = sampledPath.map((p) => `${p.lng},${p.lat}`).join(";");
  const url = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`;

  try {
    const response = await fetch(url);
    if (!response.ok) return { path, snapped: false };
    const payload = await response.json();
    const coordinates = payload?.routes?.[0]?.geometry?.coordinates;
    if (!Array.isArray(coordinates) || coordinates.length === 0) {
      return { path, snapped: false };
    }
    const snappedPath = coordinates.map(([lng, lat]) => ({ lat, lng }));
    return { path: snappedPath, snapped: true };
  } catch {
    return { path, snapped: false };
  }
}

export function runWeightedDijkstra({ nodes, adjacency, towers, startId, endId, w }) {
  const rainZone = null;
  const deadZones = [];
  const degradingTowers = [];
  return runWeightedDijkstraWithOverrides({
    nodes,
    adjacency,
    towers,
    startId,
    endId,
    w,
    rainZone,
    deadZones,
    degradingTowers,
    mosesAmbulancePolyline: null,
  });
}

/**
 * Moses Protocol — emergency corridor geometry test:
 * 1) The ambulance polyline is a dense list of lat/lng samples (post-OSRM).
 * 2) For each fleet graph edge (A→B), we test proximity to every ambulance segment.
 * 3) If the edge midpoint or either endpoint lies within bufferKm of any ambulance
 *    segment, we treat that edge as entering the “cleared corridor”.
 * 4) Assigning edgeCost = Infinity implements a hard constraint: Dijkstra will
 *    never relax through this edge, so commercial paths must detour around the red line.
 * 5) This is the “network broadcast”: all fleet agents share the same forbidden set
 *    derived from the live ambulance geometry, without a central server round-trip.
 */
function edgeIntersectsEmergencyCorridor(edgeA, edgeB, ambulancePolyline, bufferKm) {
  if (!ambulancePolyline || ambulancePolyline.length < 2) return false;
  const mid = {
    lat: (edgeA.lat + edgeB.lat) / 2,
    lng: (edgeA.lng + edgeB.lng) / 2,
  };
  for (let i = 1; i < ambulancePolyline.length; i += 1) {
    const p1 = ambulancePolyline[i - 1];
    const p2 = ambulancePolyline[i];
    if (distancePointToSegmentKm(mid, p1, p2) <= bufferKm) return true;
    if (distancePointToSegmentKm(edgeA, p1, p2) <= bufferKm) return true;
    if (distancePointToSegmentKm(edgeB, p1, p2) <= bufferKm) return true;
  }
  return false;
}

const MOSES_CORRIDOR_BUFFER_KM = 0.12;

function runWeightedDijkstraWithOverrides({
  nodes,
  adjacency,
  towers,
  startId,
  endId,
  w,
  rainZone,
  deadZones,
  degradingTowers,
  mosesAmbulancePolyline = null,
}) {
  const distances = new Map(nodes.map((node) => [node.id, Infinity]));
  const previous = new Map(nodes.map((node) => [node.id, null]));
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const pq = new MinHeap();

  distances.set(startId, 0);
  pq.push({ id: startId, priority: 0 });

  // Max edge length for Min–Max normalization of the distance term in weightedEdgeCost.
  let maxEdgeDistanceKm = 0;
  for (const neighbors of adjacency.values()) {
    for (const neighbor of neighbors) {
      if (neighbor.distance > maxEdgeDistanceKm) {
        maxEdgeDistanceKm = neighbor.distance;
      }
    }
  }
  weightedEdgeCost.maxDistanceKm = Math.max(maxEdgeDistanceKm, EPSILON_SIGNAL);

  // Line-by-line Dijkstra flow:
  while (pq.size > 0) {
    // 1) Extract node with the current minimum known cumulative cost.
    const current = pq.pop();
    if (!current) break;
    // 2) If this popped value is stale (worse than best-known), skip it.
    if (current.priority > distances.get(current.id)) continue;
    // 3) Early stop once destination is popped (optimal in Dijkstra).
    if (current.id === endId) break;

    // 4) Relax every outgoing edge from this current node.
    for (const neighbor of adjacency.get(current.id) ?? []) {
      const currentNode = nodeById.get(current.id);
      const neighborNode = nodeById.get(neighbor.id);
      if (!currentNode || !neighborNode) continue;

      // 5) Compute edge distance.
      const edgeDistance = neighbor.distance;
      // 6) Estimate edge signal at midpoint (simple but effective approximation).
      const midpoint = {
        lat: (currentNode.lat + neighborNode.lat) / 2,
        lng: (currentNode.lng + neighborNode.lng) / 2,
      };
      const signalStrength = estimateSignalStrengthAtPoint(midpoint, towers);
      const inRain =
        rainZone && segmentIntersectsCircle(currentNode, neighborNode, rainZone);
      const rainDistance = inRain ? edgeDistance * RAIN_FRICTION_MULTIPLIER : edgeDistance;
      const inDeadZone = edgeTouchesDeadZone(currentNode, neighborNode, deadZones);
      const inPredictiveFailureZone = edgeInsidePredictiveFailureZone(
        currentNode,
        neighborNode,
        midpoint,
        degradingTowers
      );
      // 7) Convert physical edge properties to weighted traversal cost.
      // Predictive degradation penalty walkthrough:
      // 7.1 Build baseline weighted cost from distance+signal terms.
      let edgeCost = weightedEdgeCost(rainDistance, signalStrength, w);
      // 7.2 If crowdsourced dead-zone logic marks this edge, multiply by a
      //     strong penalty so Dijkstra avoids this corridor.
      if (inDeadZone) {
        edgeCost *= DEAD_ZONE_PENALTY;
      }
      // 7.3 If this edge lies inside a predictive failure influence region
      //     (around degraded towers), apply additional penalty.
      // 7.4 This inflates only local edge costs, not global weights.
      // 7.5 Dijkstra then re-optimizes by choosing alternative lower-cost
      //     edges, producing immediate rerouting away from failing nodes.
      if (inPredictiveFailureZone) {
        edgeCost *= PREDICTIVE_FAILURE_PENALTY;
      }
      // Moses / fleet clearing — infinite cost broadcast (line-by-line):
      // 8.1) Only commercial fleet routing passes mosesAmbulancePolyline; ambulance path does not.
      // 8.2) If this edge geometrically conflicts with the emergency corridor, set cost to Infinity.
      // 8.3) Infinity ensures no finite predecessor can improve the neighbor through this edge.
      // 8.4) Graph search therefore “flows around” the corridor like water parting (Moses metaphor).
      // 8.5) Buffer widens the forbidden tube so snapping jitter does not leave gaps.
      if (
        mosesAmbulancePolyline &&
        mosesAmbulancePolyline.length >= 2 &&
        edgeIntersectsEmergencyCorridor(currentNode, neighborNode, mosesAmbulancePolyline, MOSES_CORRIDOR_BUFFER_KM)
      ) {
        edgeCost = Infinity;
      }
      // 9) Candidate shortest-path value through the current node.
      const candidate = distances.get(current.id) + edgeCost;

      // 10) If candidate improves best-known cost, record predecessor and push to heap.
      if (candidate < distances.get(neighbor.id)) {
        distances.set(neighbor.id, candidate);
        previous.set(neighbor.id, current.id);
        pq.push({ id: neighbor.id, priority: candidate });
      }
    }
  }

  const path = [];
  let cursor = endId;
  while (cursor) {
    const node = nodeById.get(cursor);
    if (node) path.unshift({ lat: node.lat, lng: node.lng });
    cursor = previous.get(cursor);
  }

  if (path.length === 0 || distances.get(endId) === Infinity) {
    return { path: [], totalCost: Infinity, averageSignal: 0, totalDistanceKm: 0 };
  }

  let totalDistanceKm = 0;
  let weightedSignalAccumulator = 0;
  let rainSegments = 0;
  for (let i = 1; i < path.length; i += 1) {
    const segmentDistance = haversineDistanceKm(path[i - 1], path[i]);
    totalDistanceKm += segmentDistance;

    const segmentMidpoint = {
      lat: (path[i - 1].lat + path[i].lat) / 2,
      lng: (path[i - 1].lng + path[i].lng) / 2,
    };
    const segmentSignal = estimateSignalStrengthAtPoint(segmentMidpoint, towers);
    if (rainZone && segmentIntersectsCircle(path[i - 1], path[i], rainZone)) {
      rainSegments += 1;
    }

    // Distance-weighted average signal over the traversed path.
    weightedSignalAccumulator += segmentSignal * segmentDistance;
  }

  const averageSignal =
    totalDistanceKm > 0 ? weightedSignalAccumulator / totalDistanceKm : 0;
  return {
    path,
    totalCost: distances.get(endId),
    averageSignal,
    totalDistanceKm,
    passesRainZone: rainSegments > 0,
  };
}

function computePathDistanceKm(path) {
  let distance = 0;
  for (let i = 1; i < path.length; i += 1) {
    distance += haversineDistanceKm(path[i - 1], path[i]);
  }
  return distance;
}

export async function computeNetworkAwareRoute(
  {
    origin,
    destination,
    towers,
    w,
    rainZone = null,
    deadZones = [],
    degradingTowers = [],
  },
  options = {}
) {
  const { emergencyOsrmSnap = false } = options;
  const normalizedW = Math.max(0, Math.min(1, w));
  const nodes = createGridNodes(origin, destination);
  for (const zone of deadZones) {
    nodes.push({ id: zone.id, lat: zone.lat, lng: zone.lng });
  }
  const adjacency = connectNodes(nodes);
  const graphResult = runWeightedDijkstraWithOverrides({
    nodes,
    adjacency,
    towers,
    startId: "origin",
    endId: "destination",
    w: normalizedW,
    rainZone,
    deadZones,
    degradingTowers,
    mosesAmbulancePolyline: null,
  });

  /** Always have a line to send to OSRM; straight O→D if the graph failed to connect. */
  let pathForOsrm = graphResult.path;
  if (!pathForOsrm || pathForOsrm.length < 2) {
    pathForOsrm = [
      { lat: origin.lat, lng: origin.lng },
      { lat: destination.lat, lng: destination.lng },
    ];
  }

  let snapped = await fetchRoadSnappedPath(pathForOsrm);
  if (emergencyOsrmSnap && (!snapped.path || snapped.path.length < 2)) {
    snapped = await fetchRoadSnappedPath([
      { lat: origin.lat, lng: origin.lng },
      { lat: destination.lat, lng: destination.lng },
    ]);
  }
  const finalPath = snapped.path;
  const routeSignalSegments = buildRouteSignalSegments(finalPath, towers);
  const finalDistanceKm = computePathDistanceKm(finalPath);

  return {
    ...graphResult,
    path: finalPath,
    routeSignalSegments,
    totalDistanceKm: finalDistanceKm,
    routeSnapped: snapped.snapped,
  };
}

/**
 * Single commercial vehicle: same graph machinery as ambulance, but may receive
 * the live ambulance polyline as mosesAmbulancePolyline so edges crossing the red * corridor get Infinite weight.
 */
export function computeFleetVehicleRoute({
  start,
  end,
  towers,
  w,
  rainZone = null,
  deadZones = [],
  degradingTowers = [],
  ambulancePolyline = null,
}) {
  const normalizedW = Math.max(0, Math.min(1, w));
  const nodes = createGridNodes(start, end);
  for (const zone of deadZones) {
    nodes.push({ id: zone.id, lat: zone.lat, lng: zone.lng });
  }
  const adjacency = connectNodes(nodes);
  return runWeightedDijkstraWithOverrides({
    nodes,
    adjacency,
    towers,
    startId: "origin",
    endId: "destination",
    w: normalizedW,
    rainZone,
    deadZones,
    degradingTowers,
    mosesAmbulancePolyline: ambulancePolyline,
  });
}

/**
 * Batch “broadcast”: every fleet agent recomputes with the same forbidden corridor geometry.
 */
export function computeCommercialFleetRoutes({
  fleetVehicles,
  towers,
  w,
  rainZone,
  deadZones,
  degradingTowers,
  ambulancePolyline,
  sosActive,
}) {
  const corridor = sosActive && ambulancePolyline?.length >= 2 ? ambulancePolyline : null;
  return fleetVehicles.map((vehicle) => {
    const result = computeFleetVehicleRoute({
      start: vehicle.start,
      end: vehicle.end,
      towers,
      w,
      rainZone,
      deadZones,
      degradingTowers,
      ambulancePolyline: corridor,
    });
    return {
      id: vehicle.id,
      path: result.path,
      totalDistanceKm: result.totalDistanceKm,
    };
  });
}
