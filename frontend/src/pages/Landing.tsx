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

import { Badge, Button } from "../components/ui";
import { cn } from "../lib/utils";

interface LandingProps {
  onNavigate: (page: string) => void;
}

const CODE_LANG_TABS: ReadonlyArray<{ id: "curl" | "python" | "js"; label: string }> = [
  { id: "curl", label: "cURL" },
  { id: "python", label: "Python" },
  { id: "js", label: "Node.js" },
];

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
            <Button
              variant="ghost"
              size="sm"
              className={cn(
                "hero-tab-btn h-auto rounded-[20px] border px-[15px] py-[7px] text-[0.8rem] font-bold transition-all duration-200",
                heroTab === "mobile"
                  ? "active border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)]"
                  : "border-white/10 bg-white/[0.04] text-[var(--muted)] hover:bg-white/[0.08] hover:text-ink",
              )}
              onClick={() => setHeroTab("mobile")}
            >
              <Film size={13} aria-hidden="true" />
              <span>Cinema Interface</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className={cn(
                "hero-tab-btn h-auto rounded-[20px] border px-[15px] py-[7px] text-[0.8rem] font-bold transition-all duration-200",
                heroTab === "code"
                  ? "active border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)]"
                  : "border-white/10 bg-white/[0.04] text-[var(--muted)] hover:bg-white/[0.08] hover:text-ink",
              )}
              onClick={() => setHeroTab("code")}
            >
              <Terminal size={13} aria-hidden="true" />
              <span>Developer API</span>
            </Button>
          </div>

          {heroTab === "mobile" ? (
            <div className="landing-app-preview" aria-label="Interactive cinema streaming preview">
              <div className="app-preview-header">
                <div className="flex min-w-0 items-center gap-1.5">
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
                  <Sparkles size={14} className="mt-0.5 shrink-0 text-[var(--cinema-gold)]" />
                  <span className="app-preview-prompt">Atmospheric neo-noir psychological thrillers with high-entropy plot twists</span>
                  <span className="app-preview-model-chip">768-D</span>
                </div>

                <div className="app-preview-tag-row">
                  <Badge className="whitespace-nowrap border-[rgba(245,197,24,0.28)] bg-[rgba(245,197,24,0.1)] px-2 py-[3px] text-[0.65rem] font-medium tracking-normal text-[var(--cinema-gold)]">
                    Psychological Thriller
                  </Badge>
                  <Badge className="whitespace-nowrap border-white/[0.08] bg-white/[0.04] px-2 py-[3px] text-[0.65rem] font-medium tracking-normal text-[var(--muted)]">
                    Neo-Noir
                  </Badge>
                  <Badge className="whitespace-nowrap border-white/[0.08] bg-white/[0.04] px-2 py-[3px] text-[0.65rem] font-medium tracking-normal text-[var(--muted)]">
                    Mystery
                  </Badge>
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
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="app-preview-name text-[0.95rem] font-bold text-white">Se7en (1995)</span>
                      <span className="app-preview-score whitespace-nowrap text-[0.85rem] font-bold text-[var(--cinema-gold)]">8.6 ★</span>
                    </div>
                    <span className="app-preview-meta text-[0.75rem] text-[var(--muted)]">Crime, Thriller, Mystery • Dir. David Fincher</span>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      <span className="rounded-[6px] border border-white/[0.18] bg-white/[0.08] px-2 py-0.5 text-[0.68rem] font-bold text-zinc-50">
                        Vector Similarity: 94% Match
                      </span>
                      <span className="rounded-[6px] border border-emerald-500/25 bg-emerald-500/[0.12] px-2 py-0.5 text-[0.68rem] font-semibold text-emerald-400">
                        Multi-Hop KG Overlap
                      </span>
                    </div>
                    <div className="mt-1.5 rounded-[10px] border border-white/[0.12] bg-white/[0.04] px-2.5 py-2">
                      <span className="flex items-center gap-1 text-[0.7rem] font-bold text-zinc-200">
                        <Sparkles size={11} className="shrink-0" /> AI Neural Recommender Rationale
                      </span>
                      <p className="mt-0.5 mb-0 text-[0.75rem] leading-[1.35] text-white/75">
                        High cosine proximity in thematic latent space; shares director style, grim detective cinematography, and psychological dissonance.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="app-preview-actions">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onNavigate("profile")}
                    className="h-auto flex-[1_1_130px] rounded-[10px] border-white/[0.14] bg-white/[0.06] px-3 py-2 text-[0.75rem] font-semibold text-white"
                  >
                    + Add to Watchlist
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => onNavigate("search")}
                    className="h-auto flex-[1_1_150px] gap-1.5 rounded-[10px] bg-[var(--accent)] px-3 py-2 text-[0.75rem] font-bold text-[var(--accent-ink)] shadow-[0_4px_14px_rgba(250,250,250,0.16)]"
                  >
                    <Sparkles size={13} aria-hidden="true" />
                    <span>Discover Similar Titles</span>
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div className="hero-code m-0" aria-label="API example code">
              <div className="code-window-chrome" aria-hidden="true">
                <div className="flex items-center gap-1.5">
                  <span className="dot red" />
                  <span className="dot yellow" />
                  <span className="dot green" />
                </div>
                <div className="code-tabs ml-4 flex gap-0.5">
                  {CODE_LANG_TABS.map(({ id, label }) => (
                    <button
                      key={id}
                      type="button"
                      className={cn(
                        "code-tab-btn cursor-pointer rounded-[6px] border-0 px-2.5 py-1 text-[0.75rem] font-semibold transition-colors",
                        activeLang === id
                          ? "active bg-white/[0.06] text-[#e3e0f8]"
                          : "bg-transparent text-[#958da1] hover:text-[#e3e0f8]",
                      )}
                      onClick={() => setActiveLang(id)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <pre className="code-block min-h-[260px]">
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
