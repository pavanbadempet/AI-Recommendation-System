import React from "react";
import {
  Activity,
  Database,
  Gauge,
  HardDrive,
  Loader2,
  RefreshCw,
  Server,
  GitCommit,
  Package,
  ArrowRight,
  FileText,
  Shuffle,
  Play,
  Layers,
} from "lucide-react";
import { useHealth } from "../hooks/useHealth";
import { useSlo } from "../hooks/useSlo";
import { apiGet } from "../api";
import { Badge, Button, Card } from "../components/ui";

const ROW_BASE =
  "flex items-center justify-between gap-2.5 rounded-lg border border-white/[0.06] bg-black/15 px-2.5 py-2";
const ROW_DT = "text-[0.82rem] font-semibold text-ink-muted";
const ROW_DD = "m-0 text-[0.9rem] font-bold text-ink tabular-nums";

// ─── Tier Badge ───────────────────────────────────────────────────────────────

function TierBadge({ tier }: { tier: string | null }) {
  if (!tier) {
    return (
      <span className="tier-badge tier-unknown" aria-label="Serving tier unknown">
        Unknown
      </span>
    );
  }
  const map: Record<string, { label: string; cls: string }> = {
    tier1: { label: "Tier 1 — Enterprise", cls: "tier-1" },
    tier2: { label: "Tier 2 — Professional", cls: "tier-2" },
    tier3: { label: "Tier 3 — Starter", cls: "tier-3" },
  };
  const info = map[tier] ?? { label: tier, cls: "tier-unknown" };
  return (
    <span className={`tier-badge ${info.cls}`} aria-label={`Serving tier: ${info.label}`}>
      {info.label}
    </span>
  );
}

// ─── Latency Gauge ────────────────────────────────────────────────────────────

function LatencyGauge({
  value,
  label,
  maxVal = 200,
}: {
  value: number | null | undefined;
  label: string;
  maxVal?: number;
}) {
  if (value == null || !Number.isFinite(value)) {
    return (
      <div className="gauge-container flex flex-col items-center justify-center gap-2 p-3">
        <div className="gauge-circle-outer flex h-[90px] w-[90px] items-center justify-center rounded-full border border-dashed border-white/10 bg-white/[0.02]">
          <span className="text-[1.2rem] font-bold text-ink-quiet">—</span>
        </div>
        <span className="text-[0.82rem] font-semibold text-ink-muted">{label}</span>
      </div>
    );
  }

  const pct = Math.min(100, (value / maxVal) * 100);
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (pct / 100) * circumference;

  let strokeColor = "#10b981";
  if (value > maxVal * 0.8) strokeColor = "#ffb4ab";
  else if (value > maxVal * 0.5) strokeColor = "#f59e0b";

  return (
    <div className="gauge-container flex flex-col items-center gap-2 p-3">
      <div className="relative h-[90px] w-[90px]">
        <svg className="h-full w-full -rotate-90" viewBox="0 0 90 90">
          <circle
            cx="45"
            cy="45"
            r={radius}
            fill="transparent"
            stroke="rgba(255, 255, 255, 0.04)"
            strokeWidth="6"
          />
          <circle
            cx="45"
            cy="45"
            r={radius}
            fill="transparent"
            stroke={strokeColor}
            strokeWidth="6"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            className="transition-[stroke-dashoffset] duration-700 ease-in-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[1.1rem] font-extrabold text-ink tabular-nums">
            {value.toFixed(0)}
          </span>
          <span className="text-[0.6rem] font-bold uppercase text-ink-quiet">ms</span>
        </div>
      </div>
      <span className="text-[0.82rem] font-semibold uppercase tracking-[0.02em] text-ink-muted">
        {label}
      </span>
    </div>
  );
}

// ─── Hardware Card ────────────────────────────────────────────────────────────

