import React from 'react';
import { Route, Menu, AlertTriangle, Radio } from 'lucide-react';

export default function Sidebar({
  vehicleMode = 'Normal',
  isSOSActive = false,
  isBroadcastActive = false,
  onActivateSos,
  onDeactivateSos,
  onSendFleetBroadcast,
}) {
  return (
    <aside className="h-screen w-56 shrink-0 bg-white/40 backdrop-blur-md border-r border-slate-200/50 flex flex-col py-6 shadow-sm z-10">
      <div className="mb-6 px-4 shrink-0 flex justify-center">
        <Menu className="w-6 h-6 text-slate-800" />
      </div>

      <nav className="flex flex-col gap-4 flex-1 w-full px-3">
        <button
          type="button"
          className="mx-auto p-3 bg-blue-50 rounded-xl text-blue-600 transition-colors shrink-0"
          aria-current="page"
        >
          <Route className="w-5 h-5" />
        </button>

        {vehicleMode === 'Ambulance' && (
          <div className="flex flex-col gap-3 w-full">
            <button
              type="button"
              onClick={isSOSActive ? onDeactivateSos : onActivateSos}
              className={`w-full rounded-xl px-3 py-4 font-bold text-sm text-center shadow-md transition-colors border-2 ${
                isSOSActive
                  ? 'bg-red-700 text-white border-red-800 ring-2 ring-red-400/40'
                  : 'bg-red-600 text-white border-red-700 hover:bg-red-700 active:scale-[0.98]'
              }`}
              title={isSOSActive ? 'Deactivate emergency SOS' : 'Activate emergency SOS'}
              aria-pressed={isSOSActive}
            >
              <span className="flex flex-col items-center gap-1">
                <AlertTriangle className="w-6 h-6 shrink-0" aria-hidden />
                {isSOSActive ? (
                  <span>SOS ACTIVE — TAP TO OFF</span>
                ) : (
                  <span>ACTIVATE EMERGENCY SOS</span>
                )}
              </span>
            </button>

            {isSOSActive && (
              <button
                type="button"
                onClick={onSendFleetBroadcast}
                className={`w-full rounded-xl px-3 py-3 font-bold text-xs text-center shadow-md transition-colors border-2 ${
                  isBroadcastActive
                    ? 'bg-slate-200 text-slate-500 border-slate-300 cursor-not-allowed'
                    : 'bg-blue-600 text-white border-blue-700 hover:bg-blue-700 active:scale-[0.98]'
                }`}
                title="Broadcast to all fleet units"
                disabled={isBroadcastActive}
                aria-pressed={isBroadcastActive}
              >
                <span className="flex flex-col items-center gap-1">
                  <Radio className="w-5 h-5 shrink-0" aria-hidden />
                  SEND FLEET BROADCAST
                </span>
              </button>
            )}
          </div>
        )}
      </nav>
    </aside>
  );
}
