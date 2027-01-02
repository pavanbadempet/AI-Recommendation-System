import { onCLS, onFCP, onINP, onLCP, onTTFB, type Metric } from "web-vitals";

export type WebVitalSample = {
  name: Metric["name"];
  value: number;
  rating: Metric["rating"];
  id: string;
  recordedAt: string;
};

declare global {
  interface Window {
    __NOVA_WEB_VITALS__?: WebVitalSample[];
  }
}

export type WebVitalReporter = (sample: WebVitalSample) => void;

const defaultReporter: WebVitalReporter = (sample) => {
  if (typeof window === "undefined") return;
  const bucket = window.__NOVA_WEB_VITALS__ ?? [];
  bucket.push(sample);
  if (bucket.length > 50) {
    bucket.shift();
  }
  window.__NOVA_WEB_VITALS__ = bucket;
};

export function toWebVitalSample(metric: Pick<Metric, "name" | "value" | "rating" | "id">): WebVitalSample {
  return {
    name: metric.name,
    value: metric.value,
    rating: metric.rating,
    id: metric.id,
    recordedAt: new Date().toISOString(),
  };
}

export function initWebVitals(reporter: WebVitalReporter = defaultReporter): void {
  const handle = (metric: Metric) => {
    reporter(toWebVitalSample(metric));
  };
  onCLS(handle);
  onFCP(handle);
  onINP(handle);
  onLCP(handle);
  onTTFB(handle);
}
