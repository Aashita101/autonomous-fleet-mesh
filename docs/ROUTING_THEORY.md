# Network-Aware Routing Theory

## Weighted objective

The route optimization objective uses:

Cost = (w * distance) + ((1 - w) * (1 / signal_strength))

- `w` in `[0, 1]` controls priority:
  - `w -> 1`: prioritize shortest travel distance.
  - `w -> 0`: prioritize communication reliability.
- `1 / signal_strength` increases rapidly as signal gets weak, which strongly penalizes unstable links.
- The objective is additive over edges, so it is compatible with Dijkstra's shortest-path paradigm.

## Why Dijkstra is valid here

Each edge cost is non-negative:
- distance is non-negative.
- signal strength is clamped to a small epsilon > 0, so `1 / signal_strength` is finite and positive.
- convex combination with `w` remains non-negative.

Because all edge weights are non-negative, Dijkstra returns globally optimal paths.

## Complexity

Let:
- `V` = number of graph nodes
- `E` = number of graph edges
- `T` = number of towers

Then:
- signal modeling over nodes: `O(V * T)`
- graph construction: `O(E)` (plus neighborhood generation strategy)
- weighted Dijkstra with binary heap: `O((V + E) log V)`

Total for this implementation:

`O(V * T + E + (V + E) log V)`
