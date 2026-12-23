import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Info,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import {
  formatDateWithWeekday,
  formatHourRange,
  ROOMS,
} from '../shared/catalog';
import type { AiRecommendResponse } from '../types/booking';

const STARTER_PROMPTS = [
  '這週四下午想拍作品集照片，需要哪間教室跟器材？',
  '12/02 下午想開 4 人專題小組討論，順便借投影機',
  '這週五需要做模型與搬運大型作品，推薦可借時段',
];

export function AiAdvisorDrawer() {
  const {
    aiAdvisorOpen,
    setAiAdvisorOpen,
    openRoomForm,
    openEquipmentForm,
    setActiveTab,
    user,
  } = useApp();

  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AiRecommendResponse | null>(null);

  if (!aiAdvisorOpen) return null;

  const runRecommend = async (text: string) => {
    const query = text.trim();
    if (!query) {
      setError('請先描述您的使用目的、日期與人數需求。');
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    const res = await api.aiRecommend(query);
    setLoading(false);
    if (!res.ok) {
      setError(res.data.error || 'AI 顧問暫時無法回覆，請稍後再試。');
      return;
    }
    setResult(res.data);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runRecommend(prompt);
  };

  return (
    <div
      style={{ backgroundColor: 'var(--overlay-scrim)' }}
      className="fixed inset-0 z-50 flex justify-end backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-advisor-title"
    >
      <div className="fade-in-soft flex h-full w-full max-w-lg flex-col border-l border-[var(--border-line)] bg-[var(--bg-surface)]">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-line)] bg-[var(--bg-sticky)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--accent-soft-border)] bg-[var(--accent-soft-bg)]">
              <Sparkles className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            </span>
            <div>
              <h2 id="ai-advisor-title" className="text-base font-bold text-[var(--ink-primary)]">
                AI 借用顧問
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                依課表與 {user?.track} 資格推薦未來 7 天可借方案
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAiAdvisorOpen(false)}
            aria-label="關閉 AI 借用顧問"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-[12px] text-[var(--ink-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          <div>
            <p className="text-xs font-medium text-[var(--ink-muted)]">試著這樣問</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {STARTER_PROMPTS.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => {
                    setPrompt(sample);
                    void runRecommend(sample);
                  }}
                  className="min-h-[38px] cursor-pointer rounded-[10px] border border-[var(--border-line)] bg-[var(--bg-input)] px-3 py-1.5 text-left text-xs text-[var(--ink-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--ink-primary)]"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <label
              htmlFor="ai-prompt-input"
              className="block text-sm font-medium text-[var(--ink-secondary)]"
            >
              描述您的借用需求
            </label>
            <textarea
              id="ai-prompt-input"
              rows={3}
              value={prompt}
              onChange={(e) => {
                setPrompt(e.target.value);
                if (error) setError(null);
              }}
              placeholder="例如：這週四下午想跟 3 位組員討論並用投影機，哪一間教室方便？"
              className="w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-input)] p-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-faint)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25"
            />
            <button
              type="submit"
              disabled={loading}
              className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-[12px] bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>正在快速推薦方案…</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>取得 AI 推薦</span>
                </>
              )}
            </button>
          </form>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[12px] border border-[var(--st-err-border)] bg-[var(--st-err-bg)] px-4 py-3 text-sm text-[var(--st-err-fg)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {result && (
            <div className="fade-in-soft space-y-4">
              <div className="rounded-[12px] border border-[var(--border-line)] bg-[var(--bg-input)] p-4">
                <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                  {result.summary}
                </p>
              </div>

              {result.warnings.length > 0 && (
                <div className="rounded-[12px] border border-[var(--st-warn-border)] bg-[var(--st-warn-bg)] p-4 text-sm text-[var(--st-warn-fg)]">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>注意事項提醒</span>
                  </div>
                  <ul className="mt-1.5 space-y-1 pl-5 text-xs leading-relaxed text-[var(--st-warn-body)]">
                    {result.warnings.map((w, i) => (
                      <li key={i} className="list-disc">
                        {w}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {result.rooms.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                    推薦可借教室與時段
                  </h3>
                  {result.rooms.map((rec, idx) => {
                    const room = ROOMS.find((r) => r.code === rec.roomCode);
                    return (
                      <div
                        key={`${rec.roomCode}-${rec.date}-${idx}`}
                        className="rounded-[12px] border border-[var(--border-line)] bg-[var(--bg-input)] p-4"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-num text-xl font-bold text-[var(--ink-primary)]">
                            {rec.roomCode}
                            <span className="ml-2 font-sans text-sm font-medium text-[var(--ink-muted)]">
                              {room?.name}
                            </span>
                          </span>
                          <span className="rounded-[8px] border border-[var(--st-avail-border)] bg-[var(--st-avail-bg)] px-2 py-0.5 text-xs font-medium text-[var(--st-avail-fg)]">
                            可借
                          </span>
                        </div>
                        <p className="font-num mt-1 text-sm font-medium text-[var(--accent)]">
                          {formatDateWithWeekday(rec.date)} ·{' '}
                          {formatHourRange(rec.startHour, rec.endHour)}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
                          {rec.reason}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setAiAdvisorOpen(false);
                            openRoomForm({
                              roomCode: rec.roomCode,
                              date: rec.date,
                              startHour: rec.startHour,
                              endHour: rec.endHour,
                            });
                          }}
                          className="mt-3 flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-[12px] bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
                        >
                          <span>套用到教室申請表</span>
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {result.equipment.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                    建議搭配器材
                  </h3>
                  {result.equipment.map((eq) => (
                    <div
                      key={eq.equipmentId}
                      className="flex items-center justify-between gap-3 rounded-[12px] border border-[var(--border-line)] bg-[var(--bg-input)] p-3.5"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[var(--ink-primary)]">
                          {eq.equipmentName}
                          <span className="font-num ml-1.5 text-xs font-medium text-[var(--ink-muted)]">
                            ×{eq.quantity}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-[var(--ink-muted)]">{eq.reason}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setAiAdvisorOpen(false);
                          setActiveTab('equipment');
                          openEquipmentForm({ equipmentId: eq.equipmentId });
                        }}
                        className="min-h-[40px] shrink-0 cursor-pointer rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--ink-primary)]"
                      >
                        去借用
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
