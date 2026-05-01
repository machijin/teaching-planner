import { DAYS, SLOTS_30 } from "./constants";

// Aggregate 10-minute demand into a 30-minute slot by taking the max.
export function aggDemand(demandData, day, slot) {
  const [h, m] = slot.split(":").map(Number);
  let max = 0;
  for (let off = 0; off < 30; off += 10) {
    const sub = `${day}|${String(h).padStart(2, "0")}:${String(m + off).padStart(2, "0")}`;
    const v = demandData[sub] || 0;
    if (v > max) max = v;
  }
  return max;
}

export function computeMetrics(teachers, teacherAvail, demandData, settings, removedIds = new Set()) {
  const { intensityMap, jpPreferenceRate, businessHours } = settings;
  const slots = {};
  let totalDemand = 0, totalCap = 0, totalJpDemand = 0, totalJpCap = 0;
  let covered = 0, single = 0, dual = 0, triple = 0, deficit = 0;
  let jpCovered = 0, jpDeficitSlots = 0;
  let bothCovered = 0;
  let bizCount = 0, demandSlots = 0;
  let totalDeficitTeachers = 0, totalJpDeficitTeachers = 0;
  let surplusTeachers = 0;
  let highSurplusSlots = 0;

  for (const day of DAYS) {
    for (const slot of SLOTS_30) {
      const hour = parseInt(slot);
      if (hour < businessHours.start || hour > businessHours.end) continue;
      bizCount++;

      const key = `${day}|${slot}`;
      const active = teachers.filter(t => !removedIds.has(t.id) && teacherAvail[t.id]?.[key]);
      const cap = active.reduce((s, t) => s + (t.capacity || 1), 0);
      const jpActive = active.filter(t => t.japanese);
      const jpCap = jpActive.reduce((s, t) => s + (t.capacity || 1), 0);
      const intensity = aggDemand(demandData, day, slot);
      const dem = intensityMap[intensity] || 0;
      const jpDem = Math.ceil(dem * jpPreferenceRate);
      const surplus = cap - dem;
      const jpSurplus = jpCap - jpDem;

      slots[key] = { cap, dem, surplus, jpCap, jpDem, jpSurplus, jpCount: jpActive.length, intensity, n: active.length };

      totalDemand += dem;
      totalCap += cap;
      totalJpDemand += jpDem;
      totalJpCap += jpCap;

      if (dem > 0) {
        demandSlots++;
        const slotCovered = surplus >= 0;
        const slotJpCovered = jpSurplus >= 0;
        if (slotCovered) { covered++; surplusTeachers += surplus; } else { deficit++; totalDeficitTeachers += -surplus; }
        if (surplus >= 1) single++;
        if (surplus >= 2) dual++;
        if (surplus >= 3) { triple++; highSurplusSlots++; }
        if (slotJpCovered) jpCovered++; else { jpDeficitSlots++; totalJpDeficitTeachers += -jpSurplus; }
        if (slotCovered && slotJpCovered) bothCovered++;
      }
    }
  }

  return {
    slots, totalDemand, totalCap, totalJpDemand, totalJpCap, bizCount, demandSlots,
    coveredPct: demandSlots ? covered / demandSlots : 1,
    singlePct: demandSlots ? single / demandSlots : 1,
    dualPct: demandSlots ? dual / demandSlots : 1,
    triplePct: demandSlots ? triple / demandSlots : 1,
    bothCoveredPct: demandSlots ? bothCovered / demandSlots : 1,
    deficitSlots: deficit,
    deficitTeachers: totalDeficitTeachers,
    surplusTeachers,
    jpCoveragePct: demandSlots ? jpCovered / demandSlots : 1,
    jpDeficitSlots,
    jpDeficitTeachers: totalJpDeficitTeachers,
    jpDemandSlots: demandSlots,
    highSurplusSlots,
    highSurplusPct: demandSlots ? highSurplusSlots / demandSlots : 0,
    weeklyDemandHours: totalDemand * 0.5,
    weeklySupplyHours: totalCap * 0.5,
    weeklyJpDemandHours: totalJpDemand * 0.5,
    weeklyJpSupplyHours: totalJpCap * 0.5,
  };
}

export function teacherCriticality(teachers, teacherAvail, demandData, settings) {
  const base = computeMetrics(teachers, teacherAvail, demandData, settings);
  return teachers.map(t => {
    const without = computeMetrics(teachers, teacherAvail, demandData, settings, new Set([t.id]));
    let sole = 0, jpLost = 0, slotsCovered = 0, addedDeficit = 0;
    for (const key in base.slots) {
      const b = base.slots[key], a = without.slots[key];
      if (b.dem === 0) continue;
      if (b.cap > a.cap) slotsCovered++;
      if (b.surplus >= 0 && a.surplus < 0) sole++;
      if (a.surplus < b.surplus && a.surplus < 0) addedDeficit += (b.surplus < 0 ? b.surplus - a.surplus : -a.surplus);
      if (t.japanese && b.jpSurplus >= 0 && a.jpSurplus < 0) jpLost++;
    }
    return { teacher: t, sole, jpLost, slotsCovered, addedDeficit, score: sole + jpLost * 2 };
  }).sort((a, b) => b.score - a.score || b.addedDeficit - a.addedDeficit);
}

export function worstPair(teachers, teacherAvail, demandData, settings) {
  let worst = null;
  for (let i = 0; i < teachers.length; i++) {
    for (let j = i + 1; j < teachers.length; j++) {
      const m = computeMetrics(teachers, teacherAvail, demandData, settings, new Set([teachers[i].id, teachers[j].id]));
      if (!worst || m.deficitSlots > worst.deficitSlots ||
         (m.deficitSlots === worst.deficitSlots && m.deficitTeachers > worst.deficitTeachers)) {
        worst = {
          ids: [teachers[i].id, teachers[j].id],
          names: [teachers[i].name, teachers[j].name],
          deficitSlots: m.deficitSlots,
          deficitTeachers: m.deficitTeachers,
        };
      }
    }
  }
  return worst;
}

export function expandSeasons(periods) {
  const arr = new Array(53).fill(1.0);
  for (const p of periods) {
    for (let w = p.start; w <= Math.min(p.end, 53); w++) arr[w - 1] = p.multiplier;
  }
  return arr;
}

export function weekOfYear(date = new Date()) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const ys = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d - ys) / 86400000 + 1) / 7);
}

export function levelColor(L, hasDemand) {
  if (!hasDemand) return { bg: "#fafaf8", fg: "#a8a8a0" };
  if (L < 0)   return { bg: "#a03030", fg: "#fff" };
  if (L === 0) return { bg: "#d97706", fg: "#fff" };
  if (L === 1) return { bg: "#ca8a04", fg: "#fff" };
  if (L === 2) return { bg: "#65a30d", fg: "#fff" };
  if (L === 3) return { bg: "#4d7c0f", fg: "#fff" };
  return { bg: "#365314", fg: "#fff" };
}
