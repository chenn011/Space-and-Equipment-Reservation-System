import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CalendarDays,
  Check,
  Info,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import {
  EQUIPMENT_LIST,
  FIXED_NOW_DATE,
  formatDateWithWeekday,
  formatHour,
  formatHourRange,
  formatShortDate,
  getNextSevenDays,
  getWeekdayZh,
  HOURS,
  isWeekend,
  maxAllowedDate,
  PURPOSE_CATEGORIES,
  ROOM_RULES,
  ROOMS,
} from '../shared/catalog';
import type { AiCheckResponse, PurposeCategory } from '../types/booking';

export function RoomApplicationModal() {
  const {
    user,
    roomFormPreset,
    closeRoomForm,
    showSubmitted,
    openEquipmentForm,
    setActiveTab,
  } = useApp();

  const editing = roomFormPreset?.editBooking;

  const [roomCode, setRoomCode] = useState(editing?.roomCode || roomFormPreset?.roomCode || ROOMS[0].code);
  const [date, setDate] = useState(editing?.date ?? roomFormPreset?.date ?? '');
  const [startHour, setStartHour] = useState<number | ''>(
    editing?.startHour ?? roomFormPreset?.startHour ?? ''
  );
  const [endHour, setEndHour] = useState<number | ''>(
    editing?.endHour ?? roomFormPreset?.endHour ?? ''
  );
  const [headcount, setHeadcount] = useState(editing?.headcount ? String(editing.headcount) : '2');
  const [purposeCategory, setPurposeCategory] = useState<PurposeCategory>(
    editing?.purposeCategory || '小組討論'
  );
  const [projectTitle, setProjectTitle] = useState(editing?.projectTitle || '');
  const [advisor, setAdvisor] = useState(editing?.advisor || '');
  const [notes, setNotes] = useState(editing?.notes || '');
  const [agreed, setAgreed] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [suggestions, setSuggestions] = useState<{ startHour: number; endHour: number }[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AiCheckResponse | null>(null);

  useEffect(() => {
    if (!roomFormPreset) return;
    const ed = roomFormPreset.editBooking;
    setRoomCode(ed?.roomCode || roomFormPreset.roomCode || ROOMS[0].code);
    setDate(ed?.date ?? roomFormPreset.date ?? '');
    setStartHour(ed?.startHour ?? roomFormPreset.startHour ?? '');
    setEndHour(ed?.endHour ?? roomFormPreset.endHour ?? '');
    setHeadcount(ed?.headcount ? String(ed.headcount) : '2');
    setPurposeCategory(ed?.purposeCategory || '小組討論');
    setProjectTitle(ed?.projectTitle || '');
    setAdvisor(ed?.advisor || '');
    setNotes(ed?.notes || '');
    setAgreed(false);
    setFieldErrors({});
    setSuggestions([]);
    setAiResult(null);
    setAiError(null);
  }, [roomFormPreset]);

  if (!roomFormPreset || !user) return null;

  const selectedRoom = ROOMS.find((r) => r.code === roomCode) || ROOMS[0];
  const next7 = getNextSevenDays(FIXED_NOW_DATE);
  const weekendSelected = date ? isWeekend(date) : false;

  const handleRoomChange = (nextCode: string) => {
    setRoomCode(nextCode);
    setAgreed(false);
    setSuggestions([]);
    setFieldErrors((prev) => {
      const copy = { ...prev };
      delete copy.time;
      return copy;
    });
  };

  const handleAiCheck = async () => {
    setAiLoading(true);
    setAiError(null);
    setAiResult(null);
    const res = await api.aiCheckBooking({
      draftType: 'room',
      roomCode,
      date,
      startHour,
      endHour,
      headcount,
      purposeCategory,
      projectTitle,
      notes,
    });
    setAiLoading(false);
    if (!res.ok) {
      setAiError(res.data.error || 'AI 檢查暫時無法使用。');
      return;
    }
    setAiResult(res.data);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!date) errs.date = '請先選擇日期';
    if (startHour === '' || endHour === '') errs.time = '請選擇開始與結束時間';
    else if (Number(endHour) <= Number(startHour)) errs.time = '結束時間必須晚於開始時間';
    if (!headcount || Number(headcount) < 1) errs.headcount = '請輸入有效的使用人數';
    if (!projectTitle.trim()) errs.projectTitle = '請填寫課程或專題名稱';
    if (!advisor.trim()) errs.advisor = '請填寫指導老師';
    if (!agreed) errs.agreed = '送出前請先閱讀並勾選同意借用注意事項';

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setSubmitting(true);
    setFieldErrors({});
    setSuggestions([]);
    const res = await api.submitRoomBooking({
      roomCode,
      date,
      startHour: Number(startHour),
      endHour: Number(endHour),
      headcount: Number(headcount),
      purposeCategory,
      projectTitle: projectTitle.trim(),
      advisor: advisor.trim(),
      notes: notes.trim(),
      editBookingId: editing?.id,
    });
    setSubmitting(false);

    if (!res.ok || !res.data.booking) {
      const f = res.data.field || 'form';
      setFieldErrors({ [f]: res.data.error || '無法送出申請，請檢查欄位。' });
      if (res.data.suggestions) setSuggestions(res.data.suggestions);
      return;
    }

    closeRoomForm();
    showSubmitted(res.data.booking, Boolean(editing));
  };

  const inputCls =
    'h-12 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-3.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-faint)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25';

  return (
    <div
      style={{ backgroundColor: 'var(--overlay-scrim)' }}
      className="fixed inset-0 z-50 flex items-center justify-center backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="room-form-title"
    >
      <div
        style={{ boxShadow: 'var(--shadow-modal)' }}
        className="fade-in-soft flex h-full w-full flex-col overflow-hidden bg-[var(--bg-surface)] sm:h-auto sm:max-h-[92vh] sm:max-w-2xl sm:rounded-[16px] sm:border sm:border-[var(--border-strong)]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-line)] bg-[var(--bg-sticky)] px-5 py-4 sm:px-6">
          <div>
            <h2 id="room-form-title" className="text-lg font-bold text-[var(--ink-primary)]">
              {editing ? '修改教室申請' : '教室申請表單'}
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">依步驟完成填寫，送出後等待系辦審核</p>
          </div>
          <button
            type="button"
            onClick={closeRoomForm}
            aria-label="關閉申請表單"
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-[12px] text-[var(--ink-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          id="room-application-form"
          onSubmit={handleSubmit}
          noValidate
          className="flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-6"
        >
          {/* Step 1 */}
          <section>
            <label htmlFor="rf-room" className="mb-2 block text-sm font-bold text-[var(--ink-primary)]">
              步驟 1 · 選擇教室
            </label>
            <select
              id="rf-room"
              value={roomCode}
              onChange={(e) => handleRoomChange(e.target.value)}
              className={`${inputCls} font-medium`}
            >
              {ROOMS.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.code} {r.name}（{r.floor}）
                </option>
              ))}
            </select>
          </section>

          {/* Step 2 */}
          <section>
            <label htmlFor="rf-date" className="mb-2 block text-sm font-bold text-[var(--ink-primary)]">
              步驟 2 · 選擇借用日期
            </label>
            <div className="relative">
              <CalendarDays
                className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-[var(--accent)]"
                aria-hidden="true"
              />
              <input
                id="rf-date"
                type="date"
                value={date}
                min={FIXED_NOW_DATE}
                max={maxAllowedDate()}
                onClick={(e) => {
                  try {
                    (e.currentTarget as HTMLInputElement & { showPicker?: () => void }).showPicker?.();
                  } catch {
                    // ignore unsupported showPicker
                  }
                }}
                onChange={(e) => {
                  setDate(e.target.value);
                  setSuggestions([]);
                  setFieldErrors((p) => {
                    const c = { ...p };
                    delete c.date;
                    delete c.time;
                    return c;
                  });
                }}
                className="font-num h-14 w-full cursor-pointer rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-input)] pr-4 pl-12 text-base font-medium text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25"
              />
            </div>

            {!date && (
              <p className="mt-1.5 text-xs font-medium text-[var(--st-warn-fg)]">
                請先選擇日期
              </p>
            )}

            <div className="no-scrollbar mt-2.5 flex gap-2 overflow-x-auto pb-1">
              {next7.map((d) => {
                const active = date === d;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      setDate(d);
                      setSuggestions([]);
                      setFieldErrors((p) => {
                        const c = { ...p };
                        delete c.date;
                        delete c.time;
                        return c;
                      });
                    }}
                    className={`flex min-h-[48px] min-w-[66px] shrink-0 cursor-pointer flex-col items-center justify-center rounded-[12px] border px-2 py-1 text-xs transition-colors ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                        : 'border-[var(--border-line)] bg-[var(--bg-input)] text-[var(--ink-secondary)] hover:border-[var(--accent)]'
                    }`}
                  >
                    <span className={active ? 'opacity-85' : 'text-[var(--ink-muted)]'}>
                      週{getWeekdayZh(d)}
                    </span>
                    <span className="font-num font-semibold">{formatShortDate(d)}</span>
                  </button>
                );
              })}
            </div>

            {weekendSelected && (
              <div
                role="note"
                className="mt-2.5 flex items-start gap-2 rounded-[12px] border border-[var(--st-warn-border)] bg-[var(--st-warn-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--st-warn-fg)]"
              >
                <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>假日借用須完成紙本簽核（前一個上班日 16:00 前送交系辦核對）</span>
              </div>
            )}

            {fieldErrors.date && (
              <p role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[var(--st-err-fg)]">
                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{fieldErrors.date}</span>
              </p>
            )}
          </section>

          {/* Step 3 */}
          <section>
            <p className="mb-2 text-sm font-bold text-[var(--ink-primary)]">
              步驟 3 · 選擇時段（整點 08:00–22:00）
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="rf-start" className="mb-1 block text-xs text-[var(--ink-muted)]">
                  開始時間
                </label>
                <select
                  id="rf-start"
                  value={startHour}
                  onChange={(e) => {
                    const val = e.target.value === '' ? '' : Number(e.target.value);
                    setStartHour(val);
                    if (val !== '' && (endHour === '' || Number(endHour) <= val)) {
                      setEndHour(Math.min(22, val + 1));
                    }
                    setSuggestions([]);
                    setFieldErrors((p) => {
                      const c = { ...p };
                      delete c.time;
                      return c;
                    });
                  }}
                  className={`${inputCls} font-num`}
                >
                  <option value="">請選擇</option>
                  {HOURS.map((h) => (
                    <option key={h} value={h}>
                      {formatHour(h)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="rf-end" className="mb-1 block text-xs text-[var(--ink-muted)]">
                  結束時間
                </label>
                <select
                  id="rf-end"
                  value={endHour}
                  onChange={(e) => {
                    const val = e.target.value === '' ? '' : Number(e.target.value);
                    setEndHour(val);
                    setSuggestions([]);
                    setFieldErrors((p) => {
                      const c = { ...p };
                      delete c.time;
                      return c;
                    });
                  }}
                  className={`${inputCls} font-num`}
                >
                  <option value="">請選擇</option>
                  {Array.from({ length: 14 }, (_, i) => i + 9).map((h) => (
                    <option key={h} value={h}>
                      {formatHour(h)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {fieldErrors.time && (
              <div role="alert" className="mt-2 rounded-[12px] border border-[var(--st-err-border)] bg-[var(--st-err-bg)] px-3.5 py-2.5 text-xs text-[var(--st-err-fg)]">
                <p className="font-medium">{fieldErrors.time}</p>
                {suggestions.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {suggestions.map((sg) => (
                      <button
                        key={`${sg.startHour}-${sg.endHour}`}
                        type="button"
                        onClick={() => {
                          setStartHour(sg.startHour);
                          setEndHour(Math.min(sg.endHour, sg.startHour + 2));
                          setFieldErrors((p) => {
                            const c = { ...p };
                            delete c.time;
                            return c;
                          });
                          setSuggestions([]);
                        }}
                        className="font-num cursor-pointer rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--accent)]"
                      >
                        改選 {formatHourRange(sg.startHour, sg.endHour)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Step 4 */}
          <section className="space-y-4">
            <p className="text-sm font-bold text-[var(--ink-primary)]">步驟 4 · 填寫資料</p>

            <div className="grid grid-cols-2 gap-3 rounded-[12px] border border-[var(--border-line)] bg-[var(--bg-input)] p-3.5 text-sm">
              <div>
                <div className="text-xs text-[var(--ink-muted)]">申請人姓名</div>
                <div className="mt-0.5 font-semibold text-[var(--ink-primary)]">{user.name}</div>
              </div>
              <div>
                <div className="text-xs text-[var(--ink-muted)]">學號</div>
                <div className="font-num mt-0.5 font-semibold text-[var(--ink-primary)]">
                  {user.studentId}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="rf-headcount" className="mb-1 block text-sm font-medium text-[var(--ink-secondary)]">
                  使用人數
                </label>
                <input
                  id="rf-headcount"
                  type="number"
                  min={1}
                  max={99}
                  value={headcount}
                  onChange={(e) => {
                    setHeadcount(e.target.value);
                    setFieldErrors((p) => {
                      const c = { ...p };
                      delete c.headcount;
                      return c;
                    });
                  }}
                  className={`${inputCls} font-num`}
                />
                {fieldErrors.headcount && (
                  <p role="alert" className="mt-1 text-xs font-medium text-[var(--st-err-fg)]">
                    {fieldErrors.headcount}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="rf-purpose" className="mb-1 block text-sm font-medium text-[var(--ink-secondary)]">
                  用途分類
                </label>
                <select
                  id="rf-purpose"
                  value={purposeCategory}
                  onChange={(e) => setPurposeCategory(e.target.value as PurposeCategory)}
                  className={inputCls}
                >
                  {PURPOSE_CATEGORIES.map((pc) => (
                    <option key={pc} value={pc}>
                      {pc}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="rf-title" className="mb-1 block text-sm font-medium text-[var(--ink-secondary)]">
                  課程或專題名稱
                </label>
                <input
                  id="rf-title"
                  type="text"
                  value={projectTitle}
                  onChange={(e) => {
                    setProjectTitle(e.target.value);
                    setFieldErrors((p) => {
                      const c = { ...p };
                      delete c.projectTitle;
                      return c;
                    });
                  }}
                  placeholder="例如：畢業設計小組討論"
                  className={inputCls}
                />
                {fieldErrors.projectTitle && (
                  <p role="alert" className="mt-1 text-xs font-medium text-[var(--st-err-fg)]">
                    {fieldErrors.projectTitle}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="rf-advisor" className="mb-1 block text-sm font-medium text-[var(--ink-secondary)]">
                  指導老師
                </label>
                <input
                  id="rf-advisor"
                  type="text"
                  value={advisor}
                  onChange={(e) => {
                    setAdvisor(e.target.value);
                    setFieldErrors((p) => {
                      const c = { ...p };
                      delete c.advisor;
                      return c;
                    });
                  }}
                  placeholder="請填寫指導老師姓名"
                  className={inputCls}
                />
                {fieldErrors.advisor && (
                  <p role="alert" className="mt-1 text-xs font-medium text-[var(--st-err-fg)]">
                    {fieldErrors.advisor}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="rf-notes" className="mb-1 block text-sm font-medium text-[var(--ink-secondary)]">
                備註（選填）
              </label>
              <textarea
                id="rf-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="如有補充說明可填寫於此"
                className="w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-input)] p-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-faint)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25"
              />
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleAiCheck}
                disabled={aiLoading}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] border border-[var(--accent-soft-border)] bg-[var(--accent-soft-bg)] px-4 text-sm font-medium text-[var(--accent-soft-ink)] hover:border-[var(--accent)] disabled:opacity-60"
              >
                {aiLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
                ) : (
                  <Sparkles className="h-4 w-4 text-[var(--accent)]" />
                )}
                <span>{aiLoading ? 'AI 檢查中…' : 'AI 檢查申請內容與建議器材'}</span>
              </button>

              {aiError && (
                <div className="rounded-[12px] border border-[var(--st-err-border)] bg-[var(--st-err-bg)] px-3.5 py-2.5 text-xs text-[var(--st-err-fg)]">
                  {aiError}
                </div>
              )}

              {aiResult && (
                <div className="fade-in-soft rounded-[12px] border border-[var(--accent-soft-border)] bg-[var(--bg-input)] p-4 text-sm">
                  <div className="font-semibold text-[var(--ink-primary)]">
                    AI 檢查結果：{aiResult.summary}
                  </div>
                  {aiResult.tips.length > 0 && (
                    <ul className="mt-2 space-y-1 pl-5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                      {aiResult.tips.map((tip, i) => (
                        <li key={i} className="list-disc">
                          {tip}
                        </li>
                      ))}
                    </ul>
                  )}
                  {aiResult.suggestedEquipmentIds.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border-line)] pt-2.5">
                      <span className="text-xs text-[var(--ink-muted)]">順便借用：</span>
                      {aiResult.suggestedEquipmentIds.map((eqId) => {
                        const eq = EQUIPMENT_LIST.find((e) => e.id === eqId);
                        if (!eq) return null;
                        return (
                          <button
                            key={eqId}
                            type="button"
                            onClick={() => {
                              setActiveTab('equipment');
                              openEquipmentForm({
                                equipmentId: eqId,
                                borrowDate: date || undefined,
                                returnDate: date || undefined,
                              });
                            }}
                            className="cursor-pointer rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--accent)] hover:border-[var(--accent)]"
                          >
                            {eq.name}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* Step 5 */}
          <section className="space-y-3">
            <p className="text-sm font-bold text-[var(--ink-primary)]">步驟 5 · 確認注意事項</p>
            <div className="rounded-[12px] border border-[var(--st-warn-border)] bg-[var(--st-warn-bg)] p-4 text-[var(--st-warn-body)]">
              <ul className="space-y-1.5 pl-5 text-sm leading-relaxed">
                {ROOM_RULES.map((rule, idx) => (
                  <li key={idx} className="list-disc">
                    {rule.prefix}
                    <strong className="font-bold text-[var(--ink-primary)]">{rule.bold}</strong>
                    {rule.suffix}
                  </li>
                ))}
              </ul>
            </div>

            <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-[12px] border border-[var(--border-line)] bg-[var(--bg-input)] px-4 py-2.5 text-sm font-medium text-[var(--ink-primary)]">
              <span className="relative flex h-5 w-5 shrink-0 items-center justify-center">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => {
                    setAgreed(e.target.checked);
                    setFieldErrors((p) => {
                      const c = { ...p };
                      delete c.agreed;
                      return c;
                    });
                  }}
                  className="peer h-5 w-5 cursor-pointer appearance-none rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-surface)] checked:border-[var(--accent)] checked:bg-[var(--accent)]"
                />
                <Check
                  className="pointer-events-none absolute h-3.5 w-3.5 text-[var(--accent-ink)] opacity-0 peer-checked:opacity-100"
                  strokeWidth={3}
                />
              </span>
              <span>我已完整閱讀並同意遵守上述 {selectedRoom.code} 教室借用規則</span>
            </label>
            {fieldErrors.agreed && (
              <p role="alert" className="text-xs font-medium text-[var(--st-err-fg)]">
                {fieldErrors.agreed}
              </p>
            )}
          </section>

          <section className="rounded-[12px] border border-[var(--border-line)] bg-[var(--bg-input)] p-4 text-sm">
            <div className="mb-2 font-bold text-[var(--ink-primary)]">申請摘要</div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs sm:text-sm">
              <dt className="text-[var(--ink-muted)]">申請人姓名</dt>
              <dd className="text-right font-medium text-[var(--ink-primary)]">{user.name}</dd>
              <dt className="text-[var(--ink-muted)]">教室</dt>
              <dd className="font-num text-right font-semibold text-[var(--ink-primary)]">
                {selectedRoom.code} {selectedRoom.name}
              </dd>
              <dt className="text-[var(--ink-muted)]">日期</dt>
              <dd className="font-num text-right text-[var(--ink-primary)]">
                {date ? formatDateWithWeekday(date) : '尚未選擇'}
              </dd>
              <dt className="text-[var(--ink-muted)]">時段</dt>
              <dd className="font-num text-right text-[var(--ink-primary)]">
                {startHour !== '' && endHour !== ''
                  ? formatHourRange(Number(startHour), Number(endHour))
                  : '尚未選擇'}
              </dd>
              <dt className="text-[var(--ink-muted)]">人數</dt>
              <dd className="font-num text-right text-[var(--ink-primary)]">
                {headcount || '—'} 人
              </dd>
            </dl>
          </section>

          {fieldErrors.form && (
            <div role="alert" className="rounded-[12px] border border-[var(--st-err-border)] bg-[var(--st-err-bg)] px-4 py-3 text-sm font-medium text-[var(--st-err-fg)]">
              {fieldErrors.form}
            </div>
          )}
        </form>

        <div className="flex flex-col-reverse gap-2.5 border-t border-[var(--border-line)] bg-[var(--bg-sticky)] px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
          <button
            type="button"
            onClick={closeRoomForm}
            className="min-h-[44px] cursor-pointer rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 text-sm font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-elevated)]"
          >
            取消
          </button>
          <button
            type="submit"
            form="room-application-form"
            disabled={submitting}
            className="min-h-[44px] cursor-pointer rounded-[12px] bg-[var(--accent)] px-6 text-sm font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
          >
            {submitting ? '送出中…' : editing ? '送出修改並重新審核' : '送出申請'}
          </button>
        </div>
      </div>
    </div>
  );
}
