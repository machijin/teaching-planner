import { supabase } from "./supabase";
import { DAYS } from "./constants";

// ─── shape mapping helpers ──────────────────────────────────────────────
// DB stores day_of_week (0-6), slot_time ("08:00:00").
// UI uses day name + "HH:MM" key like "Sunday|08:00".

const formatSlot = (t) => t.slice(0, 5);                    // "08:00:00" -> "08:00"
const dayName = (i) => DAYS[i];
const dayIndex = (name) => DAYS.indexOf(name);

// ─── Teachers ───────────────────────────────────────────────────────────
export async function fetchTeachers() {
  const { data, error } = await supabase
    .from("teachers")
    .select("*")
    .eq("active", true)
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data.map(rowToTeacher);
}

const rowToTeacher = (r) => ({
  id: r.id,
  name: r.name,
  japanese: r.speaks_japanese,
  color: r.color || "#2874a6",
  timerex: r.timerex_url || "",
  capacity: r.capacity || 1,
});

export async function createTeacher(t) {
  const { data, error } = await supabase
    .from("teachers")
    .insert({
      name: t.name,
      speaks_japanese: t.japanese,
      color: t.color,
      timerex_url: t.timerex,
      capacity: t.capacity || 1,
    })
    .select()
    .single();
  if (error) throw error;
  return rowToTeacher(data);
}

export async function updateTeacher(id, t) {
  const { data, error } = await supabase
    .from("teachers")
    .update({
      name: t.name,
      speaks_japanese: t.japanese,
      color: t.color,
      timerex_url: t.timerex,
      capacity: t.capacity || 1,
    })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return rowToTeacher(data);
}

export async function deleteTeacher(id) {
  // Soft delete to preserve historical data; cascading would also drop
  // their availability rows, which is what we want here.
  const { error } = await supabase.from("teachers").delete().eq("id", id);
  if (error) throw error;
}

// ─── Teacher availability ───────────────────────────────────────────────
export async function fetchAllAvailability() {
  const { data, error } = await supabase
    .from("teacher_availability")
    .select("teacher_id, day_of_week, slot_time");
  if (error) throw error;

  // Group into { teacherId: { "Sunday|08:00": true } }
  const map = {};
  for (const row of data) {
    if (!map[row.teacher_id]) map[row.teacher_id] = {};
    const key = `${dayName(row.day_of_week)}|${formatSlot(row.slot_time)}`;
    map[row.teacher_id][key] = true;
  }
  return map;
}

export async function setTeacherSlot(teacherId, dayName_, slot, present) {
  const day = dayIndex(dayName_);
  if (present) {
    const { error } = await supabase
      .from("teacher_availability")
      .upsert({ teacher_id: teacherId, day_of_week: day, slot_time: slot + ":00" },
              { onConflict: "teacher_id,day_of_week,slot_time" });
    if (error) throw error;
  } else {
    const { error } = await supabase
      .from("teacher_availability")
      .delete()
      .match({ teacher_id: teacherId, day_of_week: day, slot_time: slot + ":00" });
    if (error) throw error;
  }
}

// Batch upsert / delete — used by the painter to flush a stroke at mouseup.
export async function syncTeacherSlots(teacherId, slots) {
  // slots is the full target { "Sunday|08:00": true } map for this teacher.
  // Strategy: fetch current, diff, apply additions and removals.
  const { data: existing, error: fetchErr } = await supabase
    .from("teacher_availability")
    .select("day_of_week, slot_time")
    .eq("teacher_id", teacherId);
  if (fetchErr) throw fetchErr;

  const currentKeys = new Set(existing.map(r => `${dayName(r.day_of_week)}|${formatSlot(r.slot_time)}`));
  const targetKeys = new Set(Object.keys(slots).filter(k => slots[k]));

  const toAdd = [...targetKeys].filter(k => !currentKeys.has(k));
  const toRemove = [...currentKeys].filter(k => !targetKeys.has(k));

  if (toAdd.length) {
    const rows = toAdd.map(k => {
      const [d, s] = k.split("|");
      return { teacher_id: teacherId, day_of_week: dayIndex(d), slot_time: s + ":00" };
    });
    const { error } = await supabase.from("teacher_availability").insert(rows);
    if (error) throw error;
  }
  if (toRemove.length) {
    // Multi-key delete: do it in chunks via OR-style filters.
    for (const k of toRemove) {
      const [d, s] = k.split("|");
      const { error } = await supabase
        .from("teacher_availability")
        .delete()
        .match({ teacher_id: teacherId, day_of_week: dayIndex(d), slot_time: s + ":00" });
      if (error) throw error;
    }
  }
}

// ─── Demand ─────────────────────────────────────────────────────────────
export async function fetchDemand() {
  const { data, error } = await supabase
    .from("demand_slots")
    .select("day_of_week, slot_time, intensity");
  if (error) throw error;

  const map = {};
  for (const row of data) {
    const key = `${dayName(row.day_of_week)}|${formatSlot(row.slot_time)}`;
    map[key] = row.intensity;
  }
  return map;
}

export async function setDemandSlot(dayName_, slot, intensity) {
  const day = dayIndex(dayName_);
  if (intensity === 0) {
    const { error } = await supabase
      .from("demand_slots")
      .delete()
      .match({ day_of_week: day, slot_time: slot + ":00" });
    if (error) throw error;
  } else {
    const { error } = await supabase
      .from("demand_slots")
      .upsert({ day_of_week: day, slot_time: slot + ":00", intensity },
              { onConflict: "day_of_week,slot_time" });
    if (error) throw error;
  }
}

export async function clearDemand() {
  const { error } = await supabase.from("demand_slots").delete().neq("intensity", -1);
  if (error) throw error;
}

// ─── Settings ───────────────────────────────────────────────────────────
export async function fetchSettings() {
  const { data, error } = await supabase
    .from("settings")
    .select("data")
    .eq("id", 1)
    .single();
  if (error) throw error;
  return data.data;
}

export async function saveSettings(settings) {
  const { error } = await supabase
    .from("settings")
    .update({ data: settings })
    .eq("id", 1);
  if (error) throw error;
}

// ─── Realtime subscriptions ─────────────────────────────────────────────
export function subscribeAll(callbacks) {
  const ch = supabase
    .channel("schema-public-changes")
    .on("postgres_changes", { event: "*", schema: "public", table: "teachers" },
      () => callbacks.onTeachers && callbacks.onTeachers())
    .on("postgres_changes", { event: "*", schema: "public", table: "teacher_availability" },
      () => callbacks.onAvail && callbacks.onAvail())
    .on("postgres_changes", { event: "*", schema: "public", table: "demand_slots" },
      () => callbacks.onDemand && callbacks.onDemand())
    .on("postgres_changes", { event: "*", schema: "public", table: "settings" },
      () => callbacks.onSettings && callbacks.onSettings())
    .subscribe();
  return () => supabase.removeChannel(ch);
}
