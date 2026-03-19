"use client";

import { useState, useMemo } from "react";

// ============================================================
// TYPES
// ============================================================

type ScarringStatus = true | false | "both";

interface Diagnosis {
  id: string;
  label: string;
  scarring: ScarringStatus;
}

interface Clue {
  id: string;
  label: string;
  supports: string[];
}

interface AlgorithmStep {
  label: string;
  result: string;
}

interface AlgorithmResult {
  differentials: Diagnosis[];
  steps: AlgorithmStep[];
  stage: "incomplete" | "complete";
}

interface FormInputs {
  scarring: boolean | null;
  terminalCount: string;
  vellousCount: string;
  telogenCount: string;
  peribulbarInfiltrate: boolean | null;
  infiltrateType: string | null;
  checkedClues: string[];
}

// ============================================================
// CONFIG — All changes to diagnoses, clues, and rules go here
// ============================================================

const DIAGNOSES: Record<string, Diagnosis> = {
  // Non-scarring
  CHRONIC_TE: { id: "CHRONIC_TE", label: "Chronic Telogen Effluvium", scarring: false },
  AGA: { id: "AGA", label: "Androgenetic Alopecia", scarring: false },
  AA: { id: "AA", label: "Alopecia Areata", scarring: false },
  // Scarring
  DISSECTING: { id: "DISSECTING", label: "Dissecting Cellulitis of Scalp", scarring: true },
  FOLLICULITIS_D: { id: "FOLLICULITIS_D", label: "Folliculitis Decalvans", scarring: true },
  ACNE_NECROTITICA: { id: "ACNE_NECROTITICA", label: "Acne Necrotitica", scarring: true },
  EROSIVE_PUSTULAR: { id: "EROSIVE_PUSTULAR", label: "Erosive Pustular Dermatosis", scarring: true },
  ACNE_KELOIDALIS: { id: "ACNE_KELOIDALIS", label: "Acne Keloidalis Nuchae", scarring: true },
  DLE: { id: "DLE", label: "Discoid Lupus Erythematosus", scarring: true },
  LPP: { id: "LPP", label: "Lichen Planopilaris", scarring: true },
  FFA: { id: "FFA", label: "Frontal Fibrosing Alopecia", scarring: true },
  CCCA: { id: "CCCA", label: "Central Centrifugal Cicatricial Alopecia", scarring: true },
  ALOPECIA_MUCINOSA: { id: "ALOPECIA_MUCINOSA", label: "Alopecia Mucinosa", scarring: true },
  // Special — spans both pools, confirmed only by step 4
  TRICHOTILLOMANIA: { id: "TRICHOTILLOMANIA", label: "Trichotillomania", scarring: "both" },
};

// Step 3: infiltrate type → which scarring diagnoses remain
const INFILTRATE_RULES: Record<string, string[]> = {
  lymphocytic: ["DLE", "LPP", "FFA", "CCCA", "ALOPECIA_MUCINOSA"],
  neutrophilic: ["ACNE_NECROTITICA", "EROSIVE_PUSTULAR", "ACNE_KELOIDALIS"],
  mixed: ["DISSECTING", "FOLLICULITIS_D"],
};