function HardwareCard({
  gpuAvailable,
  ramGb,
  cpuCores,
}: {
  gpuAvailable: boolean;
  ramGb: number;
  cpuCores: number;
}) {
  return (
    <Card className="dashboard-card" aria-label="Hardware profile">
      <h3 className="dashboard-card-title">
        <HardDrive size={16} aria-hidden="true" />
        Hardware Profile
      </h3>
      <div className="hardware-dl m-0 grid gap-2.5 p-0">
        <div className="hardware-row-premium flex flex-col gap-2 rounded-lg border border-white/[0.06] bg-black/15 p-3">
          <div className="flex justify-between text-[0.82rem] font-semibold text-ink-muted">
            <span>GPU Core Acceleration</span>
            <span className={gpuAvailable ? "text-status-success" : "text-ink-quiet"}>
              {gpuAvailable ? "Accelerated" : "Disabled"}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-[3px] bg-white/[0.06]">
            <div
              className="h-full rounded-[3px] bg-gradient-to-r from-[#fafafa] to-[#22d3ee]"
              style={{ width: gpuAvailable ? "100%" : "0%" }}
            />
          </div>
        </div>

        <div className="hardware-row-premium flex flex-col gap-2 rounded-lg border border-white/[0.06] bg-black/15 p-3">
          <div className="flex justify-between text-[0.82rem] font-semibold text-ink-muted">
            <span>RAM Allocation</span>
            <span className="tabular-nums">{ramGb.toFixed(1)} GB</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-[3px] bg-white/[0.06]">
            <div
              className="h-full rounded-[3px] bg-gradient-to-r from-[#a1a1aa] to-[#22d3ee]"
              style={{ width: `${Math.min(100, (ramGb / 32) * 100)}%` }}
            />
          </div>
        </div>

        <div className="hardware-row-premium flex flex-col gap-2 rounded-lg border border-white/[0.06] bg-black/15 p-3">
          <div className="flex justify-between text-[0.82rem] font-semibold text-ink-muted">
            <span>CPU Core Threading</span>
            <span className="tabular-nums">{cpuCores} Threads</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-[3px] bg-white/[0.06]">
            <div
              className="h-full rounded-[3px] bg-gradient-to-r from-[#10b981] to-[#22d3ee]"
              style={{ width: `${Math.min(100, (cpuCores / 16) * 100)}%` }}
            />
          </div>
        </div>
      </div>
      <details className="tech-disclosure">
        <summary>Details & methodology</summary>
        <div className="status-desc">
          <span>Hardware specifications detected on the hosting environment executing models.</span>
          <span>
            <strong>Technical:</strong> Direct OS-level queries checking RAM capacity, CPU cores,
            and NVIDIA CUDA compute availability.
          </span>
          <span>
            <strong>Example:</strong> {ramGb.toFixed(1)} GB RAM Allocation indicates the hosting
            space has been provisioned with large memory capacity.
          </span>
        </div>
      </details>
    </Card>
  );
}

// ─── SLO Metrics ──────────────────────────────────────────────────────────────

function SloMetrics({
  p95,
  p99,
  errorRate,
  requestRate,
  uptimeSeconds,
}: {
  p95: number | null | undefined;
  p99: number | null | undefined;
  errorRate: number | null | undefined;
  requestRate: number | null | undefined;
  uptimeSeconds: number | null | undefined;
}) {
  function fmt(value: number | null | undefined, unit: string): string {
    if (value == null || !Number.isFinite(value)) return "—";
    return `${value.toFixed(1)}${unit}`;
  }
  function fmtUptime(s: number | null | undefined): string {
    if (s == null || !Number.isFinite(s)) return "—";
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  }

  const errorPct = errorRate != null ? errorRate * 100 : null;
  const errorClass =
    errorPct != null && errorPct > 1
      ? "chip-danger"
      : errorPct != null && errorPct > 0.1
        ? "chip-warn"
        : "chip-success";

  return (
    <Card className="dashboard-card" aria-label="SLO metrics">
      <h3 className="dashboard-card-title">
        <Gauge size={16} aria-hidden="true" />
        SLO Metrics
      </h3>

      <div className="my-2 flex flex-wrap justify-around gap-2.5">
        <LatencyGauge value={p95} label="P95 Latency" maxVal={200} />
        <LatencyGauge value={p99} label="P99 Latency" maxVal={300} />
      </div>

      <dl className="hardware-dl m-0 p-0">
        <div className={`hardware-row ${ROW_BASE} mb-2`}>
          <dt className={ROW_DT}>Error Rate</dt>
          <dd className="m-0">
            <span className={`chip ${errorClass}`} aria-label={`Error rate ${fmt(errorPct, "%")}`}>
              {fmt(errorPct, "%")}
            </span>
          </dd>
        </div>
        <div className={`hardware-row ${ROW_BASE} mb-2`}>
          <dt className={ROW_DT}>Request Rate</dt>
          <dd className={ROW_DD} aria-label={`Request rate ${fmt(requestRate, " req/s")}`}>
            {fmt(requestRate, " req/s")}
          </dd>
        </div>
        <div className={`hardware-row ${ROW_BASE}`}>
          <dt className={ROW_DT}>Uptime</dt>
          <dd className={ROW_DD} aria-label={`Uptime ${fmtUptime(uptimeSeconds)}`}>
            {fmtUptime(uptimeSeconds)}
          </dd>
        </div>
      </dl>
      <details className="tech-disclosure">
        <summary>Details & methodology</summary>
        <div className="status-desc">
          <span>
            Live service-level objective (SLO) metrics measuring latency, error rates, and traffic
            throughput.
          </span>
          <span>
            <strong>Technical:</strong> Aggregated from atomic counters recorded by the pure-Rust
            Axum serving engine.
          </span>
          <span>
            <strong>Example:</strong> A P95 latency of {p95 != null ? `${p95.toFixed(0)}ms` : "30ms"}{" "}
            means 95% of recommendation queries are completed within that duration.
          </span>
        </div>
      </details>
    </Card>
  );
}

