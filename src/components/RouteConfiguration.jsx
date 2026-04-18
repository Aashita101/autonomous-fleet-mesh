import React from "react";
import { Target, MapPin } from "lucide-react";

export default function RouteConfiguration({
  origin,
  destinationQuery,
  tradeoffValue,
  onOriginChange,
  onDestinationChange,
  onTradeoffChange,
  onUseMyLocation,
  onSearchDestination,
  isGeoLoading,
  isGeocoding,
  originStatus,
  geocodeStatus,
}) {

  return (
    // Solid white card layout (bg-white shadow-md rounded-xl)
    <div className="bg-white shadow-md rounded-xl p-6 flex flex-col h-full border border-slate-200/50">
      <h2 className="text-lg font-semibold text-slate-800 mb-6">Route Configuration</h2>
      
      <div className="flex-1 flex flex-col gap-6">
        {/* Origin Input */}
        <div>
          <label className="block text-xs font-semibold text-slate-500 tracking-wide mb-2">
            ORIGIN POINT
          </label>
          <div className="relative">
            <Target className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-blue-600" />
            <input 
              type="text" 
              value={origin}
              onChange={(e) => onOriginChange(e.target.value)}
              placeholder="lat, lng"
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
            />
          </div>
          <button
            onClick={onUseMyLocation}
            disabled={isGeoLoading}
            className="mt-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-3 py-1.5 rounded-md transition-colors disabled:opacity-60"
          >
            {isGeoLoading ? "Detecting GPS..." : "Use My Location"}
          </button>
          {originStatus && (
            <p className="mt-2 text-xs text-slate-500">{originStatus}</p>
          )}
        </div>

        {/* Destination Input */}
        <div>
          <label className="block text-xs font-semibold text-slate-500 tracking-wide mb-2">
            DESTINATION
          </label>
          <div className="relative">
            <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input 
              type="text" 
              value={destinationQuery}
              onChange={(e) => onDestinationChange(e.target.value)}
              placeholder="Search place name (e.g., Indiranagar)"
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 text-sm font-medium placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  onSearchDestination();
                }
              }}
            />
          </div>
          <button
            onClick={onSearchDestination}
            disabled={isGeocoding}
            className="mt-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 px-3 py-1.5 rounded-md transition-colors disabled:opacity-60"
          >
            {isGeocoding ? "Geocoding..." : "Search Destination"}
          </button>
          {geocodeStatus && (
            <p className="mt-2 text-xs text-slate-500">{geocodeStatus}</p>
          )}
        </div>

        {/* Routing Trade-off Slider */}
        <div className="pt-4">
          <div className="flex justify-between items-end mb-3">
            <label className="block text-xs font-semibold text-slate-500 tracking-wide">
              ROUTING TRADE-OFF
            </label>
          </div>
          
          <input 
            type="range" 
            min="0" 
            max="100" 
            value={tradeoffValue}
            onChange={(e) => onTradeoffChange(Number.parseInt(e.target.value, 10))}
            className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
          />
          
          <div className="flex justify-between mt-2 text-[11px] font-semibold text-slate-400 tracking-wider">
            <span>FASTEST ETA</span>
            <span>RELIABLE SIGNAL</span>
          </div>
        </div>
      </div>

      <div className="mt-8 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-900">
        Routing updates in real time as destination coordinates and weight `w` change.
      </div>
    </div>
  );
}
