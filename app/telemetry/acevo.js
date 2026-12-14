// AC EVO Shared Memory: Local\acevo_pmf_physics / _graphics / _static
//
// Layout nach SharedFileOut (ACE_SharedFileOut_Documentation_v1, Changelog 2026-04), uebereinstimmend gespiegelt in
// den Crates "kerb" (0.5.0, src/ac_evo/structs.rs) und "acevo-shared-memory" (0.2.0, wrapper.hpp).
// Packing: kerb sagt "kein #pragma pack", wrapper.hpp nutzt pack(4). Das betrifft nur car_ids (das letzte Feld
// der Graphics-Seite) – alle Felder davor liegen in beiden Faellen gleich. Im Spiel gemessen: pack(4) stimmt, die
// Spieler-ID steht bei Byte 3940 (mit pack(8) waere es 3944 und keine ID passte -> keine anderen Fahrzeuge).
//
//   node telemetry/acevo.js            Selbsttest der Layouts + einmal live lesen (wenn das Spiel laeuft)
//   node telemetry/acevo.js --watch    live mitlesen
"use strict";
const { struct, def } = require("./layout");

// ------------------------------------------------------------------ Layouts
const PHYSICS = struct("SPageFilePhysicsEvo", [
  ["packetId", "i32"], ["gas", "f32"], ["brake", "f32"], ["fuel", "f32"], ["gear", "i32"], ["rpms", "i32"],
  ["steerAngle", "f32"], ["speedKmh", "f32"], ["velocity", ["f32", 3]], ["accG", ["f32", 3]],
  ["wheelSlip", ["f32", 4]], ["wheelLoad", ["f32", 4]], ["wheelsPressure", ["f32", 4]], ["wheelAngularSpeed", ["f32", 4]],
  ["tyreWear", ["f32", 4]], ["tyreDirtyLevel", ["f32", 4]], ["tyreCoreTemperature", ["f32", 4]], ["camberRAD", ["f32", 4]],
  ["suspensionTravel", ["f32", 4]], ["drs", "f32"], ["tc", "f32"], ["heading", "f32"], ["pitch", "f32"], ["roll", "f32"],
  ["cgHeight", "f32"], ["carDamage", ["f32", 5]], ["numberOfTyresOut", "i32"], ["pitLimiterOn", "i32"], ["abs", "f32"],
  ["kersCharge", "f32"], ["kersInput", "f32"], ["autoShifterOn", "i32"], ["rideHeight", ["f32", 2]], ["turboBoost", "f32"],
  ["ballast", "f32"], ["airDensity", "f32"], ["airTemp", "f32"], ["roadTemp", "f32"], ["localAngularVel", ["f32", 3]],
  ["finalFF", "f32"], ["performanceMeter", "f32"], ["engineBrake", "i32"], ["ersRecoveryLevel", "i32"],
  ["ersPowerLevel", "i32"], ["ersHeatCharging", "i32"], ["ersIsCharging", "i32"], ["kersCurrentKJ", "f32"],
  ["drsAvailable", "i32"], ["drsEnabled", "i32"], ["brakeTemp", ["f32", 4]], ["clutch", "f32"],
  ["tyreTempI", ["f32", 4]], ["tyreTempM", ["f32", 4]], ["tyreTempO", ["f32", 4]], ["isAIControlled", "i32"],
  ["tyreContactPoint", ["f32", 4, 3]], ["tyreContactNormal", ["f32", 4, 3]], ["tyreContactHeading", ["f32", 4, 3]],
  ["brakeBias", "f32"], ["localVelocity", ["f32", 3]], ["P2PActivations", "i32"], ["P2PStatus", "i32"],
  ["currentMaxRpm", "i32"], ["mz", ["f32", 4]], ["fx", ["f32", 4]], ["fy", ["f32", 4]], ["slipRatio", ["f32", 4]],
  ["slipAngle", ["f32", 4]], ["tcinAction", "i32"], ["absInAction", "i32"], ["suspensionDamage", ["f32", 4]],
  ["tyreTemp", ["f32", 4]], ["waterTemp", "f32"], ["brakeTorque", ["f32", 4]], ["frontBrakeCompound", "i32"],
  ["rearBrakeCompound", "i32"], ["padLife", ["f32", 4]], ["discLife", ["f32", 4]], ["ignitionOn", "i32"],
  ["starterEngineOn", "i32"], ["isEngineRunning", "i32"], ["kerbVibration", "f32"], ["slipVibrations", "f32"],
  ["roadVibrations", "f32"], ["absVibrations", "f32"],
]);

