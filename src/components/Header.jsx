import React, { useEffect, useRef, useState } from "react";
import { Bell, User } from "lucide-react";

/**
 * Top bar: title + alert history (bell) + vehicle class selector (avatar).
 * Architectural note: routing policy (SOS / ambulance) is owned by parent state;
 * this component only surfaces UX controls and forwards `vehicleMode` upward.
 */
export default function Header({
  notificationHistory = [],
  vehicleMode = "Normal",
  broadcastAt = null,
  onVehicleModeChange = () => {},
}) {
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [vehicleOpen, setVehicleOpen] = useState(false);
  const alertsRef = useRef(null);
  const vehicleRef = useRef(null);

  const [clock, setClock] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  /** Blue dot + pulse only after an emergency broadcast, not for generic telemetry. */
  const showBroadcastBellDot =
    broadcastAt != null && clock - broadcastAt < 30_000;

  useEffect(() => {
    function handlePointerDown(event) {
      const t = event.target;
      if (alertsRef.current && !alertsRef.current.contains(t)) setAlertsOpen(false);
      if (vehicleRef.current && !vehicleRef.current.contains(t)) setVehicleOpen(false);
    }
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  return (
    <header className="h-16 px-8 flex items-center justify-between border-b border-slate-200/60 bg-transparent">
      <div className="flex items-center gap-4">
        <h1 className="text-xl font-semibold text-slate-800 tracking-tight">Architectural Flow</h1>
        <span className="px-2.5 py-1 text-xs font-semibold bg-blue-100 text-blue-700 rounded-full tracking-wide">
          NETWORK-AWARE V2.4
        </span>
      </div>

      <div className="flex items-center gap-4">
        {/* Alert history dropdown (replaces static bell) */}
        <div className="relative" ref={alertsRef}>
          <button
            type="button"
            onClick={() => setAlertsOpen((o) => !o)}
            className={`relative text-slate-500 hover:text-slate-800 transition-colors p-1 rounded-lg hover:bg-slate-100 ${
              showBroadcastBellDot ? "animate-pulse text-blue-600" : ""
            }`}
            aria-expanded={alertsOpen}
            aria-haspopup="listbox"
          >
            <Bell className="w-5 h-5" />
            {showBroadcastBellDot && (
              <span className="absolute top-0 right-0 w-2 h-2 bg-blue-600 rounded-full border border-slate-50" />
            )}
          </button>
          {alertsOpen && (
            <div className="absolute right-0 mt-2 w-80 max-h-72 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg z-[800] py-2 text-left">
              <div className="px-3 pb-2 text-[10px] font-bold text-slate-400 tracking-wider">ALERT HISTORY</div>
              {notificationHistory.length === 0 ? (
                <p className="px-3 py-2 text-sm text-slate-500">No system alerts yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {notificationHistory.map((entry) => (
                    <li key={entry.id} className="px-3 py-2 text-sm text-slate-700">
                      {entry.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Vehicle class selector (replaces profile avatar) */}
        <div className="relative" ref={vehicleRef}>
          <button
            type="button"
            onClick={() => setVehicleOpen((o) => !o)}
            className="flex items-center justify-center w-9 h-9 rounded-full bg-slate-200 border border-slate-300 hover:bg-slate-300 transition-colors"
            aria-expanded={vehicleOpen}
            aria-haspopup="listbox"
            title="Vehicle class"
          >
            <User className="w-4 h-4 text-slate-600" />
          </button>
          {vehicleOpen && (
            <div
              className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-200 bg-white shadow-lg z-[800] py-1 text-left"
              role="listbox"
              aria-label="Vehicle mode"
              onMouseDown={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                role="option"
                aria-selected={vehicleMode === "Normal"}
                className={`w-full text-left px-3 py-2 text-sm hover:bg-slate-50 ${vehicleMode === "Normal" ? "font-semibold text-blue-700 bg-blue-50/50" : "text-slate-700"}`}
                onClick={() => {
                  onVehicleModeChange("Normal");
                  setVehicleOpen(false);
                }}
              >
                Normal AV
              </button>
              <button
                type="button"
                role="option"
                aria-selected={vehicleMode === "Ambulance"}
                className={`w-full text-left px-3 py-2 text-sm hover:bg-slate-50 ${vehicleMode === "Ambulance" ? "font-semibold text-red-700 bg-red-50/50" : "text-slate-700"}`}
                onClick={() => {
                  onVehicleModeChange("Ambulance");
                  setVehicleOpen(false);
                }}
              >
                Ambulance
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