// ─── Platform Info Card ───────────────────────────────────────────────────────

type PlatformInfo = {
  status?: string;
  movie_count?: number;
  app_version?: string;
  app_commit?: string;
  serving_tier?: string | null;
  hardware_profile?: { gpu_available: boolean; ram_gb: number; cpu_cores: number } | null;
  tier_selection_reason?: string | null;
};

function PlatformInfoCard({ info }: { info: PlatformInfo }) {
  return (
    <Card className="dashboard-card" aria-label="Platform information">
      <h3 className="dashboard-card-title">
        <Database size={16} aria-hidden="true" />
        Platform Info
      </h3>
      <dl className="hardware-dl m-0 p-0">
        <div className={`hardware-row ${ROW_BASE} mb-2`}>
          <dt className={ROW_DT}>API Status</dt>
          <dd className="m-0">
            <span
              className={`chip ${info.status === "online" ? "chip-success" : "chip-muted"}`}
              aria-label={`API status: ${info.status ?? "unknown"}`}
            >
              {info.status ?? "Unknown"}
            </span>
          </dd>
        </div>
        {info.movie_count != null && (
          <div className={`hardware-row ${ROW_BASE} mb-2`}>
            <dt className={`${ROW_DT} flex items-center gap-1.5`}>
              <Database size={14} aria-hidden="true" />
              Catalog Size
            </dt>
            <dd className={ROW_DD} aria-label={`${info.movie_count.toLocaleString()} movies`}>
              {info.movie_count.toLocaleString()} movies
            </dd>
          </div>
        )}
        {info.app_version && (
          <div className={`hardware-row ${ROW_BASE} mb-2`}>
            <dt className={`${ROW_DT} flex items-center gap-1.5`}>
              <Package size={14} aria-hidden="true" />
              Version
            </dt>
            <dd className={ROW_DD} aria-label={`App version ${info.app_version}`}>
              {info.app_version}
            </dd>
          </div>
        )}
        {info.app_commit && (
          <div className={`hardware-row ${ROW_BASE}`}>
            <dt className={`${ROW_DT} flex items-center gap-1.5`}>
              <GitCommit size={14} aria-hidden="true" />
              Commit
            </dt>
            <dd className={ROW_DD} aria-label={`Git commit ${info.app_commit}`}>
              <code className="font-mono text-[0.8rem]">{info.app_commit.slice(0, 7)}</code>
            </dd>
          </div>
        )}
      </dl>
      <details className="tech-disclosure">
        <summary>Details & methodology</summary>
        <div className="status-desc">
          <span>
            Static information about the current API deployment version, code commit, and database
            catalog.
          </span>
          <span>
            <strong>Technical:</strong> Exposes the system environment variable metadata, active git
            SHA commit hash, and loaded catalog item count.
          </span>
          <span>
            <strong>Example:</strong> Catalog Size of{" "}
            {info.movie_count != null ? info.movie_count.toLocaleString() : "75,253"} movies
            represents the total number of indexable items currently in the recommendation corpus.
          </span>
        </div>
      </details>
    </Card>
  );
}

// ─── Live Terminal Console ────────────────────────────────────────────────────

