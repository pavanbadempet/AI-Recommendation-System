/**
 * Landing page — public-facing hero, social proof, how-it-works, feature
 * highlights, pricing teaser, and footer.
 * Route: / (root, unauthenticated)
 */

import React from "react";
import {
  BarChart3,
  Brain,
  CheckCircle2,
  ChevronRight,
  Database,
  Eye,
  Film,
  GitBranch,
  Lock,
  MessageSquare,
  Network,
  Shield,
  Sparkles,
  Terminal,
  Zap,
} from "lucide-react";

interface LandingProps {
  onNavigate: (page: string) => void;
}

// ---------------------------------------------------------------------------
// Feature highlight cards
// ---------------------------------------------------------------------------
const FEATURES = [
  {
    icon: <Brain size={28} />,
    title: "6-Model Ensemble",
    description:
      "SASRec, LightGCN, KAN, Hyperbolic, Diffusion, and Neural ODE — each model corrects the others' blind spots. DR-optimized IPS weights. HR@10 = 0.785.",
  },
  {
    icon: <Eye size={28} />,
    title: "Multi-Modal Search",
    description:
      "Fuses SBERT text (60%) and CLIP visual embeddings (40%) so users find content by mood, aesthetic, or concept — not just keywords.",
  },
  {
    icon: <Network size={28} />,
    title: "Knowledge Graph",
    description:
      "Multi-hop semantic reasoning: User → Liked Theme → New Movie. Surfaces non-obvious connections that collaborative filtering misses.",
  },
  {
    icon: <MessageSquare size={28} />,
    title: "LLM Explanations",
    description:
      'GPT-4o generates "Because you loved X, you\'ll enjoy Y" for every recommendation. Append ?explain=true to any endpoint.',
  },
  {
    icon: <Shield size={28} />,
    title: "Differential Privacy",
    description:
      "Laplace/Gaussian noise on user embeddings ensures ε-DP compliance. Built-in fairness auditor enforces Gini < 0.70 on every response.",
  },
  {
    icon: <Zap size={28} />,
    title: "Adaptive Serving",
    description:
      "Hardware auto-detection selects GPU ensemble (Tier 1), ONNX CPU (Tier 2), or FAISS-lite (Tier 3) at startup. One image, any infrastructure.",
  },
];

// ---------------------------------------------------------------------------
// How it works steps
// ---------------------------------------------------------------------------
const STEPS = [
  {
    number: "01",
    title: "Upload your catalog",
    description:
      "POST a CSV with item_id, title, and description to /v1/catalog/upload. APEX builds FAISS indices and SBERT embeddings automatically.",
    code: `curl -X POST /v1/catalog/upload \\
  -H "X-Nova-API-Key: YOUR_KEY" \\
  -F "file=@catalog.csv"`,
  },
  {
    number: "02",
    title: "Call the recommendation API",
    description:
      "One endpoint returns ranked results from the full 6-model ensemble — or FAISS-only on free tier. No ML code required.",
    code: `curl "/v1/recommendations/id/550?n=10" \\
  -H "X-Nova-API-Key: YOUR_KEY"`,
  },
  {
    number: "03",
    title: "Log events, improve over time",
    description:
      "Send click and rating events. The online learning loop fine-tunes LightGCN embeddings in the background — continuously improving accuracy.",
    code: `curl -X POST /v1/events \\
  -d '{"user_id":"u42","item_id":550,
       "event_type":"rating","rating":4.5}'`,
  },
];

