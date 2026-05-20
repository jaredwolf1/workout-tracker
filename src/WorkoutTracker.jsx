import { useState, useEffect, useCallback } from "react";
import { supabase } from "./supabase.js";

// ─── Workout Plan ───────────────────────────────────────────────────────────

const WORKOUT_PLAN = {
  "Day 1": {
    label: "Lower + Push",
    accent: "#2563eb",
    supersets: [
      {
        name: "Superset A",
        exercises: [
          { id: "d1_squat", name: "Back Squat", sets: "4", reps: "5–8", muscles: "Quads, Glutes, Core" },
          { id: "d1_pullup", name: "Pull-ups", sets: "4", reps: "6–10", muscles: "Back, Biceps" },
        ],
      },
      {
        name: "Superset B",
        exercises: [
          { id: "d1_bench", name: "Bench Press", sets: "3", reps: "6–10", muscles: "Chest, Triceps" },
          { id: "d1_rdl", name: "DB Romanian Deadlift", sets: "3", reps: "8–12", muscles: "Hamstrings, Glutes" },
        ],
      },
    ],
    accessories: [
      { id: "d1_ohp", name: "DB Shoulder Press", sets: "2–3", reps: "8–12", muscles: "Shoulders, Triceps" },
      { id: "d1_plank", name: "Plank", sets: "2", reps: "45–60s", muscles: "Core" },
      { id: "d1_calf", name: "Standing Calf Raises", sets: "3", reps: "12–20", muscles: "Calves" },
    ],
  },
  "Day 2": {
    label: "Posterior + Pull",
    accent: "#d97706",
    supersets: [
      {
        name: "Superset A",
        exercises: [
          { id: "d2_dl", name: "Deadlift", sets: "4", reps: "4–6", muscles: "Glutes, Hamstrings, Back" },
          { id: "d2_incline", name: "Incline DB Press", sets: "4", reps: "8–10", muscles: "Upper Chest, Triceps" },
        ],
      },
      {
        name: "Superset B",
        exercises: [
          { id: "d2_row", name: "Bent-over Row", sets: "3", reps: "8–12", muscles: "Back, Biceps" },
          { id: "d2_bss", name: "Bulgarian Split Squat", sets: "3", reps: "8/leg", muscles: "Quads, Glutes" },
        ],
      },
    ],
    accessories: [
      { id: "d2_lat", name: "Lateral Raises", sets: "2–3", reps: "12–15", muscles: "Shoulders" },
      { id: "d2_leg", name: "Leg Raises", sets: "2–3", reps: "10–15", muscles: "Core" },
      { id: "d2_calf", name: "Standing Calf Raises", sets: "3", reps: "12–20", muscles: "Calves" },
    ],
  },
  "Day 3": {
    label: "Full Body",
    accent: "#16a34a",
    supersets: [
      {
        name: "Superset A",
        exercises: [
          { id: "d3_fsq", name: "Front/Goblet Squat", sets: "4", reps: "6–10", muscles: "Quads, Glutes" },
          { id: "d3_chin", name: "Chin-ups", sets: "4", reps: "6–10", muscles: "Back, Biceps" },
        ],
      },
      {
        name: "Superset B",
        exercises: [
          { id: "d3_ohp", name: "Overhead Press", sets: "3", reps: "6–10", muscles: "Shoulders, Triceps" },
          { id: "d3_hip", name: "Hip Thrust", sets: "3", reps: "8–12", muscles: "Glutes" },
        ],
      },
    ],
    accessories: [
      { id: "d3_curl", name: "Bicep Curl", sets: "2", reps: "10–12", muscles: "Biceps" },
      { id: "d3_dip", name: "Tricep Dips", sets: "2", reps: "10–12", muscles: "Triceps" },
      { id: "d3_calf", name: "Standing Calf Raises", sets: "3", reps: "12–20", muscles: "Calves" },
    ],
  },
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getTodayStr() {
  return new Date().toISOString().split("T")[0];
}

function formatDate(dateStr) {
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/**
 * Converts a flat Supabase rows array into the nested history map the UI expects:
 *   { [exercise_id]: { [log_date]: value } }
 */
function rowsToHistory(rows) {
  const h = {};
  for (const row of rows) {
    if (!h[row.exercise_id]) h[row.exercise_id] = {};
    h[row.exercise_id][row.log_date] = row.value;
  }
  return h;
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function WorkoutTracker() {
  const [activeDay, setActiveDay] = useState("Day 1");
  const [history, setHistory] = useState({});
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState(null);
  const [logDate, setLogDate] = useState(getTodayStr());
  const [inputs, setInputs] = useState({});
  const [expandedHistory, setExpandedHistory] = useState({});
  const [showLogPanel, setShowLogPanel] = useState(false);
  const [saveStatus, setSaveStatus] = useState("idle"); // idle | saving | saved | error

  // ── Load all history from Supabase on mount ──────────────────────────────
  useEffect(() => {
    (async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("workout_logs")
        .select("exercise_id, log_date, value")
        .order("log_date", { ascending: false });

      if (error) {
        console.error("Failed to load workout history:", error);
        setDbError(error.message);
      } else {
        setHistory(rowsToHistory(data));
      }
      setLoading(false);
    })();
  }, []);

  // ── Reset log panel when switching days ─────────────────────────────────
  useEffect(() => {
    setInputs({});
    setShowLogPanel(false);
  }, [activeDay]);

  // ── Derived data ─────────────────────────────────────────────────────────
  const day = WORKOUT_PLAN[activeDay];
  const allExercises = [
    ...day.supersets.flatMap((s) => s.exercises),
    ...day.accessories,
  ];

  const getExerciseHistory = (exId) =>
    Object.entries(history[exId] || {})
      .sort(([a], [b]) => b.localeCompare(a))
      .slice(0, 8);

  const lastEntry = (exId) => {
    const entries = getExerciseHistory(exId);
    return entries.length > 0 ? entries[0] : null;
  };

  // ── Save log ──────────────────────────────────────────────────────────────
  const handleLog = useCallback(async () => {
    const upserts = [];
    for (const ex of allExercises) {
      const val = inputs[ex.id]?.trim();
      if (val) {
        upserts.push({ exercise_id: ex.id, log_date: logDate, value: val });
      }
    }
    if (upserts.length === 0) return;

    setSaveStatus("saving");

    const { error } = await supabase
      .from("workout_logs")
      .upsert(upserts, { onConflict: "exercise_id,log_date" });

    if (error) {
      console.error("Save failed:", error);
      setSaveStatus("error");
      return;
    }

    // Update local state to reflect saved values
    setHistory((prev) => {
      const next = { ...prev };
      for (const { exercise_id, log_date, value } of upserts) {
        if (!next[exercise_id]) next[exercise_id] = {};
        next[exercise_id] = { ...next[exercise_id], [log_date]: value };
      }
      return next;
    });

    setInputs({});
    setSaveStatus("saved");
    setTimeout(() => {
      setSaveStatus("idle");
      setShowLogPanel(false);
    }, 1500);
  }, [allExercises, inputs, logDate]);

  // ── Delete an entry ───────────────────────────────────────────────────────
  const clearEntry = useCallback(async (exId, date) => {
    const { error } = await supabase
      .from("workout_logs")
      .delete()
      .eq("exercise_id", exId)
      .eq("log_date", date);

    if (error) {
      console.error("Delete failed:", error);
      return;
    }

    setHistory((prev) => {
      const next = { ...prev };
      if (next[exId]) {
        const inner = { ...next[exId] };
        delete inner[date];
        if (Object.keys(inner).length === 0) {
          delete next[exId];
        } else {
          next[exId] = inner;
        }
      }
      return next;
    });
  }, []);

  const toggleHistory = (id) =>
    setExpandedHistory((prev) => ({ ...prev, [id]: !prev[id] }));

  // ── Render ────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div style={styles.loadingWrap}>
        <div style={styles.loadingDot} />
        <span>Loading your workout history…</span>
      </div>
    );
  }

  return (
    <div style={styles.root}>
      <style>{css}</style>

      {dbError && (
        <div style={styles.errorBanner}>
          ⚠️ Database error: {dbError}
          <br />
          <small>Check that your .env credentials are correct and the schema has been applied.</small>
        </div>
      )}

      <div style={styles.header}>
        <div>
          <div style={styles.headerTitle}>Workout Tracker</div>
          <div style={styles.headerSub}>3-Day Program</div>
        </div>
        <div style={styles.logDateWrap}>
          <label style={styles.dateLabel}>Log date</label>
          <input
            type="date"
            value={logDate}
            onChange={(e) => setLogDate(e.target.value)}
            style={styles.dateInput}
          />
        </div>
      </div>

      <div style={styles.tabs}>
        {Object.entries(WORKOUT_PLAN).map(([d, info]) => (
          <button
            key={d}
            onClick={() => setActiveDay(d)}
            style={{
              ...styles.tab,
              ...(activeDay === d
                ? { background: info.accent, color: "#fff", borderColor: info.accent }
                : {}),
            }}
            className="tab-btn"
          >
            <span style={styles.tabDay}>{d}</span>
            <span style={styles.tabLabel}>{info.label}</span>
          </button>
        ))}
      </div>

      <div style={styles.card}>
        {day.supersets.map((ss) => (
          <div key={ss.name} style={styles.section}>
            <div style={{ ...styles.sectionBadge, background: day.accent }}>{ss.name}</div>
            <ExerciseRows
              exercises={ss.exercises}
              accent={day.accent}
              expandedHistory={expandedHistory}
              toggleHistory={toggleHistory}
              getExerciseHistory={getExerciseHistory}
              lastEntry={lastEntry}
              clearEntry={clearEntry}
            />
          </div>
        ))}

        <div style={styles.section}>
          <div style={{ ...styles.sectionBadge, background: "#6b7280" }}>Accessories</div>
          <ExerciseRows
            exercises={day.accessories}
            accent={day.accent}
            expandedHistory={expandedHistory}
            toggleHistory={toggleHistory}
            getExerciseHistory={getExerciseHistory}
            lastEntry={lastEntry}
            clearEntry={clearEntry}
          />
        </div>
      </div>

      <div style={styles.logBar}>
        {!showLogPanel ? (
          <button
            onClick={() => setShowLogPanel(true)}
            style={{ ...styles.logBtn, background: day.accent }}
            className="log-btn"
          >
            + Log Today's Weights
          </button>
        ) : (
          <div style={styles.logPanel}>
            <div style={styles.logPanelTitle}>
              Enter weights for {logDate && formatDate(logDate)}
            </div>
            <div style={styles.logGrid}>
              {allExercises.map((ex) => (
                <div key={ex.id} style={styles.logRow}>
                  <div style={styles.logExName}>{ex.name}</div>
                  <input
                    placeholder="e.g. 4x6 @ 135lb"
                    value={inputs[ex.id] || ""}
                    onChange={(e) => setInputs((p) => ({ ...p, [ex.id]: e.target.value }))}
                    style={styles.logInput}
                    className="log-input"
                  />
                </div>
              ))}
            </div>
            <div style={styles.logActions}>
              <button onClick={() => setShowLogPanel(false)} style={styles.cancelBtn}>
                Cancel
              </button>
              <button
                onClick={handleLog}
                disabled={saveStatus === "saving" || saveStatus === "saved"}
                style={{
                  ...styles.saveBtn,
                  background:
                    saveStatus === "saved"
                      ? "#16a34a"
                      : saveStatus === "error"
                      ? "#dc2626"
                      : day.accent,
                  opacity: saveStatus === "saving" ? 0.7 : 1,
                }}
                className="log-btn"
              >
                {saveStatus === "saving"
                  ? "Saving…"
                  : saveStatus === "saved"
                  ? "✓ Saved!"
                  : saveStatus === "error"
                  ? "✕ Save failed"
                  : "Save Log"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── ExerciseRows sub-component ───────────────────────────────────────────────

function ExerciseRows({
  exercises,
  accent,
  expandedHistory,
  toggleHistory,
  getExerciseHistory,
  lastEntry,
  clearEntry,
}) {
  return (
    <div>
      <div style={styles.tableHeader}>
        <span style={{ flex: 2 }}>Exercise</span>
        <span style={{ flex: 0.8, textAlign: "center" }}>Sets</span>
        <span style={{ flex: 0.8, textAlign: "center" }}>Reps</span>
        <span style={{ flex: 2 }}>Muscles</span>
        <span style={{ flex: 1.8, textAlign: "center" }}>Last Weight</span>
        <span style={{ flex: 0.8, textAlign: "center" }}>History</span>
      </div>
      {exercises.map((ex) => {
        const last = lastEntry(ex.id);
        const hist = getExerciseHistory(ex.id);
        const isOpen = expandedHistory[ex.id];
        return (
          <div key={ex.id}>
            <div style={styles.tableRow} className="table-row">
              <span style={{ flex: 2, fontWeight: 600, color: "#111" }}>{ex.name}</span>
              <span style={{ flex: 0.8, textAlign: "center", color: "#555" }}>{ex.sets}</span>
              <span style={{ flex: 0.8, textAlign: "center", color: "#555" }}>{ex.reps}</span>
              <span style={{ flex: 2, color: "#888", fontSize: 12 }}>{ex.muscles}</span>
              <span style={{ flex: 1.8, textAlign: "center" }}>
                {last ? (
                  <span style={{ ...styles.lastBadge, borderColor: accent, color: accent }}>
                    {last[1]}
                  </span>
                ) : (
                  <span style={styles.noBadge}>—</span>
                )}
              </span>
              <span style={{ flex: 0.8, textAlign: "center" }}>
                {hist.length > 0 && (
                  <button
                    onClick={() => toggleHistory(ex.id)}
                    style={{ ...styles.histBtn, color: accent }}
                    className="hist-btn"
                  >
                    {isOpen ? "▲" : `▼ ${hist.length}`}
                  </button>
                )}
              </span>
            </div>

            {isOpen && hist.length > 0 && (
              <div style={styles.histPanel}>
                {hist.map(([date, val]) => (
                  <div key={date} style={styles.histRow}>
                    <span style={styles.histDate}>{formatDate(date)}</span>
                    <span style={styles.histVal}>{val}</span>
                    <button
                      onClick={() => clearEntry(ex.id, date)}
                      style={styles.deleteBtn}
                      title="Delete entry"
                      className="delete-btn"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = {
  root: {
    fontFamily: "'DM Sans', 'Helvetica Neue', sans-serif",
    maxWidth: 900,
    margin: "0 auto",
    padding: "24px 16px 80px",
    background: "#f8f9fb",
    minHeight: "100vh",
  },
  errorBanner: {
    background: "#fef2f2",
    border: "1.5px solid #f87171",
    borderRadius: 10,
    padding: "10px 14px",
    fontSize: 13,
    color: "#991b1b",
    marginBottom: 16,
    lineHeight: 1.6,
  },
  loadingWrap: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    height: "60vh",
    fontFamily: "'DM Sans', sans-serif",
    color: "#94a3b8",
    fontSize: 15,
  },
  loadingDot: {
    width: 10,
    height: 10,
    borderRadius: "50%",
    background: "#94a3b8",
    animation: "pulse 1s infinite",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginBottom: 24,
  },
  headerTitle: { fontSize: 28, fontWeight: 800, color: "#0f172a", letterSpacing: "-0.5px" },
  headerSub: { fontSize: 14, color: "#94a3b8", marginTop: 2 },
  logDateWrap: { display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 },
  dateLabel: { fontSize: 11, color: "#94a3b8", textTransform: "uppercase", letterSpacing: 1 },
  dateInput: {
    border: "1.5px solid #e2e8f0",
    borderRadius: 8,
    padding: "6px 10px",
    fontSize: 14,
    color: "#334155",
    background: "#fff",
    outline: "none",
  },
  tabs: { display: "flex", gap: 10, marginBottom: 20, flexWrap: "wrap" },
  tab: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    padding: "10px 18px",
    border: "1.5px solid #e2e8f0",
    borderRadius: 12,
    background: "#fff",
    cursor: "pointer",
    transition: "all 0.15s",
    flex: 1,
    minWidth: 130,
  },
  tabDay: { fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, opacity: 0.8 },
  tabLabel: { fontSize: 14, fontWeight: 600, marginTop: 2 },
  card: { background: "#fff", borderRadius: 16, border: "1.5px solid #e2e8f0", overflow: "hidden" },
  section: { borderBottom: "1px solid #f1f5f9", padding: "16px 20px" },
  sectionBadge: {
    display: "inline-block",
    color: "#fff",
    fontSize: 11,
    fontWeight: 700,
    letterSpacing: 1,
    textTransform: "uppercase",
    padding: "3px 10px",
    borderRadius: 20,
    marginBottom: 12,
  },
  tableHeader: {
    display: "flex",
    gap: 8,
    padding: "6px 10px",
    background: "#f8fafc",
    borderRadius: 8,
    fontSize: 11,
    fontWeight: 700,
    color: "#94a3b8",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  tableRow: {
    display: "flex",
    gap: 8,
    padding: "11px 10px",
    alignItems: "center",
    borderBottom: "1px solid #f8fafc",
    fontSize: 14,
    transition: "background 0.1s",
  },
  lastBadge: {
    display: "inline-block",
    border: "1.5px solid",
    borderRadius: 20,
    padding: "2px 10px",
    fontSize: 12,
    fontWeight: 600,
    background: "transparent",
  },
  noBadge: { color: "#cbd5e1", fontSize: 16 },
  histBtn: {
    background: "none",
    border: "none",
    cursor: "pointer",
    fontWeight: 700,
    fontSize: 12,
    padding: "4px 8px",
    borderRadius: 6,
    transition: "background 0.1s",
  },
  histPanel: {
    background: "#f8fafc",
    borderRadius: 10,
    margin: "0 10px 8px",
    padding: "10px 14px",
    display: "flex",
    flexDirection: "column",
    gap: 6,
  },
  histRow: { display: "flex", alignItems: "center", gap: 12, fontSize: 13 },
  histDate: { color: "#64748b", minWidth: 110, fontWeight: 500 },
  histVal: { color: "#1e293b", fontWeight: 600, flex: 1 },
  deleteBtn: {
    background: "none",
    border: "none",
    color: "#cbd5e1",
    cursor: "pointer",
    fontSize: 13,
    padding: "2px 6px",
    borderRadius: 4,
    transition: "color 0.15s",
  },
  logBar: { marginTop: 24 },
  logBtn: {
    width: "100%",
    padding: "14px",
    color: "#fff",
    border: "none",
    borderRadius: 14,
    fontSize: 15,
    fontWeight: 700,
    cursor: "pointer",
    letterSpacing: 0.3,
    transition: "opacity 0.15s, background 0.3s",
  },
  logPanel: {
    background: "#fff",
    border: "1.5px solid #e2e8f0",
    borderRadius: 16,
    padding: "20px",
  },
  logPanelTitle: { fontWeight: 700, fontSize: 15, color: "#0f172a", marginBottom: 16 },
  logGrid: { display: "flex", flexDirection: "column", gap: 10, maxHeight: 360, overflowY: "auto" },
  logRow: { display: "flex", alignItems: "center", gap: 12 },
  logExName: { flex: 1, fontSize: 14, fontWeight: 600, color: "#334155", minWidth: 160 },
  logInput: {
    flex: 1.5,
    border: "1.5px solid #e2e8f0",
    borderRadius: 8,
    padding: "8px 12px",
    fontSize: 14,
    color: "#1e293b",
    outline: "none",
  },
  logActions: { display: "flex", gap: 10, marginTop: 16, justifyContent: "flex-end" },
  cancelBtn: {
    padding: "10px 20px",
    border: "1.5px solid #e2e8f0",
    borderRadius: 10,
    background: "#fff",
    color: "#64748b",
    fontWeight: 600,
    cursor: "pointer",
    fontSize: 14,
  },
  saveBtn: {
    padding: "10px 24px",
    border: "none",
    borderRadius: 10,
    color: "#fff",
    fontWeight: 700,
    cursor: "pointer",
    fontSize: 14,
    transition: "background 0.3s",
  },
};

const css = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
  @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.3} }
  .tab-btn:hover { opacity: 0.88; }
  .table-row:hover { background: #fafbff; }
  .hist-btn:hover { background: #f1f5f9; }
  .log-btn:hover { opacity: 0.9; }
  .log-input:focus { border-color: #94a3b8; }
  .delete-btn:hover { color: #ef4444 !important; }
`;