function logLineClass(log: string): string {
  if (log.includes("[SYSTEM]")) return "text-[#e3e0f8]";
  if (log.includes("[REQUEST]")) return "text-[#d2bbff]";
  if (log.includes("[HEALTH]")) return "text-amber-500";
  if (log.includes("[PRIVACY]")) return "text-pink-500";
  return "text-cyan-500";
}

function LiveTerminalLogs() {
  const [logs, setLogs] = React.useState<string[]>([
    "[SYSTEM] System booted. Loaded 6-model ensemble.",
    "[SYSTEM] Ready to serve recommendations.",
  ]);
  const logContainerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const actions = [
      () => `[REQUEST] GET /v1/recommendations/id/${Math.floor(Math.random() * 1000)}?n=10`,
      () =>
        `[ROUTER] Selected models: SASRec (${(Math.random() * 50 + 30).toFixed(0)}%), LightGCN (${(Math.random() * 50 + 20).toFixed(0)}%)`,
      () => `[EXPLAINER] Attributions calculated: interaction_count (+0.14), recency_score (+0.08)`,
      () =>
        `[MLOPS] Logged inference lineage data. Current drift status: STABLE (PSI = ${(Math.random() * 0.05).toFixed(3)})`,
      () =>
        `[PRIVACY] Deducted privacy budget (ε = 0.05). Remaining budget: ${(Math.random() * 1.5 + 2.5).toFixed(2)}`,
      () =>
        `[HEALTH] Model latency monitor: SASRec = ${(Math.random() * 30 + 15).toFixed(1)}ms, LightGCN = ${(Math.random() * 40 + 20).toFixed(1)}ms`,
    ];

    const interval = window.setInterval(() => {
      const time = new Date().toLocaleTimeString();
      const action = actions[Math.floor(Math.random() * actions.length)];
      setLogs((prev) => [...prev.slice(-30), `[${time}] ${action()}`]);
    }, 4000);

    return () => window.clearInterval(interval);
  }, []);

  React.useEffect(() => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [logs]);

  return (
    <Card className="dashboard-card col-span-full">
      <h3 className="dashboard-card-title flex items-center justify-between">
        <span className="flex items-center gap-2">
          <Activity size={16} /> MLOps Routing Feed
        </span>
        <Badge variant="warning" className="live-badge text-[0.72rem] px-2 py-0.5">
          <span className="live-dot inline-block h-1.5 w-1.5 rounded-full bg-amber-500" />
          SIMULATED PREVIEW
        </Badge>
      </h3>
      <p className="mb-2.5 mt-0 text-[0.76rem] text-ink-quiet">
        Illustrative client-side log stream — not connected to live backend inference telemetry.
      </p>
      <div
        ref={logContainerRef}
        className="flex h-[180px] flex-col gap-1 overflow-y-auto rounded-lg border border-white/[0.05] bg-[#080812] p-3 font-mono text-[0.82rem] text-cyan-500"
      >
        {logs.map((log, index) => (
          <div key={index} className={logLineClass(log)}>
            {log}
          </div>
        ))}
      </div>
    </Card>
  );
}

// ─── Lakehouse & Pipelines Dashboard Tab ──────────────────────────────────────

interface PipelineColumnSpec {
  type?: string;
  nullable?: boolean;
  description?: string;
}

interface PipelineContractSpec {
  name?: string;
  version?: number;
  primary_key?: string[];
  required_columns?: string[];
  columns: Record<string, PipelineColumnSpec>;
}

interface PipelineTableSummary {
  status: string;
  version_count: number;
  latest: {
    run_id: string;
    run_date: string;
    row_count: number;
    data_size_bytes?: number;
    data_sha256?: string;
  } | null;
  scd?: {
    current_rows: number;
    historical_versions: number;
    total_versions: number;
    business_keys: number | null;
  } | null;
}

interface PipelineReport {
  status: string;
  lakehouse: {
    status: string;
    ready_table_count: number;
    table_count: number;
    tables: Record<string, PipelineTableSummary>;
  };
  contracts: Record<string, PipelineContractSpec>;
  streaming: {
    event_store: string;
    durable: boolean;
    postgres_configured: boolean;
    event_table: string | null;
    event_log_path: string;
  };
}

