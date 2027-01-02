import React from "react";
import { Loader2 } from "lucide-react";
import { ErrorBoundary } from "../ErrorBoundary";
import type { AppPage, Movie, MovieTitle } from "../types";

const Dashboard = React.lazy(() => import("../pages/Dashboard").then((m) => ({ default: m.Dashboard })));
const KnowledgeGraphPage = React.lazy(() => import("../pages/KnowledgeGraph").then((m) => ({ default: m.KnowledgeGraphPage })));
const EvaluationPage = React.lazy(() => import("../pages/Evaluation").then((m) => ({ default: m.EvaluationPage })));
const UserProfilePage = React.lazy(() => import("../pages/UserProfile").then((m) => ({ default: m.UserProfilePage })));
const AdminPanel = React.lazy(() => import("../pages/AdminPanel").then((m) => ({ default: m.AdminPanel })));
const VectorSpace = React.lazy(() => import("../VectorSpace").then((m) => ({ default: m.VectorSpace })));
const DataEngineeringPage = React.lazy(() => import("../pages/DataEngineering").then((m) => ({ default: m.DataEngineeringPage })));

export function SuspenseFallback() {
  return (
    <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "200px", width: "100%", height: "100%" }}>
      <Loader2 className="spin" size={28} style={{ color: "var(--accent)" }} />
    </div>
  );
}

export function InnerPageOutlet({
  page,
  titles,
  token,
  username,
  onSelectMovie,
  onRequestLogin,
  onNavigate,
}: {
  page: AppPage;
  titles: MovieTitle[];
  token: string | null;
  username: string | null;
  onSelectMovie: (movie: Movie) => void;
  onRequestLogin: () => void;
  onNavigate: (page: AppPage) => void;
}) {
  return (
    <React.Suspense fallback={<SuspenseFallback />}>
      {page === "vector-space" && (
        <main className="app-shell inner-shell">
          <ErrorBoundary>
            <VectorSpace onSelectMovie={onSelectMovie} titles={titles} />
          </ErrorBoundary>
        </main>
      )}
      {page === "data-platform" && (
        <main className="app-shell inner-shell">
          <ErrorBoundary>
            <DataEngineeringPage />
          </ErrorBoundary>
        </main>
      )}
      {page === "dashboard" && (
        <main className="app-shell inner-shell">
          <ErrorBoundary>
            <Dashboard />
          </ErrorBoundary>
        </main>
      )}
      {page === "knowledge-graph" && (
        <main className="app-shell inner-shell">
          <ErrorBoundary>
            <KnowledgeGraphPage titles={titles} />
          </ErrorBoundary>
        </main>
      )}
      {page === "evaluation" && (
        <main className="app-shell inner-shell">
          <ErrorBoundary>
            <EvaluationPage />
          </ErrorBoundary>
        </main>
      )}
      {page === "profile" && (
        <main className="app-shell inner-shell">
          <ErrorBoundary>
            <UserProfilePage
              token={token}
              username={username}
              onRequestLogin={onRequestLogin}
              onSelectMovie={onSelectMovie}
              onNavigate={(p) => onNavigate(p as AppPage)}
            />
          </ErrorBoundary>
        </main>
      )}
      {page === "admin" && (
        <main className="app-shell inner-shell">
          <ErrorBoundary>
            <AdminPanel token={token} />
          </ErrorBoundary>
        </main>
      )}
    </React.Suspense>
  );
}