const TYRE = def("SMEvoTyreState", [
  ["slip", "f32"], ["lock", "bool"], ["pressure", "f32"], ["temperatureC", "f32"], ["brakeTemperatureC", "f32"],
  ["brakePressure", "f32"], ["temperatureLeft", "f32"], ["temperatureCenter", "f32"], ["temperatureRight", "f32"],
  ["compoundFront", "char[33]"], ["compoundRear", "char[33]"], ["normalizedPressure", "f32"],
  ["normalizedTemperatureLeft", "f32"], ["normalizedTemperatureCenter", "f32"], ["normalizedTemperatureRight", "f32"],
  ["brakeNormalizedTemperature", "f32"], ["normalizedTemperatureCore", "f32"], ["_pad", ["u8", 128]],
]);
const DAMAGE = def("SMEvoDamageState", [
  ["front", "f32"], ["rear", "f32"], ["left", "f32"], ["right", "f32"], ["center", "f32"],
  ["suspensionLF", "f32"], ["suspensionRF", "f32"], ["suspensionLR", "f32"], ["suspensionRR", "f32"], ["_pad", ["u8", 92]],
]);
const PIT = def("SMEvoPitInfo", [
  ["damage", "i8"], ["fuel", "i8"], ["tyresLF", "i8"], ["tyresRF", "i8"], ["tyresLR", "i8"], ["tyresRR", "i8"], ["_pad", ["u8", 58]],
]);
const ELECTRONICS = def("SMEvoElectronics", [
  ["tcLevel", "i8"], ["tcCutLevel", "i8"], ["absLevel", "i8"], ["escLevel", "i8"], ["ebbLevel", "i8"], ["brakeBias", "f32"],
  ["engineMapLevel", "i8"], ["turboLevel", "f32"], ["ersDeploymentMap", "i8"], ["ersRechargeMap", "f32"],
  ["isErsHeatChargingOn", "bool"], ["isErsOvertakeModeOn", "bool"], ["isDrsOpen", "bool"], ["diffPowerLevel", "i8"],
  ["diffCoastLevel", "i8"], ["frontBumpDamperLevel", "i8"], ["frontReboundDamperLevel", "i8"], ["rearBumpDamperLevel", "i8"],
  ["rearReboundDamperLevel", "i8"], ["isIgnitionOn", "bool"], ["isPitlimiterOn", "bool"], ["activePerformanceMode", "i8"],
  ["_pad", ["u8", 88]],
]);
const INSTRUMENTATION = def("SMEvoInstrumentation", [
  ["mainLightStage", "i8"], ["specialLightStage", "i8"], ["cockpitLightStage", "i8"], ["wiperLevel", "i8"],
  ["rainLights", "bool"], ["directionLightLeft", "bool"], ["directionLightRight", "bool"], ["flashingLights", "bool"],
  ["warningLights", "bool"], ["selectedDisplayIndex", "i8"], ["displayCurrentPageIndex", ["i8", 16]],
  ["areHeadlightsVisible", "bool"], ["_pad", ["u8", 101]],
]);
const SESSION = def("SMEvoSessionState", [
  ["phaseName", "char[33]"], ["timeLeft", "char[15]"], ["timeLeftMs", "i32"], ["waitTime", "char[15]"], ["totalLap", "i32"],
  ["currentLap", "i32"], ["lightsOn", "i32"], ["lightsMode", "i32"], ["lapLengthKm", "f32"], ["endSessionFlag", "i32"],
  ["timeToNextSession", "char[15]"], ["disconnectedFromServer", "bool"], ["restartSeasonEnabled", "bool"],
  ["uiEnableDrive", "bool"], ["uiEnableSetup", "bool"], ["isReadyToNextBlinking", "bool"], ["showWaitingForPlayers", "bool"],
  ["_pad", ["u8", 143]],
]);
const TIMING = def("SMEvoTimingState", [
  ["currentLaptime", "char[15]"], ["deltaCurrent", "char[15]"], ["deltaCurrentP", "i32"], ["lastLaptime", "char[15]"],
  ["deltaLast", "char[15]"], ["deltaLastP", "i32"], ["bestLaptime", "char[15]"], ["idealLaptime", "char[15]"],
  ["totalTime", "char[15]"], ["isInvalid", "bool"], ["_pad", ["u8", 138]],
]);
const ASSISTS = def("SMEvoAssistsState", [
  ["autoGear", "u8"], ["autoBlip", "u8"], ["autoClutch", "u8"], ["autoClutchOnStart", "u8"], ["manualIgnitionEStart", "u8"],
  ["autoPitLimiter", "u8"], ["standingStartAssist", "u8"], ["autoSteer", "f32"], ["arcadeStabilityControl", "f32"],
  ["_pad", ["u8", 48]],
]);

