// Schreibt Rundendaten mit (zum Pruefen von Rundenzeit, Delta, Position): eine Zeile pro 250 ms und bei jedem
// Rundenwechsel eine Markierung.   node telemetry/laplog.js > laps.log
"use strict";
const { AcEvoTelemetry } = require("./acevo");
const t = new AcEvoTelemetry();
let lastLap = null, lastSession = "";
setInterval(() => {
  const p = t.physics.read(), g = t.graphics.read();
  if (!p || !g) return;
  const s = t.static.read() || {};
  const session = `${s.sessionName}|${s.track}|${s.trackConfiguration}|${s.session}`;
  if (session !== lastSession) { console.log(`# SESSION ${session} status=${g.status}`); lastSession = session; }
  if (lastLap !== null && g.sessionState.currentLap !== lastLap)
    console.log(`# LAP ${lastLap} -> ${g.sessionState.currentLap} last=${g.lastLaptimeMs} best=${g.bestLaptimeMs} timing.last='${g.timingState.lastLaptime}' best='${g.timingState.bestLaptime}'`);
  lastLap = g.sessionState.currentLap;
  console.log([new Date().toISOString().slice(11, 23), `st=${g.status}`, `kmh=${p.speedKmh.toFixed(0)}`,
    `cur=${g.currentLapTimeMs}`, `pred=${g.predictedLapTimeMs}`, `delta=${g.deltaTimeMs}`, `last=${g.lastLaptimeMs}`,
    `best=${g.bestLaptimeMs}`, `lap=${g.sessionState.currentLap}/${g.sessionState.totalLap} cnt=${g.totalLapCount}`,
    `pos=${g.currentPos}/${g.totalDrivers}`, `npos=${g.npos.toFixed(3)}`, `valid=${g.isValidLap}`,
    `loc=${g.carLocation}`, `flag=${g.flag}`, `phase='${g.sessionState.phaseName}'`, `left='${g.sessionState.timeLeft}'`,
    `t.cur='${g.timingState.currentLaptime}'`, `t.dcur='${g.timingState.deltaCurrent}'`, `t.inv=${g.timingState.isInvalid}`].join(" "));
}, 250);