// Step 4: clue id → diagnoses it supports
const CLUES: Clue[] = [
  // Trichotillomania clues
  { id: "trichomalacia", label: "Trichomalacia", supports: ["TRICHOTILLOMANIA", "AA"] },
  { id: "melanin_casts", label: "Melanin pigment casts", supports: ["TRICHOTILLOMANIA"] },
  { id: "empty_follicles", label: "Empty hair follicles", supports: ["TRICHOTILLOMANIA"] },
  { id: "hemorrhagic_casts", label: "Intrafollicular hemorrhagic casts", supports: ["TRICHOTILLOMANIA"] },
  { id: "hemosiderin", label: "Folliculocentric hemosiderin", supports: ["TRICHOTILLOMANIA"] },
  { id: "catagen_telogen_ratio", label: "Increased catagen:telogen ratio", supports: ["TRICHOTILLOMANIA"] },
  // AA clues
  { id: "dystrophic_anagen", label: "Dystrophic anagen hairs", supports: ["AA"] },
  // DLE clues
  { id: "follicular_plugs", label: "Follicular plugs", supports: ["DLE"] },
  { id: "basal_vacuolar", label: "Basal vacuolar degeneration", supports: ["DLE"] },
  { id: "basement_membrane", label: "Basement membrane thickening", supports: ["DLE"] },
  { id: "lichenoid", label: "Lichenoid infiltrate", supports: ["DLE"] },
  { id: "perivascular_lymphocytic", label: "Superficial & deep perivascular lymphocytic infiltrate", supports: ["DLE"] },
  { id: "mucin_deep_dermis", label: "Mucin deposit in deeper dermis", supports: ["DLE"] },
  // LPP clues
  { id: "hypergranulosis", label: "Hypergranulosis of affected follicle", supports: ["LPP"] },
  { id: "civatte_bodies", label: "Civatte bodies", supports: ["LPP"] },
  { id: "wedge_lymphocytic", label: "Superficial perifollicular wedge-shaped lymphocytic infiltrate", supports: ["LPP"] },
  { id: "absent_interfollicular_mucin", label: "Absence of interfollicular mucin", supports: ["LPP"] },
  // CCCA clues
  { id: "fusion_infundibula", label: "Fusion of infundibula", supports: ["CCCA"] },
  { id: "premature_desquamation", label: "Premature desquamation of inner root sheath", supports: ["CCCA"] },
  { id: "lamellar_fibroplasia", label: "Concentric lamellar fibroplasia (onion skin-like fibrosis)", supports: ["CCCA"] },
  // Alopecia Mucinosa clues
  { id: "mucin_outer_root", label: "Mucin deposit in outer root sheath", supports: ["ALOPECIA_MUCINOSA"] },
  // Shared — miniaturization (checked in all cases)
  { id: "miniaturization", label: "Miniaturization", supports: ["AGA", "AA", "FFA"] },
];

// ============================================================
// ALGORITHM — Pure function, takes inputs, returns differentials
// ============================================================

function runAlgorithm(inputs: FormInputs): AlgorithmResult {
  const {
    scarring,
    terminalCount,
    vellousCount,
    peribulbarInfiltrate,
    infiltrateType,
    checkedClues,
  } = inputs;

  if (scarring === null) return { differentials: [], steps: [], stage: "incomplete" };

  let pool = Object.values(DIAGNOSES)
    .filter((d) => {
      if (d.scarring === "both") return true;
      return scarring ? d.scarring === true : d.scarring === false;
    })
    .map((d) => d.id);

  const steps: AlgorithmStep[] = [];

  steps.push({
    label: "Step 1: Scarring status",
    result: scarring ? "Scarring alopecia" : "Non-scarring alopecia",
  });

  if (!scarring) {
    const terminal = parseInt(terminalCount) || 0;
    const vellous = parseInt(vellousCount) || 0;

    if (terminal > 0 && vellous > 0) {
      const ratio = terminal / vellous;
      let ratioLabel = "";

      if (ratio > 8) {
        pool = pool.filter((id) => ["CHRONIC_TE", "TRICHOTILLOMANIA"].includes(id));
        ratioLabel = "> 8:1 → Chronic Telogen Effluvium";
      } else if (Math.round(ratio) === 4) {
        pool = pool.filter((id) => !["CHRONIC_TE", "AA"].includes(id));
        ratioLabel = "≈ 4:1 → Androgenetic Alopecia pattern";
      } else if (Math.round(ratio) === 1) {
        pool = pool.filter((id) => !["CHRONIC_TE", "AGA"].includes(id));
        ratioLabel = "≈ 1:1 → check for infiltrate";

        if (peribulbarInfiltrate === false) {
          pool = pool.filter((id) => id !== "AA");
          steps.push({ label: "Step 3b: Peribulbar infiltrate", result: "Absent → AA removed" });
        } else if (peribulbarInfiltrate === true) {
          steps.push({ label: "Step 3b: Peribulbar infiltrate", result: "Present → AA remains" });
        }
      }

      if (ratioLabel) {
        steps.push({ label: "Step 2: T:V ratio", result: `${terminal}:${vellous} (${ratioLabel})` });
      }
    }
  } else {
    if (infiltrateType) {
      const allowed = INFILTRATE_RULES[infiltrateType] || [];
      pool = pool.filter((id) => [...allowed, "TRICHOTILLOMANIA"].includes(id));
      steps.push({
        label: "Step 3: Inflammatory infiltrate",
        result: `${infiltrateType.charAt(0).toUpperCase() + infiltrateType.slice(1)} → ${allowed.map((id) => DIAGNOSES[id].label).join(", ")}`,
      });
    }
  }

  const checked = checkedClues || [];
  const supportedByClues = new Set<string>();
  checked.forEach((clueId) => {
    const clue = CLUES.find((c) => c.id === clueId);
    if (clue) clue.supports.forEach((d) => supportedByClues.add(d));
  });

  const trichoClues = CLUES.filter((c) => c.supports.includes("TRICHOTILLOMANIA")).map((c) => c.id);
  const hasTrichoClue = checked.some((id) => trichoClues.includes(id));
  if (!hasTrichoClue && pool.includes("TRICHOTILLOMANIA")) {
    pool = pool.filter((id) => id !== "TRICHOTILLOMANIA");
  }

  if (checked.length > 0) {
    steps.push({
      label: "Step 4: Specific clues",
      result: checked.map((id) => CLUES.find((c) => c.id === id)?.label).filter(Boolean).join(", "),
    });

    const poolSupportedByClues = pool.filter((id) => supportedByClues.has(id));
    if (poolSupportedByClues.length > 0) {
      pool = poolSupportedByClues;
    }
  }

  return {
    differentials: pool.map((id) => DIAGNOSES[id]),
    steps,
    stage: "complete",
  };
}