const GRAPHICS = struct("SPageFileGraphicEvo", [
  ["packetId", "i32"], ["status", "i32"], ["focusedCarIdA", "u64"], ["focusedCarIdB", "u64"], ["playerCarIdA", "u64"],
  ["playerCarIdB", "u64"], ["rpm", "u16"], ["isRpmLimiterOn", "bool"], ["isChangeUpRpm", "bool"], ["isChangeDownRpm", "bool"],
  ["tcActive", "bool"], ["absActive", "bool"], ["escActive", "bool"], ["launchActive", "bool"], ["isIgnitionOn", "bool"],
  ["isEngineRunning", "bool"], ["kersIsCharging", "bool"], ["isWrongWay", "bool"], ["isDrsAvailable", "bool"],
  ["batteryIsCharging", "bool"], ["isMaxKjPerLapReached", "bool"], ["isMaxChargeKjPerLapReached", "bool"],
  ["displaySpeedKmh", "i16"], ["displaySpeedMph", "i16"], ["displaySpeedMs", "i16"], ["pitspeedingDelta", "f32"],
  ["gearInt", "i16"], ["rpmPercent", "f32"], ["gasPercent", "f32"], ["brakePercent", "f32"], ["handbrakePercent", "f32"],
  ["clutchPercent", "f32"], ["steeringPercent", "f32"], ["ffbStrength", "f32"], ["carFfbMultiplier", "f32"],
  ["waterTemperaturePercent", "f32"], ["waterPressureBar", "f32"], ["fuelPressureBar", "f32"], ["waterTemperatureC", "i8"],
  ["airTemperatureC", "i8"], ["oilTemperatureC", "f32"], ["oilPressureBar", "f32"], ["exhaustTemperatureC", "f32"],
  ["gForcesX", "f32"], ["gForcesY", "f32"], ["gForcesZ", "f32"], ["turboBoost", "f32"], ["turboBoostLevel", "f32"],
  ["turboBoostPerc", "f32"], ["steerDegrees", "i32"], ["currentKm", "f32"], ["totalKm", "u32"], ["totalDrivingTimeS", "u32"],
  ["timeOfDayHours", "i32"], ["timeOfDayMinutes", "i32"], ["timeOfDaySeconds", "i32"], ["deltaTimeMs", "i32"],
  ["currentLapTimeMs", "i32"], ["predictedLapTimeMs", "i32"], ["fuelLiterCurrentQuantity", "f32"],
  ["fuelLiterCurrentQuantityPercent", "f32"], ["fuelLiterPerKm", "f32"], ["kmPerFuelLiter", "f32"], ["currentTorque", "f32"],
  ["currentBhp", "i32"], ["tyreLF", TYRE], ["tyreRF", TYRE], ["tyreLR", TYRE], ["tyreRR", TYRE], ["npos", "f32"],
  ["kersChargePerc", "f32"], ["kersCurrentPerc", "f32"], ["controlLockTime", "f32"], ["carDamage", DAMAGE],
  ["carLocation", "i32"], ["pitInfo", PIT], ["fuelLiterUsed", "f32"], ["fuelLiterPerLap", "f32"],
  ["lapsPossibleWithFuel", "f32"], ["batteryTemperature", "f32"], ["batteryVoltage", "f32"],
  ["instantaneousFuelLiterPerKm", "f32"], ["instantaneousKmPerFuelLiter", "f32"], ["gearRpmWindow", "f32"],
  ["instrumentation", INSTRUMENTATION], ["instrumentationMinLimit", INSTRUMENTATION], ["instrumentationMaxLimit", INSTRUMENTATION],
  ["electronics", ELECTRONICS], ["electronicsMinLimit", ELECTRONICS], ["electronicsMaxLimit", ELECTRONICS],
  ["electronicsIsModifiable", ELECTRONICS], ["totalLapCount", "i32"], ["currentPos", "u32"], ["totalDrivers", "u32"],
  ["lastLaptimeMs", "i32"], ["bestLaptimeMs", "i32"], ["flag", "i32"], ["globalFlag", "i32"], ["maxGears", "u32"],
  ["engineType", "i32"], ["hasKers", "bool"], ["isLastLap", "bool"], ["performanceModeName", "char[33]"],
  ["diffCoastRawValue", "f32"], ["diffPowerRawValue", "f32"], ["raceCutGainedTimeMs", "i32"], ["distanceToDeadline", "i32"],
  ["raceCutCurrentDelta", "f32"], ["sessionState", SESSION], ["timingState", TIMING], ["playerPing", "i32"],
  ["playerLatency", "i32"], ["playerCpuUsage", "i32"], ["playerCpuUsageAvg", "i32"], ["playerQos", "i32"],
  ["playerQosAvg", "i32"], ["playerFps", "i32"], ["playerFpsAvg", "i32"], ["driverName", "char[33]"],
  ["driverSurname", "char[33]"], ["carModelName", "char[33]"], ["isInPitBox", "bool"], ["isInPitLane", "bool"],
  ["isValidLap", "bool"], ["carCoordinates", ["f32", 60, 3]], ["gapAhead", "f32"], ["gapBehind", "f32"],
  ["activeCars", "u8"], ["fuelPerLap", "f32"], ["fuelEstimatedLaps", "f32"], ["assistsState", ASSISTS], ["maxFuel", "f32"],
  ["maxTurboBoost", "f32"], ["useSingleCompound", "bool"], ["carIds", ["u64", 60, 2]],
], 4);

