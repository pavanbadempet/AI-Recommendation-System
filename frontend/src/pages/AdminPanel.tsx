import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, Lock, RefreshCw, Settings } from "lucide-react";
import { apiPost } from "../api";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../components/ui";

type WeightsResponse = {
  status: string;
  weights: Record<string, number>;
  source: "file" | "defaults";
};

function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="admin-error-banner" role="alert" aria-live="assertive">
      <AlertTriangle size={16} aria-hidden="true" />
      {message}
    </div>
  );
}

function WeightsTable({ weights, source }: { weights: Record<string, number>; source: string }) {
  const models = ["lightgcn", "quantum", "sasrec", "kan", "hyperbolic", "diffusion"];
  const rows = models.map((model) => ({
    model,
    weight: weights[model] ?? 0,
  }));

  return (
    <div className="weights-table-wrapper" aria-label="Ensemble model weights">
      <div className="eval-meta flex items-center gap-2">
        <span>Source:</span>
        <Badge variant="pill">{source}</Badge>
      </div>
      <table className="eval-table" aria-label="Ensemble weights">
        <caption className="visually-hidden">Ensemble model weights</caption>
        <thead>
          <tr>
            <th scope="col">Model</th>
            <th scope="col">Weight</th>
            <th scope="col">Share</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ model, weight }) => (
            <tr key={model}>
              <td className="capitalize">{model}</td>
              <td className="tabular-nums font-mono">{weight.toFixed(4)}</td>
              <td>
                <div className="weight-bar-wrapper" aria-label={`${(weight * 100).toFixed(1)}%`}>
                  <div
                    className="weight-bar"
                    style={{ width: `${Math.max(2, weight * 100)}%` }}
                    role="presentation"
                  />
                  <span className="tabular-nums">{(weight * 100).toFixed(1)}%</span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AdminPanel({ token }: { token: string | null }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<WeightsResponse | null>(null);
  const [success, setSuccess] = useState(false);

  if (!token) {
    return (
      <section className="admin-shell" aria-labelledby="admin-heading">
        <Card className="admin-gate-card">
          <div className="admin-gate-icon" aria-hidden="true">
            <Lock size={24} />
          </div>
          <h2 id="admin-heading">Admin Panel</h2>
          <p className="admin-gate-alert" role="alert">Admin access required.</p>
          <p className="admin-gate-note">
            Sign in with an administrator session to manage ensemble weights and reload serving configuration.
          </p>
        </Card>
      </section>
    );
  }

  async function reloadWeights() {
    setLoading(true);
    setError(null);
    setResult(null);
    setSuccess(false);

    try {
      const res = await apiPost<WeightsResponse>(
        "/v1/admin/reload-ensemble-weights",
        {},
        15000,
      );
      setResult(res.data);
      setSuccess(true);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "An unexpected error occurred. Please try again.";
      setError(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="admin-shell" aria-labelledby="admin-heading">
      <div className="dashboard-header">
        <div>
          <h2 id="admin-heading">
            <Settings size={20} aria-hidden="true" />
            Admin Panel
          </h2>
          <p className="dashboard-subtitle">
            Manage ensemble weights and system configuration.
          </p>
        </div>
      </div>

      <Card className="dashboard-card" aria-label="Ensemble weights management">
        <CardHeader className="p-0 pb-2">
          <CardTitle className="dashboard-card-title">
            <RefreshCw size={16} aria-hidden="true" />
            Ensemble Weights
          </CardTitle>
          <CardDescription className="eval-meta">
            Reload the ensemble model weights from <code>models/ensemble_weights.json</code> without
            restarting the server.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0 pt-2">
          <Button
            variant="primary"
            className="primary-action mt-3"
            onClick={reloadWeights}
            disabled={loading}
            aria-busy={loading}
            aria-label="Reload ensemble weights"
          >
            {loading ? (
              <>
                <Loader2 size={16} className="spin" aria-hidden="true" />
                Reloading…
              </>
            ) : (
              <>
                <RefreshCw size={16} aria-hidden="true" />
                Reload Ensemble Weights
              </>
            )}
          </Button>

          {error && <ErrorBanner message={error} />}

          {success && result && (
            <div className="admin-success" role="status" aria-live="polite">
              <CheckCircle2 size={16} aria-hidden="true" />
              Weights reloaded successfully.
            </div>
          )}

          {result?.weights && (
            <WeightsTable weights={result.weights} source={result.source} />
          )}
        </CardContent>
      </Card>
    </section>
  );
}
