import { AlertTriangle, CheckCircle2, Info, Lightbulb, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { translate } from '../i18n/translations';
import { apiRequest } from '../services/api';
import type { InsightsPayload } from '../types';
import { formatDateTime } from '../utils/format';

export function AiInsightsPage() {
  const { language } = useAuth();
  const [data, setData] = useState<InsightsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadInsights = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<InsightsPayload>(`/api/ai/insights?language=${language}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate AI insights.');
    } finally {
      setLoading(false);
    }
  }, [language]);

  useEffect(() => {
    loadInsights();
  }, [loadInsights]);

  const severityMeta = (severity: string) => {
    if (severity === 'critical') {
      return {
        label: 'Critical Attention',
        textClass: 'text-red-700',
        icon: <AlertTriangle className="h-4 w-4 text-red-600" />,
      };
    }
    if (severity === 'warning') {
      return {
        label: 'Action Recommended',
        textClass: 'text-amber-700',
        icon: <AlertTriangle className="h-4 w-4 text-amber-600" />,
      };
    }
    if (severity === 'positive') {
      return {
        label: 'Positive Trend',
        textClass: 'text-emerald-700',
        icon: <CheckCircle2 className="h-4 w-4 text-emerald-600" />,
      };
    }
    return {
      label: 'Observation',
      textClass: 'text-teal-700',
      icon: <Info className="h-4 w-4 text-teal-700" />,
    };
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {translate(language, 'navAiInsights')}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Personalized analysis of best-sellers, slow movers, expense spikes, and restock predictions from your history.
          </p>
        </div>

        <button
          type="button"
          onClick={loadInsights}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-semibold text-white hover:bg-[#17345E] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{loading ? 'Analyzing...' : translate(language, 'refreshInsights')}</span>
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-48 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : data && !data.sufficientData ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <Lightbulb className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-display text-lg font-bold text-slate-900">
            More Transaction History Needed for AI Insights
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-slate-600">
            {data.insufficientReason}
          </p>
        </div>
      ) : data ? (
        <div className="space-y-4">
          <p className="text-xs text-slate-500">
            Last analyzed: {formatDateTime(data.generatedAt)} · Language: {data.language.toUpperCase()}
          </p>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {data.insights.map((ins) => {
              const sev = severityMeta(ins.severity);
              return (
                <article
                  key={ins.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${sev.textClass}`}>
                        {sev.icon}
                        <span>{sev.label}</span>
                      </span>
                      <span className="text-xs font-medium text-slate-400 capitalize">
                        {ins.category.replace(/_/g, ' ')}
                      </span>
                    </div>

                    <h2 className="mt-3 font-display text-lg font-bold text-slate-900">{ins.title}</h2>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">{ins.explanation}</p>
                  </div>

                  <div className="mt-5 space-y-3 border-t border-slate-100 pt-4 text-xs">
                    <div>
                      <span className="font-semibold text-slate-500">Supporting Data: </span>
                      <span className="font-mono text-slate-800">{ins.supportingData}</span>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-3 text-slate-800">
                      <span className="font-semibold text-teal-800">Suggested Action: </span>
                      <span>{ins.suggestedAction}</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