const STATIC = struct("SPageFileStaticEvo", [
  ["smVersion", "char[15]"], ["acEvoVersion", "char[15]"], ["session", "i32"], ["sessionName", "char[33]"],
  ["eventId", "u8"], ["sessionId", "u8"], ["startingGrip", "i32"], ["startingAmbientTemperatureC", "f32"],
  ["startingGroundTemperatureC", "f32"], ["isStaticWeather", "bool"], ["isTimedRace", "bool"], ["isOnline", "bool"],
  ["numberOfSessions", "i32"], ["nation", "char[33]"], ["longitude", "f32"], ["latitude", "f32"], ["track", "char[33]"],
  ["trackConfiguration", "char[33]"], ["trackLengthM", "f32"],
]);

const STATUS = ["off", "replay", "live", "pause"];
const FLAGS = ["none", "white", "green", "red", "blue", "yellow", "black", "black_white", "checkered", "orange_circle", "red_yellow"];

// Groessen, die beide Quellen festschreiben (static_assert in wrapper.hpp, Tests in kerb)
const EXPECTED_SIZES = { SMEvoTyreState: 256, SMEvoDamageState: 128, SMEvoPitInfo: 64, SMEvoElectronics: 128,
  SMEvoInstrumentation: 128, SMEvoSessionState: 256, SMEvoTimingState: 256, SMEvoAssistsState: 64 };
function selfTest() {
  const problems = [];
  for (const d of [TYRE, DAMAGE, PIT, ELECTRONICS, INSTRUMENTATION, SESSION, TIMING, ASSISTS]) {
    if (d.__layout.size !== EXPECTED_SIZES[d.name]) problems.push(`${d.name}: ${d.__layout.size} statt ${EXPECTED_SIZES[d.name]}`);
  }
  return problems;
}

// ------------------------------------------------------------------ Lesen (Windows, ueber koffi)
let k32 = null;
function kernel32() {
  if (k32) return k32;
  const koffi = require("koffi");
  const lib = koffi.load("kernel32.dll");
  k32 = {
    koffi,
    OpenFileMappingW: lib.func("void* __stdcall OpenFileMappingW(uint32 access, int inherit, str16 name)"),
    MapViewOfFile: lib.func("void* __stdcall MapViewOfFile(void* h, uint32 access, uint32 hi, uint32 lo, size_t size)"),
    UnmapViewOfFile: lib.func("int __stdcall UnmapViewOfFile(void* p)"),
    CloseHandle: lib.func("int __stdcall CloseHandle(void* h)"),
  };
  return k32;
}
const FILE_MAP_READ = 0x0004;