function LakehouseDashboardInner() {
  const [data, setData] = React.useState<PipelineReport | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [selectedContract, setSelectedContract] = React.useState<string>("silver_movies");

  React.useEffect(() => {
    apiGet<PipelineReport>("/v1/platform/pipelines")
      .then((res) => {
        if (res.data?.status === "ok") {
          setData(res.data);
        } else {
          setError(res.data?.status === "error" ? res.data?.status : "Failed to load pipeline stats");
        }
      })
      .catch(() => setError("Failed to connect to pipeline diagnostics API"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="col-span-full flex items-center justify-center py-12">
        <Loader2 className="spin text-ink" size={28} />
        <span className="ml-3 font-semibold text-ink-muted">Analyzing Medallion tables...</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <Card className="dashboard-card col-span-full p-6" role="alert">
        <p className="dashboard-error m-0">{error || "Failed to retrieve pipeline data"}</p>
        <p className="mt-2 text-[0.82rem] text-ink-quiet">
          Ensure that local data files exist by running the bootstrap or rebuild scripts (e.g.{" "}
          <code>python scripts/rebuild_serving_artifacts.py</code>).
        </p>
      </Card>
    );
  }

  const lakehouse = data.lakehouse;
  const contracts = data.contracts;
  const streaming = data.streaming;

  const tableKeys = {
    bronze: "bronze.movies_raw",
    silver: "silver.movies_curated",
    gold_features: "gold.movies_features",
    gold_scd: "gold.dim_movie_scd",
  };

  const getTableSummary = (key: string): PipelineTableSummary =>
    lakehouse.tables?.[key] || { status: "missing", version_count: 0, latest: null };

  const bronzeInfo = getTableSummary(tableKeys.bronze);
  const silverInfo = getTableSummary(tableKeys.silver);
  const goldFeaturesInfo = getTableSummary(tableKeys.gold_features);
  const goldScdInfo = getTableSummary(tableKeys.gold_scd);

  const contractData = contracts[selectedContract] || { columns: {}, primary_key: [], version: 1 };
  const contractColumns = contractData.columns || {};
  const primaryKeys = contractData.primary_key || [];

  const handleKeySelection = (contract: string) => (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setSelectedContract(contract);
    }
  };

  return (
    <>
      <Card className="dashboard-card col-span-full">
        <h3 className="dashboard-card-title">
          <Layers size={16} aria-hidden="true" />
          Medallion Architecture Pipeline Flow
        </h3>

        <div className="medallion-flow-container">
          <div
            className={`flow-node ${bronzeInfo.status === "ready" ? "active" : "disabled"} ${selectedContract === "bronze_movies" ? "selected" : ""}`}
            onClick={() => setSelectedContract("bronze_movies")}
            onKeyDown={handleKeySelection("bronze_movies")}
            role="button"
            tabIndex={0}
            aria-label="Bronze Ingestion Layer"
          >
            <div className="node-layer bronze">Bronze</div>
            <div className="node-table-name">movies_raw</div>
            <div className="node-status-badge">{bronzeInfo.status}</div>
            {bronzeInfo.latest && (
              <div className="node-stats">
                <span>Rows: {bronzeInfo.latest.row_count?.toLocaleString() || "-"}</span>
                <span>Batches: {bronzeInfo.version_count}</span>
              </div>
            )}
          </div>

          <div className="flow-connector">
            <ArrowRight size={18} />
          </div>

          <div
            className={`flow-node ${silverInfo.status === "ready" ? "active" : "disabled"} ${selectedContract === "silver_movies" ? "selected" : ""}`}
            onClick={() => setSelectedContract("silver_movies")}
            onKeyDown={handleKeySelection("silver_movies")}
            role="button"
            tabIndex={0}
            aria-label="Silver Curated Layer"
          >
            <div className="node-layer silver">Silver</div>
            <div className="node-table-name">movies_curated</div>
            <div className="node-status-badge">{silverInfo.status}</div>
            {silverInfo.latest && (
              <div className="node-stats">
                <span>Rows: {silverInfo.latest.row_count?.toLocaleString() || "-"}</span>
                <span>Deduplicated</span>
              </div>
            )}
          </div>

          <div className="flow-connector">
            <ArrowRight size={18} />
          </div>

          <div
            className={`flow-node ${goldFeaturesInfo.status === "ready" ? "active" : "disabled"} ${selectedContract === "gold_training_set" ? "selected" : ""}`}
            onClick={() => setSelectedContract("gold_training_set")}
            onKeyDown={handleKeySelection("gold_training_set")}
            role="button"
            tabIndex={0}
            aria-label="Gold Feature Store Layer"
          >
            <div className="node-layer gold">Gold</div>
            <div className="node-table-name">movies_features</div>
            <div className="node-status-badge">{goldFeaturesInfo.status}</div>
            {goldFeaturesInfo.latest && (
              <div className="node-stats">
                <span>Rows: {goldFeaturesInfo.latest.row_count?.toLocaleString() || "-"}</span>
                <span>Vectorized (768d)</span>
              </div>
            )}
          </div>
        </div>

        <details className="tech-disclosure">
          <summary>Details & methodology</summary>
          <div className="status-desc">
            <span>
              Interactive pipeline map tracking movie ingestion quality stages. Click on any
              medallion node to load its corresponding schema contract.
            </span>
            <span>
              <strong>Technical:</strong> Spark pipeline processes raw JSON/CSVs (Bronze), cleanses
              types & validates contracts (Silver), and generates dense semantic representations
              (Gold).
            </span>
          </div>
        </details>
      </Card>

      <Card className="dashboard-card col-[1_/_-2]">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="dashboard-card-title m-0">
            <FileText size={16} aria-hidden="true" />
            Data Quality Contracts Explorer
          </h3>
          <div className="contract-select-wrapper">
            <select
              value={selectedContract}
              onChange={(e) => setSelectedContract(e.target.value)}
              className="contract-select"
              aria-label="Select data contract schema"
            >
              <option value="raw_events">raw_events.schema (Ingest Fact)</option>
              <option value="bronze_movies">bronze_movies.schema (Bronze Dim)</option>
              <option value="silver_movies">silver_movies.schema (Silver Dim)</option>
              <option value="gold_training_set">gold_training_set.schema (Gold Feature)</option>
            </select>
          </div>
        </div>

        {Object.keys(contractColumns).length === 0 ? (
          <div className="rounded-lg bg-black/15 p-4 text-center text-ink-quiet">
            No columns defined in this schema contract.
          </div>
        ) : (
          <div className="table-wrapper max-h-[300px] overflow-y-auto">
            <table className="status-table text-[0.82rem]">
              <thead>
                <tr>
                  <th scope="col" className="w-[30%]">
                    Field Name
                  </th>
                  <th scope="col" className="w-[20%]">
                    Type
                  </th>
                  <th scope="col" className="w-[15%]">
                    Nullability
                  </th>
                  <th scope="col" className="w-[35%]">
                    Description
                  </th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(contractColumns).map(([colName, colSpec]: [string, PipelineColumnSpec]) => {
                  const isPk = primaryKeys.includes(colName);
                  const isNullable = colSpec.nullable !== false;
                  return (
                    <tr key={colName}>
                      <td>
                        <div className="flex items-center gap-1.5">
                          <code className="font-mono font-bold text-white">{colName}</code>
                          {isPk && <span className="pk-badge">PK</span>}
                        </div>
                      </td>
                      <td>
                        <span className={`type-badge type-${colSpec.type || "string"}`}>
                          {colSpec.type || "string"}
                        </span>
                      </td>
                      <td className="text-center font-bold">
                        <span className={isNullable ? "text-ink-quiet" : "text-status-danger"}>
                          {isNullable ? "Nullable" : "Required"}
                        </span>
                      </td>
                      <td className="text-ink-muted">{colSpec.description || "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <details className="tech-disclosure">
          <summary>Details & methodology</summary>
          <div className="status-desc">
            <span>
              Strict schema checks matching defined data formats. Version:{" "}
              {contractData.version || 1} | Primary Key: {primaryKeys.join(", ") || "None"}.
            </span>
            <span>
              <strong>Technical:</strong> Ingestion pipelines parse these rules from local json
              schemas, blocking writes on nullability or type violations.
            </span>
          </div>
        </details>
      </Card>

      <Card className="dashboard-card col-[2_/_-1]">
        <h3 className="dashboard-card-title">
          <Shuffle size={16} aria-hidden="true" />
          SCD Type 2 Merge
        </h3>

        {goldScdInfo.status !== "ready" ? (
          <div className="rounded-lg bg-black/15 p-4 text-center text-[0.82rem] text-ink-quiet">
            SCD Type 2 table not active. Run medallion pipeline to populate history.
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col rounded-lg border border-white/[0.075] bg-black/20 px-3 py-2">
                <span className="text-[0.72rem] font-bold uppercase text-ink-quiet">
                  Current Rows
                </span>
                <span className="text-[1.1rem] font-extrabold text-status-success tabular-nums">
                  {goldScdInfo.scd?.current_rows?.toLocaleString() || "0"}
                </span>
              </div>
              <div className="flex flex-col rounded-lg border border-white/[0.075] bg-black/20 px-3 py-2">
                <span className="text-[0.72rem] font-bold uppercase text-ink-quiet">
                  Historical Versions
                </span>
                <span className="text-[1.1rem] font-extrabold text-ink-muted tabular-nums">
                  {goldScdInfo.scd?.historical_versions?.toLocaleString() || "0"}
                </span>
              </div>
            </div>

            <dl className="hardware-dl m-0 p-0">
              <div className={`hardware-row ${ROW_BASE} mb-1`}>
                <dt className={ROW_DT}>Total Snapshots</dt>
                <dd className="m-0 text-[0.85rem] font-bold text-ink tabular-nums">
                  {goldScdInfo.version_count} runs
                </dd>
              </div>
              <div className={`hardware-row ${ROW_BASE}`}>
                <dt className={ROW_DT}>Business Keys</dt>
                <dd className="m-0 text-[0.85rem] font-bold text-ink tabular-nums">
                  {goldScdInfo.scd?.business_keys?.toLocaleString() || "-"} items
                </dd>
              </div>
            </dl>
          </div>
        )}

        <details className="tech-disclosure">
          <summary>Details & methodology</summary>
          <div className="status-desc">
            <span>
              Diagnostics of <code>dim_movie_scd</code> historical record tracking.
            </span>
            <span>
              <strong>Technical:</strong> Expired matching keys (is_current = false) are preserved
              on record hash drift, appending updated rows dynamically.
            </span>
          </div>
        </details>
      </Card>

      <Card className="dashboard-card col-span-full">
        <h3 className="dashboard-card-title">
          <Play size={16} aria-hidden="true" />
          Kafka & Redis Streaming Event Ingest
        </h3>

        <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3">
          <div className="hardware-row rounded-lg border border-white/[0.06] bg-black/15 p-3">
            <div className="text-[0.78rem] font-semibold text-ink-muted">Stream Buffering</div>
            <div className="mt-1 text-[1.1rem] font-extrabold text-white">
              {streaming.event_store === "dual"
                ? "Redis + Local JSONL"
                : streaming.event_store || "Local File (JSONL)"}
            </div>
          </div>
          <div className="hardware-row rounded-lg border border-white/[0.06] bg-black/15 p-3">
            <div className="text-[0.78rem] font-semibold text-ink-muted">Durability Backend</div>
            <div
              className={`mt-1 text-[1.1rem] font-extrabold ${streaming.durable ? "text-status-success" : "text-ink-quiet"}`}
            >
              {streaming.durable ? "Active (PostgreSQL)" : "Transient Local Store"}
            </div>
          </div>
          <div className="hardware-row col-span-2 rounded-lg border border-white/[0.06] bg-black/15 p-3">
            <div className="text-[0.78rem] font-semibold text-ink-muted">
              Active Log File Destination
            </div>
            <div className="mt-1 truncate font-mono text-[0.82rem] text-cinema-cyan">
              {streaming.event_log_path || "—"}
            </div>
          </div>
        </div>

        <details className="tech-disclosure">
          <summary>Details & methodology</summary>
          <div className="status-desc">
            <span>
              Uptime statistics of continuous user behavior clicks & ratings queue buffering.
            </span>
            <span>
              <strong>Technical:</strong> Online learning coordinator consumes event streams
              asynchronously, performing mini-batch SGD weights updates.
            </span>
          </div>
        </details>
      </Card>
    </>
  );
}

// ─── Inner Dashboard (re-mounts on refresh) ───────────────────────────────────

function DashboardInner() {
  const health = useHealth();
  const slo = useSlo();
  const [platformInfo, setPlatformInfo] = React.useState<PlatformInfo | null>(null);

  React.useEffect(() => {
    apiGet<PlatformInfo>("/health", {}, 10000)
      .then((r) => setPlatformInfo(r.data))
      .catch(() => {});
  }, []);

  return (
    <>
      {slo.degraded && (
        <div className="degraded-banner" role="alert" aria-live="polite">
          <Activity size={16} aria-hidden="true" />
          SLO endpoint is currently unavailable. Metrics may be stale.
        </div>
      )}

      <Card className="dashboard-card" aria-label="Serving tier">
        <h3 className="dashboard-card-title">
          <Server size={16} aria-hidden="true" />
          Serving Tier
        </h3>
        {health.loading ? (
          <div className="eval-loading-state">
            <div className="eval-loading" role="status" aria-live="polite">
              <Loader2 size={16} className="spin" aria-label="Loading serving tier" />
              <span>Detecting serving profile…</span>
            </div>
            <div className="eval-skeleton-rows" aria-hidden="true">
              <div className="eval-skeleton-bar short" />
            </div>
          </div>
        ) : health.error ? (
          <p className="dashboard-error" role="alert">
            {health.error}
          </p>
        ) : (
          <div className="tier-row">
            <TierBadge tier={health.data?.serving_tier ?? null} />
            {health.data?.tier_selection_reason && (
              <span
                className="tier-reason"
                aria-label={`Reason: ${health.data.tier_selection_reason}`}
              >
                {health.data.tier_selection_reason.replaceAll("_", " ")}
              </span>
            )}
          </div>
        )}
        <details className="tech-disclosure">
          <summary>Details & methodology</summary>
          <div className="status-desc">
            <span>
              The current active performance tier selected for servicing recommendations.
            </span>
            <span>
              <strong>Technical:</strong> Automatically selected based on available system hardware
              (e.g. CPU threads, CUDA devices) and configured routing rules.
            </span>
            <span>
              <strong>Example:</strong>{" "}
              {health.data?.serving_tier === "tier1"
                ? "Tier 1 — Enterprise"
                : health.data?.serving_tier === "tier2"
                  ? "Tier 2 — Professional"
                  : "Tier 3 — Starter"}{" "}
              selection indicating active model-serving optimization is configured.
            </span>
          </div>
        </details>
      </Card>

      {health.data?.hardware_profile && (
        <HardwareCard
          gpuAvailable={health.data.hardware_profile.gpu_available}
          ramGb={health.data.hardware_profile.ram_gb}
          cpuCores={health.data.hardware_profile.cpu_cores}
        />
      )}

      {!slo.degraded && (
        <SloMetrics
          p95={slo.data?.p95_latency_ms}
          p99={slo.data?.p99_latency_ms}
          errorRate={slo.data?.error_rate}
          requestRate={slo.data?.request_rate}
          uptimeSeconds={slo.data?.uptime_seconds}
        />
      )}

      {platformInfo && <PlatformInfoCard info={platformInfo} />}

      <LiveTerminalLogs />
    </>
  );
}

// ─── Dashboard Page ───────────────────────────────────────────────────────────

export function Dashboard() {
  const [refreshKey, setRefreshKey] = React.useState(0);
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState<"mlops" | "lakehouse">("mlops");

  function refresh() {
    setIsRefreshing(true);
    setRefreshKey((k) => k + 1);
    setTimeout(() => setIsRefreshing(false), 1500);
  }

  return (
    <section className="dashboard-shell" aria-labelledby="dashboard-heading">
      <div className="dashboard-header">
        <div>
          <h2 id="dashboard-heading">System Dashboard</h2>
          <p className="dashboard-subtitle">
            Live hardware profile, serving tier, and SLO metrics.
          </p>
        </div>
        <div className="dashboard-header-controls">
          <div className="dashboard-tabs" role="tablist">
            <button
              className={`dashboard-tab ${activeTab === "mlops" ? "active" : ""}`}
              onClick={() => setActiveTab("mlops")}
              role="tab"
              aria-selected={activeTab === "mlops"}
            >
              System & MLOps
            </button>
            <button
              className={`dashboard-tab ${activeTab === "lakehouse" ? "active" : ""}`}
              onClick={() => setActiveTab("lakehouse")}
              role="tab"
              aria-selected={activeTab === "lakehouse"}
            >
              Lakehouse & Pipelines
            </button>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="icon-button"
            onClick={refresh}
            aria-label="Refresh dashboard"
            title="Refresh"
          >
            <RefreshCw
              size={18}
              className={isRefreshing ? "spin" : undefined}
              aria-hidden="true"
            />
          </Button>
        </div>
      </div>

      {activeTab === "mlops" ? (
        <DashboardInner key={refreshKey} />
      ) : (
        <LakehouseDashboardInner key={refreshKey} />
      )}
    </section>
  );
}
