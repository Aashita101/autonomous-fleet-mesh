import React from 'react';
import { TrendingUp, Radio, Users, CloudRain } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";

export default function MetricsPanel({
  etaMinutes,
  connectivityScore,
  totalDistanceKm,
  forecastData,
  predictiveDegradation,
  crowdsourcedReporting,
  environmentalHazards,
  onPredictiveDegradationChange,
  onCrowdsourcedReportingChange,
  onEnvironmentalHazardsChange,
}) {

  return (
    // 2-column grid layout below the map
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
      
      {/* Card 1: Core Fleet Metrics */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 flex flex-col justify-between">
        <div>
          <h3 className="text-xs font-bold text-slate-400 tracking-wider mb-6">CORE FLEET METRICS</h3>
          <div className="grid grid-cols-2 gap-8">
            {/* ETA Metric */}
            <div>
              <div className="text-sm font-medium text-slate-500 mb-1">Estimated ETA</div>
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-bold text-slate-800">{etaMinutes}</span>
                <span className="text-lg font-semibold text-slate-500">MIN</span>
              </div>
            </div>
            
            {/* Connectivity Score Metric */}
            <div>
              <div className="text-sm font-medium text-slate-500 mb-1">Route Connectivity Score</div>
              <div className="flex items-center gap-3">
                <span className="text-4xl font-bold text-slate-800">{connectivityScore.toFixed(1)}%</span>
                <div className="flex items-center gap-1 text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-md">
                  <TrendingUp className="w-3 h-3" />
                  live
                </div>
              </div>
              <div className="mt-3 text-xs text-slate-500">
                Distance: {totalDistanceKm.toFixed(2)} km
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Card 2: Network Overrides */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
        <h3 className="text-xs font-bold text-slate-400 tracking-wider mb-6">NETWORK OVERRIDES</h3>
        
        {/* Horizontal flex container for toggles */}
        <div className="flex flex-col gap-5 justify-center h-full pb-6">
          
          {/* Toggle 1: Predictive Degradation */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${predictiveDegradation ? 'bg-blue-50 text-blue-600' : 'bg-slate-100 text-slate-500'}`}>
                <Radio className="w-4 h-4" />
              </div>
              <span className="text-sm font-medium text-slate-700">Predictive Degradation</span>
            </div>
            <button 
              onClick={() => onPredictiveDegradationChange(!predictiveDegradation)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${predictiveDegradation ? 'bg-blue-600' : 'bg-slate-200'}`}
            >
              <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${predictiveDegradation ? 'translate-x-6' : 'translate-x-1'}`} />
            </button>
          </div>

          {/* Toggle 3: Crowdsourced Reporting */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${crowdsourcedReporting ? 'bg-blue-50 text-blue-600' : 'bg-slate-100 text-slate-500'}`}>
                <Users className="w-4 h-4" />
              </div>
              <span className="text-sm font-medium text-slate-700">Crowdsourced Reporting</span>
            </div>
            <button 
              onClick={() => onCrowdsourcedReportingChange(!crowdsourcedReporting)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${crowdsourcedReporting ? 'bg-blue-600' : 'bg-slate-200'}`}
            >
              <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${crowdsourcedReporting ? 'translate-x-6' : 'translate-x-1'}`} />
            </button>
          </div>

          {/* Toggle 3: Environmental Hazards */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${environmentalHazards ? 'bg-sky-50 text-sky-600' : 'bg-slate-100 text-slate-500'}`}>
                <CloudRain className="w-4 h-4" />
              </div>
              <span className="text-sm font-medium text-slate-700">Environmental Hazards (Weather)</span>
            </div>
            <button
              onClick={() => onEnvironmentalHazardsChange(!environmentalHazards)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${environmentalHazards ? 'bg-sky-600' : 'bg-slate-200'}`}
            >
              <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${environmentalHazards ? 'translate-x-6' : 'translate-x-1'}`} />
            </button>
          </div>

        </div>
      </div>

      {/* Card 3: Route signal profile — 10 samples along the live path (syncs with trade slider via path recompute). */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
        <h3 className="text-xs font-bold text-slate-400 tracking-wider mb-1">ROUTE SIGNAL PROFILE</h3>
        <p className="text-[11px] text-slate-500 mb-4">10 samples along the current path (0% → 100%). Updates when the reliability slider or route changes.</p>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={forecastData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="time" tick={{ fontSize: 11, fill: "#64748b" }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#64748b" }} />
              <Tooltip />
              <Line
                type="monotone"
                dataKey="signal"
                stroke={predictiveDegradation ? "#ef4444" : "#16a34a"}
                strokeWidth={3}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

    </div>
  );
}