class Page {
  constructor(name, layout) { this.name = name; this.layout = layout; this.handle = null; this.view = null; }
  open() {
    if (this.view) return true;
    const k = kernel32();
    const h = k.OpenFileMappingW(FILE_MAP_READ, 0, this.name);
    if (!h) return false;
    const v = k.MapViewOfFile(h, FILE_MAP_READ, 0, 0, this.layout.size);
    if (!v) { k.CloseHandle(h); return false; }
    this.handle = h; this.view = v;
    return true;
  }
  close() {
    if (!this.view) return;
    const k = kernel32();
    k.UnmapViewOfFile(this.view); k.CloseHandle(this.handle);
    this.view = this.handle = null;
  }
  // Kopie der Seite (das Spiel schreibt waehrenddessen weiter: packetId vorher/nachher vergleichen)
  snapshot() {
    if (!this.open()) return null;
    const k = kernel32();
    for (let i = 0; i < 3; i++) {
      const buf = Buffer.from(k.koffi.decode(this.view, k.koffi.array("uint8", this.layout.size, "Typed")));
      if (this.layout.fields[0].name !== "packetId") return buf;
      const after = k.koffi.decode(this.view, "int32");
      if (after === buf.readInt32LE(0)) return buf;
    }
    return Buffer.from(k.koffi.decode(this.view, k.koffi.array("uint8", this.layout.size, "Typed")));
  }
  read() { const b = this.snapshot(); return b ? this.layout.read(b) : null; }
}