// ---------------------------------------------------------------------------
// Social proof benchmarks
// ---------------------------------------------------------------------------
const BENCHMARKS = [
  { value: "0.785", label: "HR@10", sublabel: "Hit Rate" },
  { value: "0.542", label: "NDCG@10", sublabel: "Ranking Quality" },
  { value: "1.000", label: "Semantic HR@10", sublabel: "Intent Understanding" },
  { value: "+4.3%", label: "Ensemble lift", sublabel: "over best single model" },
  { value: "52", label: "API endpoints", sublabel: "OpenAPI 3.1 spec" },
  { value: "80%+", label: "Test coverage", sublabel: "PBT + mutation testing" },
];

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export function LandingPage({ onNavigate }: LandingProps) {
  const [activeLang, setActiveLang] = React.useState<"curl" | "python" | "js">("curl");
  const [heroTab, setHeroTab] = React.useState<"code" | "mobile">("mobile");

  const codeSnippets = {
    curl: `# Get recommendations with LLM explanation
curl "/v1/recommendations/id/550?explain=true" \\
  -H "X-Nova-API-Key: YOUR_KEY"

# Response
{
  "recommendations": [
    {
      "title": "Se7en",
      "score": 0.94,
      "explanation": "Both are David Fincher
        psychological thrillers with morally
        ambiguous protagonists and twist endings."
    }
  ]
}`,
    python: `# Fetch ensemble recommendations in Python
import requests

url = "https://api.nova.ai/v1/recommendations/id/550"
headers = {
    "X-Nova-API-Key": "YOUR_KEY"
}
params = {"explain": "true"}

response = requests.get(url, headers=headers, params=params)
recommendations = response.json()["recommendations"]
print(f"Top recommendation: {recommendations[0]['title']}")`,
    js: `// Fetch recommendations in Node.js
const url = 'https://api.nova.ai/v1/recommendations/id/550?explain=true';
const response = await fetch(url, {
  headers: { 'X-Nova-API-Key': 'YOUR_KEY' }
});

const { recommendations } = await response.json();
console.log(\`Top recommendation: \${recommendations[0].title}\`);`
  };

  return (
    <main className="landing-page" aria-label="APEX product landing page">
      {/* ------------------------------------------------------------------ */}
      {/* Hero                                                                */}
      {/* ------------------------------------------------------------------ */}
      <section className="hero-section" aria-labelledby="hero-heading">
        <div className="hero-content">
          <div className="hero-eyebrow">
            <Sparkles size={16} aria-hidden="true" />
            <span>Production-grade recommendation API</span>
          </div>

          <h1 id="hero-heading" className="hero-headline">
            Netflix-quality recommendations.
            <br />
            <span className="hero-highlight">No ML team required.</span>
          </h1>

          <p className="hero-subheadline">
            APEX is a recommendation API for streaming and media platforms. Plug in
            your catalog, get an API key, and go live in 30 minutes — powered by a
            6-model ensemble with the same architecture Netflix, YouTube, and Amazon
            use at scale.
          </p>

          <div className="hero-actions">
            <button
              className="hero-cta-primary"
              type="button"
              onClick={() => onNavigate("signup")}
              aria-label="Sign up for APEX — free tier available"
            >
              Get started free
              <ChevronRight size={18} aria-hidden="true" />
            </button>
            <button
              className="hero-cta-secondary"
              type="button"
              onClick={() => onNavigate("getting-started")}
              aria-label="View APEX quickstart documentation"
            >
              View quickstart
            </button>
          </div>

          <p className="hero-disclaimer">
            Free tier available · No credit card required · 30-minute setup
          </p>
        </div>

        {/* Dynamic Mobile Preview vs API Code Container */}
        <div className="hero-visual-wrapper">
          <div className="hero-tab-selector">
            <button
              type="button"
              className={`hero-tab-btn ${heroTab === "mobile" ? "active" : ""}`}
              onClick={() => setHeroTab("mobile")}
              style={{
                background: heroTab === "mobile" ? "var(--accent)" : "rgba(255, 255, 255, 0.04)",
                border: "1px solid " + (heroTab === "mobile" ? "var(--accent)" : "rgba(255,255,255,0.1)"),
                borderRadius: "20px",
                padding: "7px 15px",
                fontSize: "0.8rem",
                color: heroTab === "mobile" ? "var(--accent-ink)" : "var(--muted)",
                fontWeight: "700",
                cursor: "pointer",
                transition: "all 0.2s ease",
                whiteSpace: "nowrap",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
              }}
            >
              <Film size={13} aria-hidden="true" />
              <span>Cinema Interface</span>
            </button>
            <button
              type="button"
              className={`hero-tab-btn ${heroTab === "code" ? "active" : ""}`}
              onClick={() => setHeroTab("code")}
              style={{
                background: heroTab === "code" ? "var(--accent)" : "rgba(255, 255, 255, 0.04)",
                border: "1px solid " + (heroTab === "code" ? "var(--accent)" : "rgba(255,255,255,0.1)"),
                borderRadius: "20px",
                padding: "7px 15px",
                fontSize: "0.8rem",
                color: heroTab === "code" ? "var(--accent-ink)" : "var(--muted)",
                fontWeight: "700",
                cursor: "pointer",
                transition: "all 0.2s ease",
                whiteSpace: "nowrap",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
              }}
            >
              <Terminal size={13} aria-hidden="true" />
              <span>Developer API</span>
            </button>
          </div>

          {heroTab === "mobile" ? (
            <div className="landing-app-preview" aria-label="Interactive cinema streaming preview">
              <div className="app-preview-header">
                <div style={{ display: "flex", gap: "6px", alignItems: "center", minWidth: 0 }}>
                  <span className="dot red" />
                  <span className="dot yellow" />
                  <span className="dot green" />
                  <span className="app-preview-title">NOVA Cinema</span>
                </div>
                <span className="app-preview-live-pill">
                  <span className="app-preview-live-dot" /> Vector Engine
                </span>
              </div>

              <div className="app-preview-body">
                <div className="app-preview-search">
                  <Sparkles size={14} style={{ color: "var(--cinema-gold)", flexShrink: 0, marginTop: "2px" }} />
                  <span className="app-preview-prompt">Atmospheric neo-noir psychological thrillers with high-entropy plot twists</span>
                  <span className="app-preview-model-chip">768-D</span>
                </div>

                <div className="app-preview-tag-row">
                  <span style={{ fontSize: "0.65rem", padding: "3px 8px", background: "rgba(245, 197, 24, 0.1)", borderRadius: "20px", border: "1px solid rgba(245, 197, 24, 0.28)", color: "var(--cinema-gold)", whiteSpace: "nowrap" }}>Psychological Thriller</span>
                  <span style={{ fontSize: "0.65rem", padding: "3px 8px", background: "rgba(255,255,255,0.04)", borderRadius: "20px", border: "1px solid rgba(255,255,255,0.08)", color: "var(--muted)", whiteSpace: "nowrap" }}>Neo-Noir</span>
                  <span style={{ fontSize: "0.65rem", padding: "3px 8px", background: "rgba(255,255,255,0.04)", borderRadius: "20px", border: "1px solid rgba(255,255,255,0.08)", color: "var(--muted)", whiteSpace: "nowrap" }}>Mystery</span>
                </div>

                <div className="app-preview-featured">
                  <img
                    className="app-preview-poster"
                    src="https://image.tmdb.org/t/p/w500/69Sns8WoET6CfaYlIkHbla4l7nC.jpg"
                    alt="Se7en"
                    loading="lazy"
                    onError={(e) => {
                      const el = e.currentTarget;
                      if (!el.dataset.hasFallback) {
                        el.dataset.hasFallback = "true";
                        el.src =
                          "data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 500 750' width='500' height='750'%3E%3Crect width='100%25' height='100%25' fill='%23121216'/%3E%3Ctext x='50%25' y='50%25' font-family='sans-serif' font-size='22' font-weight='700' fill='%2394a3b8' text-anchor='middle' letter-spacing='1.5'%3ENOVA CINEMA%3C/text%3E%3C/svg%3E";
                      }
                    }}
                  />
                  <div className="app-preview-info">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <span className="app-preview-name" style={{ fontWeight: "700", color: "#fff", fontSize: "0.95rem" }}>Se7en (1995)</span>
                      <span className="app-preview-score" style={{ whiteSpace: "nowrap", color: "var(--cinema-gold)", fontWeight: "700", fontSize: "0.85rem" }}>8.6 ★</span>
                    </div>
                    <span className="app-preview-meta" style={{ fontSize: "0.75rem", color: "var(--muted)" }}>Crime, Thriller, Mystery • Dir. David Fincher</span>
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "4px" }}>
                      <span style={{ fontSize: "0.68rem", padding: "2px 8px", background: "rgba(255, 255, 255, 0.08)", color: "#fafafa", borderRadius: "6px", fontWeight: "700", border: "1px solid rgba(255, 255, 255, 0.18)" }}>
                        Vector Similarity: 94% Match
                      </span>
                      <span style={{ fontSize: "0.68rem", padding: "2px 8px", background: "rgba(16, 185, 129, 0.12)", color: "#34d399", borderRadius: "6px", fontWeight: "600", border: "1px solid rgba(16, 185, 129, 0.25)" }}>
                        Multi-Hop KG Overlap
                      </span>
                    </div>
                    <div style={{ background: "rgba(255, 255, 255, 0.04)", border: "1px solid rgba(255, 255, 255, 0.12)", borderRadius: "10px", padding: "8px 10px", marginTop: "6px" }}>
                      <span style={{ fontSize: "0.7rem", fontWeight: "700", color: "#e4e4e7", display: "flex", alignItems: "center", gap: "4px" }}>
                        <Sparkles size={11} style={{ flexShrink: 0 }} /> AI Neural Recommender Rationale
                      </span>
                      <p style={{ margin: "2px 0 0 0", fontSize: "0.75rem", lineHeight: "1.35", color: "rgba(255,255,255,0.75)" }}>
                        High cosine proximity in thematic latent space; shares director style, grim detective cinematography, and psychological dissonance.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="app-preview-actions">
                  <button
                    type="button"
                    onClick={() => onNavigate("profile")}
                    style={{ flex: "1 1 130px", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.14)", borderRadius: "10px", padding: "8px 12px", fontSize: "0.75rem", color: "#fff", cursor: "pointer", fontWeight: "600", whiteSpace: "nowrap" }}
                  >
                    + Add to Watchlist
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate("search")}
                    style={{ flex: "1 1 150px", background: "var(--accent)", border: "none", borderRadius: "10px", padding: "8px 12px", fontSize: "0.75rem", color: "var(--accent-ink)", fontWeight: "700", cursor: "pointer", boxShadow: "0 4px 14px rgba(250, 250, 250, 0.16)", whiteSpace: "nowrap", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "6px" }}
                  >
                    <Sparkles size={13} aria-hidden="true" />
                    <span>Discover Similar Titles</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="hero-code" aria-label="API example code" style={{ margin: 0 }}>
              <div className="code-window-chrome" aria-hidden="true">
                <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                  <span className="dot red" />
                  <span className="dot yellow" />
                  <span className="dot green" />
                </div>
                <div className="code-tabs" style={{ display: "flex", gap: "2px", marginLeft: "16px" }}>
                  <button
                    type="button"
                    className={`code-tab-btn ${activeLang === "curl" ? "active" : ""}`}
                    style={{
                      background: activeLang === "curl" ? "rgba(255,255,255,0.06)" : "transparent",
                      border: "none",
                      color: activeLang === "curl" ? "#e3e0f8" : "#958da1",
                      padding: "4px 10px",
                      borderRadius: "6px",
                      fontSize: "0.75rem",
                      fontWeight: "600",
                      cursor: "pointer"
                    }}
                    onClick={() => setActiveLang("curl")}
                  >
                    cURL
                  </button>
                  <button
                    type="button"
                    className={`code-tab-btn ${activeLang === "python" ? "active" : ""}`}
                    style={{
                      background: activeLang === "python" ? "rgba(255,255,255,0.06)" : "transparent",
                      border: "none",
                      color: activeLang === "python" ? "#e3e0f8" : "#958da1",
                      padding: "4px 10px",
                      borderRadius: "6px",
                      fontSize: "0.75rem",
                      fontWeight: "600",
                      cursor: "pointer"
                    }}
                    onClick={() => setActiveLang("python")}
                  >
                    Python
                  </button>
                  <button
                    type="button"
                    className={`code-tab-btn ${activeLang === "js" ? "active" : ""}`}
                    style={{
                      background: activeLang === "js" ? "rgba(255,255,255,0.06)" : "transparent",
                      border: "none",
                      color: activeLang === "js" ? "#e3e0f8" : "#958da1",
                      padding: "4px 10px",
                      borderRadius: "6px",
                      fontSize: "0.75rem",
                      fontWeight: "600",
                      cursor: "pointer"
                    }}
                    onClick={() => setActiveLang("js")}
                  >
                    Node.js
                  </button>
                </div>
              </div>
              <pre className="code-block" style={{ minHeight: "260px" }}>
                <code key={activeLang} className="fade-in-content">{codeSnippets[activeLang]}</code>
              </pre>
            </div>
          )}
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Social proof — benchmark numbers                                    */}
      {/* ------------------------------------------------------------------ */}
      <section
        className="benchmarks-section"
        aria-labelledby="benchmarks-heading"
      >
        <h2 id="benchmarks-heading" className="visually-hidden">
          Performance benchmarks
        </h2>
        <div className="benchmarks-grid" role="list">
          {BENCHMARKS.map((b) => (
            <div
              key={b.label}
              className="benchmark-card"
              role="listitem"
              aria-label={`${b.label}: ${b.value} — ${b.sublabel}`}
            >
              <strong className="benchmark-value">{b.value}</strong>
              <span className="benchmark-label">{b.label}</span>
              <span className="benchmark-sublabel">{b.sublabel}</span>
            </div>
          ))}
        </div>
        <p className="benchmarks-footnote">
          Evaluated on leave-one-out protocol, 200 users, 100 candidates per
          user. DR-optimized IPS weights. Full methodology in{" "}
          <a href="/docs/MODEL_CARDS.md" target="_blank" rel="noreferrer">
            model cards
          </a>
          .
        </p>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* How it works                                                        */}
      {/* ------------------------------------------------------------------ */}
      <section className="how-it-works" aria-labelledby="how-heading">
        <h2 id="how-heading">Up and running in 30 minutes</h2>
        <p className="section-subheading">
          No ML infrastructure. No model training. No embeddings pipeline to
          maintain. APEX handles all of it.
        </p>

        <ol className="steps-list" aria-label="Setup steps">
          {STEPS.map((step) => (
            <li key={step.number} className="step-item">
              <div className="step-number" aria-hidden="true">
                {step.number}
              </div>
              <div className="step-content">
                <h3>{step.title}</h3>
                <p>{step.description}</p>
                <pre className="step-code" aria-label={`Code example for step ${step.number}`}>
                  <code>{step.code}</code>
                </pre>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Feature highlights                                                  */}
      {/* ------------------------------------------------------------------ */}
      <section className="features-section" aria-labelledby="features-heading">
        <h2 id="features-heading">What powers APEX</h2>
        <p className="section-subheading">
          Every feature is production-ready and accessible through the same
          REST API — no separate SDKs or services to integrate.
        </p>

        <div className="features-grid" role="list">
          {FEATURES.map((feature) => (
            <article
              key={feature.title}
              className="feature-card"
              role="listitem"
            >
              <div className="feature-icon" aria-hidden="true">
                {feature.icon}
              </div>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
            </article>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Pricing teaser                                                      */}
      {/* ------------------------------------------------------------------ */}
      <section className="pricing-teaser" aria-labelledby="pricing-teaser-heading">
        <h2 id="pricing-teaser-heading">Start free, scale when ready</h2>

        <div className="teaser-cards" role="list">
          {/* Free */}
          <div className="teaser-card" role="listitem" aria-label="Free plan">
            <h3>Free</h3>
            <div className="teaser-price">$0</div>
            <ul aria-label="Free plan features">
              <li><CheckCircle2 size={14} aria-hidden="true" /> 100 requests / day</li>
              <li><CheckCircle2 size={14} aria-hidden="true" /> FAISS + TF-IDF</li>
              <li><CheckCircle2 size={14} aria-hidden="true" /> Full API surface</li>
            </ul>
            <button
              type="button"
              className="teaser-cta secondary"
              onClick={() => onNavigate("signup")}
              aria-label="Sign up for free plan"
            >
              Get started
            </button>
          </div>

          {/* Pro */}
          <div className="teaser-card highlighted" role="listitem" aria-label="Pro plan">
            <div className="teaser-badge">Most popular</div>
            <h3>Pro</h3>
            <div className="teaser-price">
              $299 <span>/mo</span>
            </div>
            <ul aria-label="Pro plan features">
              <li><CheckCircle2 size={14} aria-hidden="true" /> 10,000 requests / day</li>
              <li><CheckCircle2 size={14} aria-hidden="true" /> ONNX 6-model ensemble</li>
              <li><CheckCircle2 size={14} aria-hidden="true" /> LLM explanations</li>
            </ul>
            <button
              type="button"
              className="teaser-cta primary"
              onClick={() => onNavigate("pricing")}
              aria-label="View Pro plan details"
            >
              Start free trial
            </button>
          </div>

          {/* Enterprise */}
          <div className="teaser-card" role="listitem" aria-label="Enterprise plan">
            <h3>Enterprise</h3>
            <div className="teaser-price">Custom</div>
            <ul aria-label="Enterprise plan features">
              <li><CheckCircle2 size={14} aria-hidden="true" /> Unlimited requests</li>
              <li><CheckCircle2 size={14} aria-hidden="true" /> GPU ensemble (Tier 1)</li>
              <li><CheckCircle2 size={14} aria-hidden="true" /> 4-hour SLA</li>
            </ul>
            <button
              type="button"
              className="teaser-cta secondary"
              onClick={() => onNavigate("pricing")}
              aria-label="View Enterprise plan details"
            >
              Contact sales
            </button>
          </div>
        </div>

        <p className="pricing-link">
          <button
            type="button"
            className="text-link"
            onClick={() => onNavigate("pricing")}
            aria-label="View full pricing page"
          >
            View full pricing and feature comparison →
          </button>
        </p>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Trust signals                                                       */}
      {/* ------------------------------------------------------------------ */}
      <section className="trust-section" aria-labelledby="trust-heading">
        <h2 id="trust-heading" className="visually-hidden">
          Technical trust signals
        </h2>
        <div className="trust-grid" role="list">
          {[
            { icon: <Lock size={20} />, text: "GDPR-compliant differential privacy (ε-DP)" },
            { icon: <Database size={20} />, text: "Delta Lake bronze / silver / gold pipeline" },
            { icon: <BarChart3 size={20} />, text: "Prometheus + Grafana observability built-in" },
            { icon: <GitBranch size={20} />, text: "80%+ coverage · mutation testing · PBT invariants" },
          ].map((item) => (
            <div key={item.text} className="trust-item" role="listitem">
              <span aria-hidden="true">{item.icon}</span>
              <span>{item.text}</span>
            </div>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Footer                                                              */}
      {/* ------------------------------------------------------------------ */}
      <footer className="landing-footer" role="contentinfo">
        <div className="footer-brand">
          <strong>APEX</strong>
          <span>Recommendation API</span>
        </div>
        <nav className="footer-links" aria-label="Footer navigation">
          <button type="button" className="text-link" onClick={() => onNavigate("getting-started")}>
            Quickstart
          </button>
          <a href="/docs" target="_blank" rel="noreferrer">
            API docs
          </a>
          <button type="button" className="text-link" onClick={() => onNavigate("pricing")}>
            Pricing
          </button>
          <button type="button" className="text-link" onClick={() => onNavigate("status")}>
            Status
          </button>
          <a
            href="https://github.com/pavanbadempet/AI-Recommendation-System"
            target="_blank"
            rel="noreferrer"
            aria-label="APEX source code on GitHub (opens in new tab)"
          >
            GitHub
          </a>
        </nav>
        <p className="footer-legal">
          MIT License · Built with PyTorch, FastAPI, FAISS, and React
        </p>
      </footer>
    </main>
  );
}