// ============================================================
// REPORT TEXT GENERATOR
// ============================================================

function generateReportText(
  inputs: FormInputs,
  differentials: Diagnosis[],
  tvRatio: string | null
): string {
  const { scarring, terminalCount, vellousCount, telogenCount, infiltrateType, checkedClues, peribulbarInfiltrate } = inputs;
  const clueLabels = checkedClues.map((id) => CLUES.find((c) => c.id === id)?.label).filter(Boolean) as string[];

  const lines: string[] = [];
  lines.push("ALOPECIA PATHOLOGY REPORT");
  lines.push("─".repeat(40));
  lines.push("");
  lines.push(`Nature of alopecia: ${scarring ? "Scarring" : "Non-scarring"}`);

  if (!scarring && terminalCount && vellousCount) {
    lines.push(`Hair counts (isthmus level): Terminal ${terminalCount}, Vellous ${vellousCount}, Telogen ${telogenCount || "not recorded"}`);
    lines.push(`T:V ratio: ${tvRatio}:1`);
  }

  if (scarring && infiltrateType) {
    lines.push(`Inflammatory infiltrate: ${infiltrateType.charAt(0).toUpperCase() + infiltrateType.slice(1)}`);
  }

  if (!scarring && peribulbarInfiltrate !== null) {
    lines.push(`Peribulbar lymphocytic infiltrate: ${peribulbarInfiltrate ? "Present" : "Absent"}`);
  }

  if (clueLabels.length > 0) {
    lines.push("");
    lines.push("Specific histological findings:");
    clueLabels.forEach((l) => lines.push(`  · ${l}`));
  }

  lines.push("");
  lines.push("─".repeat(40));

  if (differentials.length === 1) {
    lines.push(`DIAGNOSIS: ${differentials[0].label}`);
  } else {
    lines.push("DIFFERENTIAL DIAGNOSIS:");
    differentials.forEach((d, i) => lines.push(`  ${i + 1}. ${d.label}`));
  }

  return lines.join("\n");
}

// ============================================================
// UI COMPONENTS
// ============================================================

const inputBase: React.CSSProperties = {
  width: "100%",
  padding: "10px 14px",
  background: "#ffffff",
  border: "1px solid #d1d5db",
  borderRadius: "6px",
  color: "#111827",
  fontSize: "14px",
  fontFamily: "inherit",
  outline: "none",
  transition: "border-color 0.2s",
};

interface SelectProps {
  label: string;
  value: string;
  onChange: (val: string | null) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
}

