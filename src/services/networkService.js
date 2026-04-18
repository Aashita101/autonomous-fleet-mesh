const MOCK_CELL_TOWERS = [
  { id: 1, lat: 12.9352, lng: 77.6245, signal_radius: 3.2 },
  { id: 2, lat: 12.9716, lng: 77.5946, signal_radius: 2.8 },
  { id: 3, lat: 13.0169, lng: 77.5773, signal_radius: 3.6 },
  { id: 4, lat: 12.9081, lng: 77.6476, signal_radius: 2.4 },
  { id: 5, lat: 12.9854, lng: 77.7081, signal_radius: 3.1 },
  { id: 6, lat: 12.9279, lng: 77.5838, signal_radius: 2.7 },
  { id: 7, lat: 12.9602, lng: 77.6387, signal_radius: 3.4 },
  { id: 8, lat: 13.0084, lng: 77.6321, signal_radius: 2.9 },
  { id: 9, lat: 12.8897, lng: 77.6015, signal_radius: 3.0 },
  { id: 10, lat: 12.9441, lng: 77.7063, signal_radius: 2.6 },
  { id: 11, lat: 12.9985, lng: 77.5552, signal_radius: 3.3 },
  { id: 12, lat: 12.9159, lng: 77.5494, signal_radius: 2.5 },
  { id: 13, lat: 13.0348, lng: 77.6127, signal_radius: 3.7 },
  { id: 14, lat: 12.9527, lng: 77.5668, signal_radius: 2.8 },
  { id: 15, lat: 12.9793, lng: 77.6619, signal_radius: 3.0 },
];

export async function fetchCellTowers() {
  return MOCK_CELL_TOWERS;
}
