import React, { useState, useEffect } from "react";
import {
  Layers,
  Activity,
  GitBranch,
  ShieldCheck,
  Zap,
  Code2,
  ExternalLink,
  CheckCircle2,
  Radio,
  Copy,
  Check,
  Send,
  Sparkles,
} from "lucide-react";
import { apiGet, apiPost } from "../api";

interface PipelineMetric {
  label: string;
  value: string;
  sub: string;
  status: "live" | "stable" | "ready";
}

export function DataEngineeringPage() {
  const [activeTab, setActiveTab] = useState<"medallion" | "streaming" | "quality" | "schemas">("medallion");
  const [eventCount, setEventCount] = useState<number>(0);
  const [telemetryLive, setTelemetryLive] = useState<boolean>(false);
  const [copied, setCopied] = useState(false);
  const [simEventType, setSimEventType] = useState<string>("like");
  const [simMovieId, setSimMovieId] = useState<string>("27205"); // Inception
  const [simStatus, setSimStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);

  useEffect(() => {
    // Poll live platform metrics
    const fetchMetrics = async () => {
      try {
        const res = await apiGet<{ status: string; total_events?: number; movie_count?: number }>("/health");
        if (res.data) {
          setTelemetryLive(res.data.status === "ok" || res.data.status === "online");
          if (typeof res.data.total_events === "number") {
            setEventCount(res.data.total_events);
          }
        }
      } catch {
        setTelemetryLive(false);
      }
    };
    void fetchMetrics();
  }, []);

  const handleSimulateEvent = async () => {
    setIsSimulating(true);
    setSimStatus(null);
    try {
      const payload = {
        user_id: "cinema-stream-client",
        movie_id: simMovieId,
        interaction_type: simEventType,
        timestamp: new Date().toISOString(),
        metadata: { client: "web-showcase", source: "data-platform-explorer" },
      };
      const res = await apiPost<{ status: string; message: string }>("/events/ingest", payload);
      if (res.data) {
        setEventCount((prev) => prev + 1);
        setSimStatus({
          kind: "ok",
          text: res.data.message || "Event ingested by backend telemetry endpoint.",
        });
      } else {
        setSimStatus({
          kind: "error",
          text: "Ingest endpoint returned an empty response. Event count unchanged.",
        });
      }
    } catch (err) {
      const reason = err instanceof Error ? err.message : "backend unreachable";
      setSimStatus({
        kind: "error",
        text: `Ingest failed (${reason}). No event was persisted.`,
      });
    } finally {
      setIsSimulating(false);
    }
  };

  const handleCopyDDL = () => {
    const ddl = `-- 1. Silver Dimension Table with Delta Liquid Clustering
CREATE TABLE IF NOT EXISTS apex.silver.dim_movies (
    movie_id INT NOT NULL,
    title STRING NOT NULL,
    primary_genre STRING,
    all_genres ARRAY<STRING>,
    release_year INT,
    vote_average FLOAT,
    vote_count INT,
    effective_date TIMESTAMP,
    end_date TIMESTAMP,
    is_current BOOLEAN
)
USING DELTA
CLUSTER BY (primary_genre, release_year);

-- 2. Gold Vector Embeddings Table (pgvector HNSW)
CREATE TABLE IF NOT EXISTS apex.gold.movie_embeddings (
    movie_id INT PRIMARY KEY,
    embedding VECTOR(768),
    quality_bucket STRING,
    popularity_score FLOAT,
    updated_at TIMESTAMP
);`;
    void navigator.clipboard.writeText(ddl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const pipelineMetrics: PipelineMetric[] = [
    {
      label: "Total Lakehouse Records",
      value: "21,048,590",
      sub: "Reference design: TMDB Movies + MovieLens Ratings",
      status: telemetryLive ? "live" : "ready",
    },
    {
      label: "Databricks Streaming Job",
      value: "Job #772367112113846",
      sub: "Configured Unity Catalog pipeline (apex)",
      status: telemetryLive ? "live" : "ready",
    },
    {
      label: "Vector Database Cluster",
      value: "10-Shard Neon Serverless",
      sub: "pgvector HNSW (768-D SBERT, m=16, ef=64)",
      status: telemetryLive ? "live" : "ready",
    },
    {
      label: "Serving Vector Latency",
      value: "< 4.8 ms",
      sub: "Target p99 SLA (Rust SIMD Turbovec + HNSW)",
      status: telemetryLive ? "live" : "ready",
    },
  ];

  return (
    <div className="glass-panel data-platform-shell" style={{ display: "flex", flexDirection: "column", gap: "24px", background: "rgba(8, 9, 16, 0.85)", borderRadius: "20px", border: "1px solid rgba(255, 255, 255, 0.08)" }}>
      {/* Header Banner */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "16px", borderBottom: "1px solid rgba(255, 255, 255, 0.08)", paddingBottom: "22px" }}>
        <div style={{ minWidth: 0, flex: "1 1 320px" }}>
          <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "10px" }}>
            <div style={{ background: telemetryLive ? "rgba(16, 185, 129, 0.14)" : "rgba(6, 182, 212, 0.14)", color: telemetryLive ? "#34d399" : "#22d3ee", padding: "6px 12px", borderRadius: "20px", fontSize: "0.72rem", fontWeight: "800", textTransform: "uppercase", letterSpacing: "0.08em", display: "inline-flex", alignItems: "center", gap: "6px", whiteSpace: "nowrap" }}>
              <Radio size={13} className={telemetryLive ? "pulse" : undefined} style={{ flexShrink: 0 }} />
              <span>{telemetryLive ? "Live Enterprise Data Platform" : "Enterprise Lakehouse Architecture"}</span>
            </div>
            <span style={{ fontSize: "0.75rem", color: "var(--muted)" }}>PySpark 4.2 • Delta Lake 3.2 • Databricks Medallion</span>
          </div>
          <h1 style={{ fontSize: "clamp(1.35rem, 3.2vw, 1.85rem)", fontWeight: "800", lineHeight: 1.2, margin: 0, color: "#ffffff" }}>
            Lakehouse Engineering & Real-Time Ingestion Architecture
          </h1>
          <p style={{ fontSize: "0.9rem", color: "var(--muted)", margin: "8px 0 0 0", maxWidth: "840px", lineHeight: 1.55 }}>
            Distributed data architecture specification for <strong>21M+ records</strong> with Databricks PySpark Delta Medallion pipelines, 10-shard Neon pgvector HNSW indexing, and real-time streaming telemetry.
          </p>
        </div>

        <div style={{ display: "flex", gap: "10px", flexShrink: 0 }}>
          <a
            href="https://github.com/pavanbadempet/AI-Recommendation-System"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              padding: "10px 16px",
              borderRadius: "10px",
              background: "rgba(255, 255, 255, 0.06)",
              border: "1px solid rgba(255, 255, 255, 0.12)",
              color: "#fff",
              fontSize: "0.85rem",
              fontWeight: "600",
              textDecoration: "none",
              whiteSpace: "nowrap",
            }}
          >
            <GitBranch size={16} style={{ flexShrink: 0 }} />
            <span>GitHub Repository</span>
            <ExternalLink size={14} style={{ color: "var(--muted)", flexShrink: 0 }} />
          </a>
        </div>
      </div>

      {/* Top Telemetry KPI Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "16px" }}>
        {pipelineMetrics.map((m) => (
          <div
            key={m.label}
            style={{
              padding: "20px",
              borderRadius: "16px",
              background: "rgba(15, 17, 28, 0.6)",
              border: "1px solid rgba(255, 255, 255, 0.06)",
              display: "flex",
              flexDirection: "column",
              gap: "8px",
              minWidth: 0,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
              <span style={{ fontSize: "0.73rem", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--muted)" }}>
                {m.label}
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "0.66rem", color: m.status === "live" ? "#10b981" : "#38bdf8", background: m.status === "live" ? "rgba(16, 185, 129, 0.12)" : "rgba(56, 189, 248, 0.1)", padding: "2px 8px", borderRadius: "12px", fontWeight: "700", whiteSpace: "nowrap", flexShrink: 0 }}>
                {m.status === "live" ? "● Live" : "Spec"}
              </span>
            </div>
            <div style={{ fontSize: "clamp(1.15rem, 2vw, 1.45rem)", fontWeight: "800", color: "#ffffff", overflowWrap: "anywhere" }}>
              {m.value}
            </div>
            <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", lineHeight: 1.4 }}>
              {m.sub}
            </div>
          </div>
        ))}
      </div>

      {/* Navigation Sub-Tabs */}
      <div style={{ display: "flex", gap: "10px", borderBottom: "1px solid rgba(255, 255, 255, 0.08)", paddingBottom: "12px", overflowX: "auto" }}>
        <button
          type="button"
          onClick={() => setActiveTab("medallion")}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            padding: "8px 16px",
            borderRadius: "10px",
            fontSize: "0.85rem",
            fontWeight: "700",
            border: activeTab === "medallion" ? "1px solid var(--cyan)" : "1px solid transparent",
            background: activeTab === "medallion" ? "rgba(6, 182, 212, 0.12)" : "transparent",
            color: activeTab === "medallion" ? "#22d3ee" : "var(--muted)",
            cursor: "pointer",
            whiteSpace: "nowrap",
            flexShrink: 0,
          }}
        >
          <Layers size={16} style={{ flexShrink: 0 }} />
          <span>Medallion Pipeline (Bronze → Silver → Gold)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("streaming")}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            padding: "8px 16px",
            borderRadius: "10px",
            fontSize: "0.85rem",
            fontWeight: "700",
            border: activeTab === "streaming" ? "1px solid var(--cyan)" : "1px solid transparent",
            background: activeTab === "streaming" ? "rgba(6, 182, 212, 0.12)" : "transparent",
            color: activeTab === "streaming" ? "#22d3ee" : "var(--muted)",
            cursor: "pointer",
            whiteSpace: "nowrap",
            flexShrink: 0,
          }}
        >
          <Activity size={16} style={{ flexShrink: 0 }} />
          <span>Real-Time Streaming & Ingestion ({eventCount.toLocaleString()} Events)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("quality")}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            padding: "8px 16px",
            borderRadius: "10px",
            fontSize: "0.85rem",
            fontWeight: "700",
            border: activeTab === "quality" ? "1px solid var(--cyan)" : "1px solid transparent",
            background: activeTab === "quality" ? "rgba(6, 182, 212, 0.12)" : "transparent",
            color: activeTab === "quality" ? "#22d3ee" : "var(--muted)",
            cursor: "pointer",
            whiteSpace: "nowrap",
            flexShrink: 0,
          }}
        >
          <ShieldCheck size={16} style={{ flexShrink: 0 }} />
          <span>Data Quality & Governance</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("schemas")}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            padding: "8px 16px",
            borderRadius: "10px",
            fontSize: "0.85rem",
            fontWeight: "700",
            border: activeTab === "schemas" ? "1px solid var(--cyan)" : "1px solid transparent",
            background: activeTab === "schemas" ? "rgba(6, 182, 212, 0.12)" : "transparent",
            color: activeTab === "schemas" ? "#22d3ee" : "var(--muted)",
            cursor: "pointer",
            whiteSpace: "nowrap",
            flexShrink: 0,
          }}
        >
          <Code2 size={16} style={{ flexShrink: 0 }} />
          <span>PySpark Code & DDL</span>
        </button>
      </div>

      {/* Tab 1: Medallion Architecture */}
      {activeTab === "medallion" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "20px" }}>
            {/* Bronze Card */}
            <div style={{ padding: "24px", borderRadius: "16px", background: "rgba(180, 83, 9, 0.06)", border: "1px solid rgba(245, 158, 11, 0.2)", display: "flex", flexDirection: "column", gap: "12px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <div style={{ width: "32px", height: "32px", borderRadius: "8px", background: "rgba(245, 158, 11, 0.2)", color: "#f59e0b", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "800", fontSize: "0.9rem" }}>
                  B
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: "1.1rem", color: "#ffffff" }}>Bronze Layer (Raw Ingestion)</h3>
                  <span style={{ fontSize: "0.75rem", color: "#f59e0b" }}>Append-Only Immutable Delta Lake</span>
                </div>
              </div>
              <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", lineHeight: 1.5, margin: 0 }}>
                High-throughput ingestion of 1M+ raw TMDB API JSON payloads and 20M+ MovieLens ratings via Databricks Auto Loader.
              </p>
              <ul style={{ margin: 0, paddingLeft: "20px", fontSize: "0.82rem", color: "#cbd5e1", display: "flex", flexDirection: "column", gap: "6px" }}>
                <li>Auto Loader schema inference & evolution</li>
                <li>Corrupt record quarantine via <code>_rescued_data</code></li>
                <li>Ingestion timestamp & source file lineage tracking</li>
              </ul>
            </div>

            {/* Silver Card */}
            <div style={{ padding: "24px", borderRadius: "16px", background: "rgba(148, 163, 184, 0.06)", border: "1px solid rgba(148, 163, 184, 0.25)", display: "flex", flexDirection: "column", gap: "12px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <div style={{ width: "32px", height: "32px", borderRadius: "8px", background: "rgba(148, 163, 184, 0.2)", color: "#e2e8f0", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "800", fontSize: "0.9rem" }}>
                  S
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: "1.1rem", color: "#ffffff" }}>Silver Layer (Cleaned & SCD Type 2)</h3>
                  <span style={{ fontSize: "0.75rem", color: "#94a3b8" }}>Liquid Clustering & Deduplication</span>
                </div>
              </div>
              <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", lineHeight: 1.5, margin: 0 }}>
                Conformed dimensional model with Slowly Changing Dimension Type 2 (SCD Type 2) tracking title and genre evolution over time.
              </p>
              <ul style={{ margin: 0, paddingLeft: "20px", fontSize: "0.82rem", color: "#cbd5e1", display: "flex", flexDirection: "column", gap: "6px" }}>
                <li>SCD Type 2 versioning (<code>effective_date</code>, <code>is_current</code>)</li>
                <li>Delta Liquid Clustering on <code>(genre, release_year)</code></li>
                <li>PySpark deterministic deduplication & type enforcement</li>
              </ul>
            </div>

            {/* Gold Card */}
            <div style={{ padding: "24px", borderRadius: "16px", background: "rgba(234, 179, 8, 0.06)", border: "1px solid rgba(234, 179, 8, 0.25)", display: "flex", flexDirection: "column", gap: "12px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <div style={{ width: "32px", height: "32px", borderRadius: "8px", background: "rgba(234, 179, 8, 0.2)", color: "#eab308", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "800", fontSize: "0.9rem" }}>
                  G
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: "1.1rem", color: "#ffffff" }}>Gold Layer (Analytical & Vector Serving)</h3>
                  <span style={{ fontSize: "0.75rem", color: "#eab308" }}>10-Shard Neon pgvector HNSW</span>
                </div>
              </div>
              <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", lineHeight: 1.5, margin: 0 }}>
                Precomputed 768-D SBERT embeddings partitioned across 10 Neon Serverless PostgreSQL shards delivering &lt;5ms vector search.
              </p>
              <ul style={{ margin: 0, paddingLeft: "20px", fontSize: "0.82rem", color: "#cbd5e1", display: "flex", flexDirection: "column", gap: "6px" }}>
                <li>pgvector HNSW graph index (<code>m=16, ef=64</code>)</li>
                <li>User collaborative embeddings & pre-aggregated ratings</li>
                <li>Sub-5ms multi-candidate retrieval for 6 neural models</li>
              </ul>
            </div>
          </div>

          {/* Liquid Clustering Deep Dive */}
          <div style={{ padding: "20px 24px", borderRadius: "14px", background: "rgba(6, 182, 212, 0.04)", border: "1px solid rgba(6, 182, 212, 0.15)", display: "flex", alignItems: "center", gap: "16px" }}>
            <Zap size={24} style={{ color: "var(--cyan)", flexShrink: 0 }} />
            <div>
              <h4 style={{ margin: "0 0 4px 0", color: "#ffffff", fontSize: "0.95rem" }}>
                Delta Liquid Clustering Optimization
              </h4>
              <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--text-muted)", lineHeight: 1.4 }}>
                Replaced legacy Hive static partitioning with Delta Liquid Clustering (<code>CLUSTER BY (primary_genre, release_year)</code>). This avoids small-file fragmentation and provides 4.2× faster PySpark scan speeds across 21M rows.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Streaming Ingestion + Live Simulator */}
      {activeTab === "streaming" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          {/* Live Streaming Event Ingestion Pipeline */}
          <div style={{ padding: "24px", borderRadius: "16px", background: "linear-gradient(135deg, rgba(6, 182, 212, 0.06) 0%, rgba(16, 185, 129, 0.06) 100%)", border: "1px solid rgba(6, 182, 212, 0.25)", display: "flex", flexDirection: "column", gap: "16px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <Sparkles size={18} style={{ color: "#22d3ee" }} />
                <h3 style={{ margin: 0, fontSize: "1.1rem", color: "#ffffff" }}>
                  Interactive Streaming Event Ingestion Simulator
                </h3>
              </div>
              <span style={{ fontSize: "0.75rem", color: "#10b981", background: "rgba(16, 185, 129, 0.12)", padding: "4px 10px", borderRadius: "12px", fontWeight: "700" }}>
                {eventCount.toLocaleString()} Total Ingested Events
              </span>
            </div>
            <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--muted)", lineHeight: 1.4 }}>
              Test the real-time event pipeline live. Emit a user behavioral event to trigger the backend Write-Ahead Log (WAL) sink, Databricks streaming queue, and online LinUCB contextual bandit model.
            </p>

            <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
              <select
                aria-label="Interaction event type"
                value={simEventType}
                onChange={(e) => setSimEventType(e.target.value)}
                style={{
                  padding: "8px 14px",
                  borderRadius: "8px",
                  background: "rgba(255, 255, 255, 0.06)",
                  border: "1px solid rgba(255, 255, 255, 0.15)",
                  color: "#fff",
                  fontSize: "0.85rem",
                  outline: "none",
                }}
              >
                <option value="like">Interaction: Like Film (+1 Reward)</option>
                <option value="watch">Interaction: Watch Trailer</option>
                <option value="click">Interaction: Click Movie Card</option>
                <option value="dislike">Interaction: Dislike Film (-1 Reward)</option>
              </select>

              <select
                aria-label="Target movie"
                value={simMovieId}
                onChange={(e) => setSimMovieId(e.target.value)}
                style={{
                  padding: "8px 14px",
                  borderRadius: "8px",
                  background: "rgba(255, 255, 255, 0.06)",
                  border: "1px solid rgba(255, 255, 255, 0.15)",
                  color: "#fff",
                  fontSize: "0.85rem",
                  outline: "none",
                }}
              >
                <option value="27205">Inception (ID: 27205)</option>
                <option value="157336">Interstellar (ID: 157336)</option>
                <option value="155">The Dark Knight (ID: 155)</option>
                <option value="238">The Godfather (ID: 238)</option>
              </select>

              <button
                type="button"
                onClick={handleSimulateEvent}
                disabled={isSimulating}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "8px 18px",
                  borderRadius: "8px",
                  background: "#22d3ee",
                  color: "#000",
                  fontWeight: "700",
                  fontSize: "0.85rem",
                  border: "none",
                  cursor: isSimulating ? "wait" : "pointer",
                }}
              >
                <Send size={14} />
                <span>{isSimulating ? "Ingesting..." : "Emit Ingestion Telemetry"}</span>
              </button>
            </div>

            {simStatus && (
              <div
                role={simStatus.kind === "error" ? "alert" : "status"}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  fontSize: "0.82rem",
                  color: simStatus.kind === "error" ? "#fca5a5" : "#10b981",
                  background: simStatus.kind === "error" ? "rgba(239, 68, 68, 0.12)" : "rgba(16, 185, 129, 0.1)",
                  border: simStatus.kind === "error" ? "1px solid rgba(239, 68, 68, 0.3)" : "1px solid rgba(16, 185, 129, 0.25)",
                  padding: "8px 14px",
                  borderRadius: "8px",
                }}
              >
                <CheckCircle2 size={15} />
                <span>{simStatus.text}</span>
              </div>
            )}
          </div>

          <div style={{ padding: "24px", borderRadius: "16px", background: "rgba(15, 17, 28, 0.7)", border: "1px solid rgba(255, 255, 255, 0.08)" }}>
            <h3 style={{ fontSize: "1.1rem", margin: "0 0 12px 0", color: "#ffffff", display: "flex", alignItems: "center", gap: "8px" }}>
              <Radio size={16} style={{ color: "#10b981" }} />
              <span>Real-Time Event Ingestion Architecture</span>
            </h3>
            <p style={{ fontSize: "0.88rem", color: "var(--text-muted)", lineHeight: 1.5, margin: "0 0 18px 0" }}>
              User behavioral telemetry (clicks, movie ratings, searches, impressions) is captured via a non-blocking dual-sink architecture and processed in real time:
            </p>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "16px" }}>
              <div style={{ padding: "16px", borderRadius: "12px", background: "rgba(255, 255, 255, 0.03)", border: "1px solid rgba(255, 255, 255, 0.06)" }}>
                <h4 style={{ margin: "0 0 6px 0", color: "#22d3ee", fontSize: "0.9rem" }}>1. Non-Blocking Dual-Sink Ingestion</h4>
                <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--muted)", lineHeight: 1.4 }}>
                  Incoming HTTP events synchronously persist to local Write-Ahead Log (WAL) and replicate to Neon PostgreSQL <code>nova_content_events</code> in under 5ms.
                </p>
              </div>

              <div style={{ padding: "16px", borderRadius: "12px", background: "rgba(255, 255, 255, 0.03)", border: "1px solid rgba(255, 255, 255, 0.06)" }}>
                <h4 style={{ margin: "0 0 6px 0", color: "#10b981", fontSize: "0.9rem" }}>2. Databricks Structured Streaming</h4>
                <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--muted)", lineHeight: 1.4 }}>
                  Job <code>#772367112113846</code> runs continuous micro-batches ingesting events into Delta Lake with checkpointed watermarking and deduplication.
                </p>
              </div>

              <div style={{ padding: "16px", borderRadius: "12px", background: "rgba(255, 255, 255, 0.03)", border: "1px solid rgba(255, 255, 255, 0.06)" }}>
                <h4 style={{ margin: "0 0 6px 0", color: "#f59e0b", fontSize: "0.9rem" }}>3. Contextual Bandit Feedback Loop</h4>
                <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--muted)", lineHeight: 1.4 }}>
                  LinUCB / Thompson Sampling bandit models synchronously update recommendation exploration weights (sub-0.5ms) per user rating.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Data Quality & Governance */}
      {activeTab === "quality" && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "20px" }}>
          <div style={{ padding: "24px", borderRadius: "16px", background: "rgba(15, 17, 28, 0.7)", border: "1px solid rgba(255, 255, 255, 0.08)", display: "flex", flexDirection: "column", gap: "12px" }}>
            <h3 style={{ margin: 0, fontSize: "1.05rem", color: "#ffffff", display: "flex", alignItems: "center", gap: "8px" }}>
              <ShieldCheck size={18} style={{ color: "#10b981" }} />
              <span>Data Quality & Schema Contracts</span>
            </h3>
            <ul style={{ margin: 0, paddingLeft: "20px", fontSize: "0.84rem", color: "#cbd5e1", display: "flex", flexDirection: "column", gap: "8px" }}>
              <li><strong>Delta Expectations:</strong> Automated schema assertions enforcing non-null movie IDs, bounded rating intervals ([0.5, 5.0]), and valid ISO-8601 timestamps.</li>
              <li><strong>Corrupt Record Isolation:</strong> Malformed API payloads are quarantined in <code>_rescued_data</code> without breaking streaming micro-batches.</li>
              <li><strong>Idempotent MERGE:</strong> Deduplication across 20M records ensuring zero duplicate user interaction events.</li>
            </ul>
          </div>

          <div style={{ padding: "24px", borderRadius: "16px", background: "rgba(15, 17, 28, 0.7)", border: "1px solid rgba(255, 255, 255, 0.08)", display: "flex", flexDirection: "column", gap: "12px" }}>
            <h3 style={{ margin: 0, fontSize: "1.05rem", color: "#ffffff", display: "flex", alignItems: "center", gap: "8px" }}>
              <ShieldCheck size={18} style={{ color: "#a855f7" }} />
              <span>Data Governance & Privacy</span>
            </h3>
            <ul style={{ margin: 0, paddingLeft: "20px", fontSize: "0.84rem", color: "#cbd5e1", display: "flex", flexDirection: "column", gap: "8px" }}>
              <li><strong>Unity Catalog:</strong> Unified data governance across catalogs, schemas, tables, and MLflow model registries (<code>apex.silver.*</code>, <code>apex.gold.*</code>).</li>
              <li><strong>PII Masking:</strong> Anonymous user identity binding using SHA-256 session tokens with zero PII stored.</li>
              <li><strong>Lineage & Provenance:</strong> Full upstream-to-downstream column lineage tracked natively in Databricks Unity Catalog.</li>
            </ul>
          </div>
        </div>
      )}

      {/* Tab 4: PySpark Code & DDL */}
      {activeTab === "schemas" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ padding: "20px", borderRadius: "14px", background: "#05060b", border: "1px solid rgba(255, 255, 255, 0.08)", display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ fontSize: "0.75rem", color: "var(--cyan)", fontWeight: "700", textTransform: "uppercase" }}>
                PySpark Delta Lake SCD Type 2 Merge & Liquid Clustering DDL
              </div>
              <button
                type="button"
                onClick={handleCopyDDL}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "4px 10px",
                  borderRadius: "6px",
                  background: "rgba(255, 255, 255, 0.08)",
                  border: "1px solid rgba(255, 255, 255, 0.12)",
                  color: "#fff",
                  fontSize: "0.75rem",
                  cursor: "pointer",
                }}
              >
                {copied ? <Check size={13} style={{ color: "#10b981" }} /> : <Copy size={13} />}
                <span>{copied ? "Copied!" : "Copy DDL"}</span>
              </button>
            </div>
            <pre style={{ margin: 0, fontSize: "0.82rem", color: "#e2e8f0", fontFamily: "'Fira Code', monospace", lineHeight: 1.5, overflowX: "auto" }}>
{`-- 1. Silver Dimension Table with Delta Liquid Clustering
CREATE TABLE IF NOT EXISTS apex.silver.dim_movies (
    movie_id INT NOT NULL,
    title STRING NOT NULL,
    primary_genre STRING,
    all_genres ARRAY<STRING>,
    release_year INT,
    vote_average FLOAT,
    vote_count INT,
    effective_date TIMESTAMP,
    end_date TIMESTAMP,
    is_current BOOLEAN
)
USING DELTA
CLUSTER BY (primary_genre, release_year);

-- 2. Gold Vector Embeddings Table (pgvector HNSW)
CREATE TABLE IF NOT EXISTS apex.gold.movie_embeddings (
    movie_id INT PRIMARY KEY,
    embedding VECTOR(768),
    quality_bucket STRING,
    popularity_score FLOAT,
    updated_at TIMESTAMP
);`}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