function Select({ label, value, onChange, options, placeholder }: SelectProps) {
  return (
    <div style={{ marginBottom: "18px" }}>
      <label style={{ display: "block", fontSize: "11px", letterSpacing: "0.1em", textTransform: "uppercase", color: "#6b7280", marginBottom: "7px", fontWeight: 600 }}>
        {label}
      </label>
      <select
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value === "" ? null : e.target.value)}
        style={{ ...inputBase, cursor: "pointer" }}
      >
        <option value="">{placeholder || "Select..."}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </div>
  );
}

interface NumberInputProps {
  label: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
}

function NumberInput({ label, value, onChange, placeholder }: NumberInputProps) {
  return (
    <div style={{ flex: 1 }}>
      <label style={{ display: "block", fontSize: "11px", letterSpacing: "0.1em", textTransform: "uppercase", color: "#6b7280", marginBottom: "7px", fontWeight: 600 }}>
        {label}
      </label>
      <input
        type="number"
        min="0"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder || "0"}
        style={{ ...inputBase }}
      />
    </div>
  );
}

interface CheckboxGroupProps {
  label: string;
  clues: Clue[];
  checked: string[];
  onChange: (val: string[]) => void;
}

function CheckboxGroup({ label, clues, checked, onChange }: CheckboxGroupProps) {
  const toggle = (id: string) => {
    onChange(checked.includes(id) ? checked.filter((c) => c !== id) : [...checked, id]);
  };
  return (
    <div style={{ marginBottom: "18px" }}>
      <label style={{ display: "block", fontSize: "11px", letterSpacing: "0.1em", textTransform: "uppercase", color: "#6b7280", marginBottom: "12px", fontWeight: 600 }}>
        {label}
      </label>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
        {clues.map((clue) => (
          <label
            key={clue.id}
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: "9px",
              cursor: "pointer",
              padding: "9px 11px",
              borderRadius: "6px",
              border: `1px solid ${checked.includes(clue.id) ? "#2563eb" : "#e5e7eb"}`,
              background: checked.includes(clue.id) ? "#eff6ff" : "#f9fafb",
              transition: "all 0.15s",
              fontSize: "12.5px",
              color: checked.includes(clue.id) ? "#1d4ed8" : "#4b5563",
              lineHeight: 1.4,
            }}
          >
            <input
              type="checkbox"
              checked={checked.includes(clue.id)}
              onChange={() => toggle(clue.id)}
              style={{ marginTop: "2px", accentColor: "#2563eb", flexShrink: 0 }}
            />
            {clue.label}
          </label>
        ))}
      </div>
    </div>
  );
}

function Divider({ label }: { label: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "12px", margin: "24px 0 20px" }}>
      <div style={{ flex: 1, height: "1px", background: "#e5e7eb" }} />
      <span style={{ fontSize: "10px", letterSpacing: "0.15em", textTransform: "uppercase", color: "#9ca3af", fontWeight: 700 }}>{label}</span>
      <div style={{ flex: 1, height: "1px", background: "#e5e7eb" }} />
    </div>
  );
}

// ============================================================
// MAIN APP
// ============================================================