class AcEvoTelemetry {
  constructor() {
    this.physics = new Page("Local\\acevo_pmf_physics", PHYSICS);
    this.graphics = new Page("Local\\acevo_pmf_graphics", GRAPHICS);
    this.static = new Page("Local\\acevo_pmf_static", STATIC);
    this.staticData = null;
    this.lastStaticRead = 0;
    this.lastPacket = -1;
    this.stalls = 0;
  }
  // Kompakter Zustand fuer die Seiten; null, wenn das Spiel nicht laeuft
  poll() {
    const p = this.physics.read();
    if (!p) return null;
    const g = this.graphics.read();
    const now = Date.now();
    if (!this.staticData || now - this.lastStaticRead > 5000) { this.staticData = this.static.read(); this.lastStaticRead = now; }
    const s = this.staticData || {};
    // steht packetId still, ist das Spiel im Menue oder pausiert
    this.stalls = p.packetId === this.lastPacket ? this.stalls + 1 : 0;
    // Spiel beendet? Unser offener Griff haelt den Speicher am Leben (sonst ewig die letzten Werte): nach 5 s
    // Stillstand schliessen und neu oeffnen; laeuft das Spiel nicht mehr, schlaegt das Oeffnen fehl -> null
    if (this.stalls > 0 && this.stalls % 300 === 0) { this.close(); if (!this.physics.open()) return null; }
    this.lastPacket = p.packetId;
    const r1 = (v) => Math.round(v * 10) / 10;
    const tyres = g ? [g.tyreLF, g.tyreRF, g.tyreLR, g.tyreRR] : [];
    // Position des Spielers: Eintrag in carCoordinates, dessen _carIds zu playerCarId passt (sonst 0)
    let pi = 0;
    if (g && g.carIds) for (let i = 0; i < 60; i++) {
      const id = g.carIds[i];
      if (id && String(id[0]) === String(g.playerCarIdA) && String(id[1]) === String(g.playerCarIdB)) { pi = i; break; }
    }
    const cc = g && g.carCoordinates ? g.carCoordinates[pi] : null;
    // andere Fahrzeuge (Multiplayer/KI): uebrige belegte Eintraege, [x, z] auf 0,1 m
    const others = [];
    if (g && g.carIds && g.carCoordinates) for (let i = 0; i < Math.min(60, g.activeCars || 0); i++) {
      if (i === pi) continue; const id = g.carIds[i], c2 = g.carCoordinates[i];
      if (!id || (String(id[0]) === "0" && String(id[1]) === "0") || !c2 || (c2[0] === 0 && c2[2] === 0)) continue;
      others.push([Math.round(c2[0] * 10) / 10, Math.round(c2[2] * 10) / 10]);
    }
    return {
      source: "acevo",
      others,
      pos: cc ? { x: Math.round(cc[0] * 100) / 100, y: Math.round(cc[1] * 100) / 100, z: Math.round(cc[2] * 100) / 100,
        heading: Math.round(p.heading * 1000) / 1000, idx: pi } : null,
      status: g ? STATUS[g.status] || String(g.status) : "unknown",
      moving: this.stalls < 30,
      car: {
        model: g ? g.carModelName : "",
        speed: Math.round(p.speedKmh),
        rpm: p.rpms,
        maxRpm: p.currentMaxRpm,
        rpmPercent: g ? r1(g.rpmPercent) : 0,
        gear: p.gear - 1,                // physics: 0 = R, 1 = N, 2 = 1. Gang -> hier -1 = R, 0 = N
        maxGears: g ? g.maxGears : 0,
        gas: r1(p.gas), brake: r1(p.brake), clutch: r1(p.clutch), steer: r1(p.steerAngle),
        shiftUp: g ? g.isChangeUpRpm : false, limiter: g ? g.isRpmLimiterOn : false,
        tc: g ? g.tcActive : false, abs: g ? g.absActive : false,
        fuel: r1(p.fuel), fuelPerLap: g ? r1(g.fuelPerLap) : 0, fuelLaps: g ? r1(g.fuelEstimatedLaps) : 0,
        lights: g ? g.instrumentation.mainLightStage > 0 : false,
        // Fahrmodus (z. B. AMG Dynamic Select) und Fahrhilfen-Stufen fuer die Einblendung beim Umschalten
        mode: g ? { idx: g.electronics.activePerformanceMode, name: String(g.performanceModeName || "").trim(), max: g.electronicsMaxLimit.activePerformanceMode,
          tc: g.electronics.tcLevel, abs: g.electronics.absLevel, esc: g.electronics.escLevel, map: g.electronics.engineMapLevel } : null, boost: r1(p.turboBoost), waterC: r1(p.waterTemp), oilC: g ? r1(g.oilTemperatureC) : 0,
        // Verbrauch und Strecke (Bordcomputer): l/100 km im Schnitt, Reichweite aus Tankinhalt, Tageskilometer, Gesamt
        fuelMax: g ? r1(g.maxFuel) : 0, lp100: g && g.fuelLiterPerKm > 0 ? r1(g.fuelLiterPerKm * 100) : 0,
        rangeKm: g && g.fuelLiterPerKm > 0.001 ? Math.round(p.fuel / g.fuelLiterPerKm) : 0,
        tripKm: g ? r1(g.currentKm) : 0, odoKm: g ? g.totalKm : 0, driveS: g ? g.totalDrivingTimeS : 0,
        oilBar: g ? r1(g.oilPressureBar) : 0,
        // Fahrzeug-App: Motor (Abgas, Wasser- und Kraftstoffdruck, Leistung in PS und Drehmoment in Nm, Ladedruck)
        // und Elektronik (Bremsbalance vorne 0..1, Turbo- und Diff-Stufen mit ihrem Hoechstwert; 0 = nicht verstellbar)
        egtC: g ? Math.round(g.exhaustTemperatureC) : 0, waterBar: g ? r1(g.waterPressureBar) : 0, fuelBar: g ? r1(g.fuelPressureBar) : 0,
        bhp: g ? g.currentBhp : 0, nm: g ? Math.round(g.currentTorque) : 0, boostMax: g ? r1(g.maxTurboBoost) : 0,
        elec: g ? { bb: Math.round(g.electronics.brakeBias * 1000) / 1000, turbo: r1(g.electronics.turboLevel), turboMax: r1(g.electronicsMaxLimit.turboLevel),
          diffP: g.electronics.diffPowerLevel, diffPMax: g.electronicsMaxLimit.diffPowerLevel,
          diffC: g.electronics.diffCoastLevel, diffCMax: g.electronicsMaxLimit.diffCoastLevel, ebb: g.electronics.ebbLevel, ebbMax: g.electronicsMaxLimit.ebbLevel,
          tcMax: g.electronicsMaxLimit.tcLevel, absMax: g.electronicsMaxLimit.absLevel, escMax: g.electronicsMaxLimit.escLevel, mapMax: g.electronicsMaxLimit.engineMapLevel } : null,
        // fuer Mitteilungen: Boxengassen-Begrenzer, Boxengasse, falsche Richtung, Schaden (0..1, groesster Wert)
        pitLim: g ? !!g.electronics.isPitlimiterOn : false, inPit: g ? !!(g.isInPitLane || g.isInPitBox) : false,
        wrongWay: g ? !!g.isWrongWay : false,
        damage: g && g.carDamage ? r1(Math.max(g.carDamage.front, g.carDamage.rear, g.carDamage.left, g.carDamage.right, g.carDamage.center)) : 0,
      },
      // Wetter fuer das Wetter-Widget: Luft und Asphalt jetzt, Scheibenwischer/Regenlicht als Regen-Hinweis,
      // Startwerte und "festes Wetter" aus den statischen Daten
      wx: {
        airC: r1(p.airTemp), roadC: r1(p.roadTemp), wiper: g ? g.instrumentation.wiperLevel : 0, rainLights: g ? !!g.instrumentation.rainLights : false,
        grip: s.startingGrip, fixed: !!s.isStaticWeather, airC0: r1(s.startingAmbientTemperatureC), roadC0: r1(s.startingGroundTemperatureC),
      },
      g: { lat: r1(p.accG[0]), vert: r1(p.accG[1]), lon: r1(p.accG[2]) },
      tyres: tyres.map((t, i) => ({
        tempC: Math.round(p.tyreCoreTemperature[i]), pressure: r1(p.wheelsPressure[i]), wear: r1(p.tyreWear[i]),
        brakeC: Math.round(p.brakeTemp[i]), compound: t.compoundFront,
        // innen/mitte/aussen (Sturz), Sturz in Grad, Schmutz, Restleben von Belag und Scheibe (0..1)
        tI: Math.round(p.tyreTempI[i]), tM: Math.round(p.tyreTempM[i]), tO: Math.round(p.tyreTempO[i]),
        camber: Math.round(p.camberRAD[i] * 57.2958 * 10) / 10, dirt: Math.round(p.tyreDirtyLevel[i] * 100) / 100,
        pad: Math.round(p.padLife[i] * 1000) / 1000, disc: Math.round(p.discLife[i] * 1000) / 1000,
      })),
      lap: g ? {
        current: g.currentLapTimeMs, last: g.lastLaptimeMs, best: g.bestLaptimeMs, predicted: g.predictedLapTimeMs,
        delta: g.deltaTimeMs, lap: g.sessionState.currentLap, laps: g.totalLapCount, valid: g.isValidLap,
        pos: g.currentPos, drivers: g.totalDrivers, npos: Math.round(g.npos * 1000) / 1000,
        gapAhead: r1(g.gapAhead), gapBehind: r1(g.gapBehind),
      } : null,
      session: { track: s.track || "", layout: s.trackConfiguration || "", name: s.sessionName || "",
        flag: g ? FLAGS[g.flag] || String(g.flag) : "none", timeLeft: g ? g.sessionState.timeLeft : "", lastLap: g ? !!g.isLastLap : false,
        version: s.acEvoVersion || "", sm: s.smVersion || "",
        clock: g ? [g.timeOfDayHours, g.timeOfDayMinutes, g.timeOfDaySeconds] : null },
    };
  }
  close() { this.physics.close(); this.graphics.close(); this.static.close(); }
}

module.exports = { AcEvoTelemetry, PHYSICS, GRAPHICS, STATIC, selfTest };

// ------------------------------------------------------------------ Kommandozeile
if (require.main === module) {
  const problems = selfTest();
  console.log(`Layouts: physics ${PHYSICS.size} B, graphics ${GRAPHICS.size} B, static ${STATIC.size} B`);
  console.log(problems.length ? "Selbsttest FEHLER:\n  " + problems.join("\n  ") : "Selbsttest: Teilgroessen stimmen (256/128/64 …)");
  for (const f of ["gearInt", "rpmPercent", "tyreLF", "carDamage", "instrumentation", "electronics", "currentPos",
    "sessionState", "timingState", "driverName", "carModelName", "carCoordinates", "assistsState", "carIds"])
    console.log(`  graphics.${f} @ ${GRAPHICS.offsetOf(f)}`);
  const t = new AcEvoTelemetry();
  const once = () => {
    const st = t.poll();
    if (!st) { console.log("Spiel laeuft nicht (keine Shared Memory)"); return false; }
    console.log(JSON.stringify(st));
    return true;
  };
  if (process.argv.includes("--watch")) setInterval(once, 500);
  else { once(); t.close(); }
  if (problems.length) process.exitCode = 1;
}
