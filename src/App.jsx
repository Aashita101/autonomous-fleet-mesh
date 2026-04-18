import React, { useState } from "react";
import MainLayout from "./layouts/MainLayout";

function App() {
  const [vehicleMode, setVehicleMode] = useState("Normal");

  return (
    <MainLayout vehicleMode={vehicleMode} onVehicleModeChange={setVehicleMode} />
  );
}

export default App;