export default function AlopeciaApp() {
  const [scarring, setScarring] = useState<boolean | null>(null);
  const [terminalCount, setTerminalCount] = useState("");
  const [vellousCount, setVellousCount] = useState("");
  const [telogenCount, setTelogenCount] = useState("");
  const [peribulbarInfiltrate, setPeribulbarInfiltrate] = useState<boolean | null>(null);
  const [infiltrateType, setInfiltrateType] = useState<string | null>(null);
  const [checkedClues, setCheckedClues] = useState<string[]>([]);

  const inputs: FormInputs = { scarring, terminalCount, vellousCount, telogenCount, peribulbarInfiltrate, infiltrateType, checkedClues };

  const { differentials, steps } = useMemo(() => runAlgorithm(inputs), [
    scarring, terminalCount, vellousCount, telogenCount, peribulbarInfiltrate, infiltrateType, checkedClues,
  ]);

  const tvRatio = useMemo(() => {
    const t = parseInt(terminalCount);
    const v = parseInt(vellousCount);
    if (t > 0 && v > 0) return (t / v).toFixed(2);
    return null;
  }, [terminalCount, vellousCount]);

  const showNonScarringRatios = scarring === false;
  const showPeribulbar = scarring === false && tvRatio !== null && Math.round(parseFloat(tvRatio)) === 1;
  const showInfiltrate = scarring === true;

  return (
    <div style={{ minHeight: "100vh", background: "#f9fafb", color: "#111827", fontFamily: "'Georgia', 'Times New Roman', serif", padding: "0 0 60px" }}>

      {/* Header */}
      <div style={{ borderBottom: "1px solid #e5e7eb", padding: "32px 40px 28px", background: "#ffffff" }}>
        <div style={{ maxWidth: "1100px", margin: "0 auto" }}>
          <div style={{ fontSize: "10px", letterSpacing: "0.25em", textTransform: "uppercase", color: "#9ca3af", marginBottom: "8px" }}>
            Dermatopathology Decision Support
          </div>
          <h1 style={{ margin: 0, fontSize: "28px", fontWeight: 400, letterSpacing: "0.02em", color: "#111827" }}>
            Alopecia Diagnostic Tool
          </h1>
          <div style={{ marginTop: "8px", fontSize: "13px", color: "#9ca3af", fontStyle: "italic" }}>
            Differential elimination engine · Steps 1–4
          </div>
        </div>
      </div>

      <div style={{ maxWidth: "1100px", margin: "0 auto", padding: "32px 40px 0", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "28px", alignItems: "start" }}>

        {/* LEFT: Inputs */}
        <div>
          <div style={{ background: "#ffffff", border: "1px solid #e5e7eb", borderRadius: "10px", padding: "28px" }}>

            <Divider label="Step 1 — Scarring Status" />
            <Select
              label="Loss of folliculosebaceous structures"
              value={scarring === null ? "" : scarring ? "yes" : "no"}
              onChange={(v) => setScarring(v === null ? null : v === "yes")}
              options={[{ value: "yes", label: "Yes — Scarring alopecia" }, { value: "no", label: "No — Non-scarring alopecia" }]}
            />

            {showNonScarringRatios && (
              <>
                <Divider label="Step 2 — Hair Counts (at isthmus level)" />
                <div style={{ display: "flex", gap: "12px", marginBottom: "18px" }}>
                  <NumberInput label="Terminal hairs" value={terminalCount} onChange={setTerminalCount} />
                  <NumberInput label="Vellous hairs" value={vellousCount} onChange={setVellousCount} />
                  <NumberInput label="Telogen hairs" value={telogenCount} onChange={setTelogenCount} />
                </div>
                {tvRatio && (
                  <div style={{ padding: "10px 14px", background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: "6px", marginBottom: "18px", fontSize: "13px", color: "#1d4ed8" }}>
                    Calculated T:V ratio — <strong>{tvRatio}:1</strong>
                  </div>
                )}
              </>
            )}

            {showPeribulbar && (
              <>
                <Divider label="Step 3 — Peribulbar Infiltrate" />
                <Select
                  label="Peribulbar lymphocytic infiltrate"
                  value={peribulbarInfiltrate === null ? "" : peribulbarInfiltrate ? "yes" : "no"}
                  onChange={(v) => setPeribulbarInfiltrate(v === null ? null : v === "yes")}
                  options={[{ value: "yes", label: "Present" }, { value: "no", label: "Absent" }]}
                />
              </>
            )}

            {showInfiltrate && (
              <>
                <Divider label="Step 3 — Inflammatory Infiltrate" />
                <Select
                  label="Type of inflammatory infiltrate"
                  value={infiltrateType ?? ""}
                  onChange={(v) => setInfiltrateType(v)}
                  options={[
                    { value: "lymphocytic", label: "Lymphocytic" },
                    { value: "neutrophilic", label: "Neutrophilic" },
                    { value: "mixed", label: "Mixed" },
                  ]}
                />
              </>
            )}

            <Divider label="Step 4 — Specific Clues (all cases)" />
            <CheckboxGroup
              label="Check all findings present"
              clues={CLUES}
              checked={checkedClues}
              onChange={setCheckedClues}
            />
          </div>
        </div>

        {/* RIGHT: Output */}
        <div style={{ position: "sticky", top: "24px" }}>

          {/* Algorithm trace */}
          {steps && steps.length > 0 && (
            <div style={{ background: "#ffffff", border: "1px solid #e5e7eb", borderRadius: "10px", padding: "22px 28px", marginBottom: "20px" }}>
              <div style={{ fontSize: "10px", letterSpacing: "0.15em", textTransform: "uppercase", color: "#9ca3af", marginBottom: "14px", fontWeight: 700 }}>
                Algorithm Trace
              </div>
              {steps.map((step, i) => (
                <div key={i} style={{ marginBottom: "10px", paddingLeft: "12px", borderLeft: "2px solid #bfdbfe" }}>
                  <div style={{ fontSize: "10px", letterSpacing: "0.08em", textTransform: "uppercase", color: "#9ca3af", marginBottom: "2px" }}>{step.label}</div>
                  <div style={{ fontSize: "13px", color: "#374151" }}>{step.result}</div>
                </div>
              ))}
            </div>
          )}

          {/* Differentials */}
          <div style={{ background: "#ffffff", border: `1px solid ${differentials.length === 1 ? "#2563eb" : "#e5e7eb"}`, borderRadius: "10px", padding: "22px 28px", marginBottom: "20px" }}>
            <div style={{ fontSize: "10px", letterSpacing: "0.15em", textTransform: "uppercase", color: "#9ca3af", marginBottom: "14px", fontWeight: 700 }}>
              {differentials.length === 1 ? "Diagnosis" : "Differential Diagnoses"}
            </div>
            {differentials.length === 0 ? (
              <div style={{ color: "#9ca3af", fontSize: "14px", fontStyle: "italic" }}>
                {scarring === null ? "Complete Step 1 to begin." : "No diagnoses match the current criteria."}
              </div>
            ) : (
              differentials.map((d, i) => (
                <div key={d.id} style={{
                  display: "flex", alignItems: "center", gap: "12px", padding: "11px 14px", marginBottom: "8px", borderRadius: "6px",
                  background: i === 0 && differentials.length === 1 ? "#eff6ff" : "#f9fafb",
                  border: `1px solid ${i === 0 && differentials.length === 1 ? "#bfdbfe" : "#e5e7eb"}`,
                }}>
                  <div style={{
                    width: "22px", height: "22px", borderRadius: "50%", flexShrink: 0, fontWeight: 700,
                    background: i === 0 && differentials.length === 1 ? "#2563eb" : "#e5e7eb",
                    display: "flex", alignItems: "center", justifyContent: "center", fontSize: "11px",
                    color: i === 0 && differentials.length === 1 ? "#ffffff" : "#6b7280",
                  }}>
                    {i + 1}
                  </div>
                  <div>
                    <div style={{ fontSize: "14px", color: i === 0 && differentials.length === 1 ? "#1d4ed8" : "#111827" }}>{d.label}</div>
                    <div style={{ fontSize: "11px", color: "#9ca3af", marginTop: "2px" }}>
                      {d.scarring === true ? "Scarring" : d.scarring === false ? "Non-scarring" : "Both"}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Report text */}
          {differentials.length > 0 && (
            <div style={{ background: "#ffffff", border: "1px solid #e5e7eb", borderRadius: "10px", padding: "22px 28px" }}>
              <div style={{ fontSize: "10px", letterSpacing: "0.15em", textTransform: "uppercase", color: "#9ca3af", marginBottom: "14px", fontWeight: 700 }}>
                Report Text
              </div>
              <div style={{ fontFamily: "'Georgia', serif", fontSize: "13.5px", lineHeight: 1.8, color: "#374151", whiteSpace: "pre-wrap" }}>
                {generateReportText(inputs, differentials, tvRatio)}
              </div>
              <button
                onClick={() => navigator.clipboard.writeText(generateReportText(inputs, differentials, tvRatio))}
                style={{ marginTop: "16px", padding: "8px 18px", background: "#f3f4f6", border: "1px solid #d1d5db", borderRadius: "5px", color: "#374151", fontSize: "12px", cursor: "pointer", letterSpacing: "0.05em", fontFamily: "inherit" }}
              >
                Copy to clipboard
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
