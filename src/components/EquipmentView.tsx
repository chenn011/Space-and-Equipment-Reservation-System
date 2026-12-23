import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CalendarDays,
  Check,
  Info,
  LayoutGrid,
  List,
  Loader2,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import {
  EQUIPMENT_LIST,
  FIXED_NOW_DATE,
  formatDateWithWeekday,
  maxAllowedDate,
} from '../shared/catalog';
import type { AiCheckResponse, EquipmentAvailabilityItem } from '../types/booking';
import { EquipmentLineArt, TECH_IMAGES } from './MorandiArt';
import { EquipmentStatusBadge } from './StatusPill';

export function EquipmentView() {
  const {
    user,
    equipmentDateRange,
    setEquipmentDateRange,
    equipmentList,
    equipmentFormPreset,
    openEquipmentForm,
    closeEquipmentForm,
    showSubmitted,
  } = useApp();

  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [query, setQuery] = useState('');
  const [bannerFailed, setBannerFailed] = useState(false);

  const editing = equipmentFormPreset?.editBooking;
  const activeEquipId = editing?.equipmentId || equipmentFormPreset?.equipmentId || null;

  const [borrowDate, setBorrowDate] = useState('');
  const [returnDate, setReturnDate] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [purposeText, setPurposeText] = useState('');
  const [notes, setNotes] = useState('');
  const [agreedReturn, setAgreedReturn] = useState(false);
  const [modalAvail, setModalAvail] = useState<EquipmentAvailabilityItem | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiTip, setAiTip] = useState<AiCheckResponse | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const hasRange = Boolean(
    equipmentDateRange.borrowDate &&
      equipmentDateRange.returnDate &&
      equipmentDateRange.returnDate >= equipmentDateRange.borrowDate
  );

  useEffect(() => {
    if (!equipmentFormPreset || !activeEquipId) return;
    const ed = equipmentFormPreset.editBooking;
    setBorrowDate(
      ed?.borrowDate || equipmentFormPreset.borrowDate || equipmentDateRange.borrowDate || ''
    );
    setReturnDate(
      ed?.returnDate || equipmentFormPreset.returnDate || equipmentDateRange.returnDate || ''
    );
    setQuantity(ed?.quantity ? String(ed.quantity) : '1');
    setPurposeText(ed?.purposeText || '');
    setNotes(ed?.notes || '');
    setAgreedReturn(false);
    setModalError(null);
    setAiTip(null);
    setAiError(null);
  }, [equipmentFormPreset, activeEquipId, equipmentDateRange.borrowDate, equipmentDateRange.returnDate]);

  useEffect(() => {
    if (!activeEquipId) return;
    let mounted = true;
    const b = borrowDate || undefined;
    const r = returnDate && returnDate >= borrowDate ? returnDate : undefined;
    api.getEquipment(b, r, editing?.id).then((res) => {
      if (!mounted || !res.ok) return;
      const found = res.data.items.find((x) => x.id === activeEquipId) || null;
      setModalAvail(found);
    });
    return () => {
      mounted = false;
    };
  }, [activeEquipId, borrowDate, returnDate, editing?.id]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return equipmentList.filter((item) => {
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.restrictionLabel.toLowerCase().includes(q)
      );
    });
  }, [equipmentList, query]);

  const activeStatic = activeEquipId
    ? EQUIPMENT_LIST.find((e) => e.id === activeEquipId)
    : undefined;

  const handleAiCheck = async () => {
    setAiLoading(true);
    setAiError(null);
    setAiTip(null);
    const res = await api.aiCheckBooking({
      draftType: 'equipment',
      equipmentId: activeEquipId,
      quantity: Number(quantity),
      borrowDate,
      returnDate,
      purposeText,
      notes,
    });
    setAiLoading(false);
    if (!res.ok) {
      setAiError(res.data.error || 'AI 檢查暫時無法使用。');
      return;
    }
    setAiTip(res.data);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeEquipId || !modalAvail) return;
    if (modalAvail.status === '不符資格') {
      setModalError(modalAvail.ineligibleReason || '您的組別不符合此器材的借用資格。');
      return;
    }
    if (!borrowDate || !returnDate) {
      setModalError('請先選擇借用與歸還日期。');
      return;
    }
    if (returnDate < borrowDate) {
      setModalError('歸還日期不可早於借用日期。');
      return;
    }
    const qtyNum = Number(quantity);
    if (!Number.isInteger(qtyNum) || qtyNum < 1) {
      setModalError('借用數量至少為 1。');
      return;
    }
    if (qtyNum > modalAvail.availableStock) {
      setModalError(`所選日期區間內僅剩 ${modalAvail.availableStock} 件可借。`);
      return;
    }
    if (!purposeText.trim()) {
      setModalError('請填寫借用用途。');
      return;
    }
    if (!agreedReturn) {
      setModalError('送出前請先勾選同意按時歸還。');
      return;
    }

    setSubmitting(true);
    setModalError(null);
    const res = await api.submitEquipmentBooking({
      equipmentId: activeEquipId,
      quantity: qtyNum,
      borrowDate,
      returnDate,
      purposeText: purposeText.trim(),
      notes: notes.trim(),
      editBookingId: editing?.id,
    });
    setSubmitting(false);

    if (!res.ok || !res.data.booking) {
      setModalError(res.data.error || '無法送出器材申請。');
      return;
    }

    closeEquipmentForm();
    showSubmitted(res.data.booking, Boolean(editing));
  };

  const inputCls =
    'h-12 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-3.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-faint)] focus:border-[var(--accent)] focus:outline-none disabled:bg-[var(--bg-disabled)] disabled:text-[var(--ink-faint)]';

  return (
    <div className="fade-in-soft space-y-6">
      <div
        style={{ boxShadow: 'var(--shadow-card)' }}
        className="relative overflow-hidden rounded-[16px] border border-[var(--border-line)] bg-[#0F141E]"
      >
        <div className="aspect-[16/7] max-h-60 w-full sm:aspect-[21/7]">
          {!bannerFailed ? (
            <img
              src={TECH_IMAGES.equipmentDesk}
              alt="工設系共用器材工作檯實景"
              referrerPolicy="no-referrer"
              onError={() => setBannerFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="tech-grid-surface h-full w-full bg-[#121824]" />
          )}
        </div>
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0F17]/95 via-[#0B0F17]/75 to-[#0B0F17]/30"
          aria-hidden="true"
        />
        <div className="absolute inset-0 flex flex-col justify-end p-5 sm:justify-center sm:p-8">
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            借器材
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-[#CBD5E1]">
            共 15 類系辦共用器材。先選擇借用與歸還日期，即可查詢該區間的實際可借數量。
          </p>
        </div>
      </div>

      <div
        style={{ boxShadow: 'var(--shadow-card)' }}
        className="rounded-[16px] border border-[var(--border-line)] bg-[var(--bg-surface)] p-5"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="eq-range-borrow" className="mb-1.5 block text-sm font-bold text-[var(--ink-primary)]">
              借用日期
            </label>
            <div className="relative">
              <CalendarDays
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--accent)]"
                aria-hidden="true"
              />
              <input
                id="eq-range-borrow"
                type="date"
                value={equipmentDateRange.borrowDate}
                min={FIXED_NOW_DATE}
                max={maxAllowedDate()}
                onChange={(e) => {
                  const val = e.target.value;
                  setEquipmentDateRange({
                    borrowDate: val,
                    returnDate:
                      equipmentDateRange.returnDate && equipmentDateRange.returnDate >= val
                        ? equipmentDateRange.returnDate
                        : val,
                  });
                }}
                className="font-num h-12 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-input)] pr-3 pl-10 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label htmlFor="eq-range-return" className="mb-1.5 block text-sm font-bold text-[var(--ink-primary)]">
              預計歸還日期
            </label>
            <div className="relative">
              <CalendarDays
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--accent)]"
                aria-hidden="true"
              />
              <input
                id="eq-range-return"
                type="date"
                value={equipmentDateRange.returnDate}
                min={equipmentDateRange.borrowDate || FIXED_NOW_DATE}
                max={maxAllowedDate()}
                onChange={(e) =>
                  setEquipmentDateRange({
                    ...equipmentDateRange,
                    returnDate: e.target.value,
                  })
                }
                className="font-num h-12 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-input)] pr-3 pl-10 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          </div>
        </div>
        <p className="mt-2.5 text-xs text-[var(--ink-muted)]">
          {hasRange
            ? `目前顯示 ${formatDateWithWeekday(equipmentDateRange.borrowDate)} 至 ${formatDateWithWeekday(equipmentDateRange.returnDate)} 的可借數量`
            : '尚未選擇日期，下方先顯示各項器材總數。'}
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--ink-faint)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜尋器材名稱或限制…"
            className="h-11 w-full rounded-[12px] border border-[var(--border-line)] bg-[var(--bg-surface)] pr-3.5 pl-10 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-faint)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        <div className="inline-flex self-start rounded-[12px] border border-[var(--border-line)] bg-[var(--bg-surface)] p-1">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[8px] px-3 text-xs font-medium ${
              viewMode === 'grid'
                ? 'bg-[var(--accent)] font-semibold text-[var(--accent-ink)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <LayoutGrid className="h-4 w-4" aria-hidden="true" />
            <span>圖鑑</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[8px] px-3 text-xs font-medium ${
              viewMode === 'list'
                ? 'bg-[var(--accent)] font-semibold text-[var(--accent-ink)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <List className="h-4 w-4" aria-hidden="true" />
            <span>清單</span>
          </button>
        </div>
      </div>

      {viewMode === 'grid' ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => openEquipmentForm({ equipmentId: item.id })}
              style={{ boxShadow: 'var(--shadow-card)' }}
              className="flex cursor-pointer flex-col rounded-[16px] border border-[var(--border-line)] bg-[var(--bg-surface)] p-4 text-left transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-surface-hover)]"
            >
              <div className="flex items-start justify-between gap-3">
                <EquipmentLineArt id={item.id} size="md" />
                <EquipmentStatusBadge status={item.status} />
              </div>

              <h2 className="mt-3 text-base font-bold text-[var(--ink-primary)]">
                {item.name}
              </h2>

              <p className="mt-1 text-xs text-[var(--ink-muted)]">
                {item.restriction === 'none' ? '一般共用器材' : item.restrictionLabel}
              </p>

              <div className="mt-auto flex items-baseline justify-between border-t border-[var(--border-line)] pt-3 text-sm">
                <span className="text-xs text-[var(--ink-muted)]">
                  {hasRange ? '可借 / 總數' : '總數'}
                </span>
                <span className="font-num font-bold text-[var(--ink-primary)]">
                  {hasRange
                    ? `${item.availableStock} / ${item.totalStock}`
                    : `${item.totalStock}`}
                </span>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div
          style={{ boxShadow: 'var(--shadow-card)' }}
          className="divide-y divide-[var(--border-line)] overflow-hidden rounded-[16px] border border-[var(--border-line)] bg-[var(--bg-surface)]"
        >
          {filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => openEquipmentForm({ equipmentId: item.id })}
              className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[var(--bg-surface-hover)]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <EquipmentLineArt id={item.id} size="sm" />
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-[var(--ink-primary)]">
                    {item.name}
                  </div>
                  <div className="mt-0.5 text-xs text-[var(--ink-muted)]">
                    {item.restriction === 'none' ? '一般共用器材' : item.restrictionLabel}
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <span className="font-num text-sm font-semibold text-[var(--ink-primary)]">
                  {hasRange
                    ? `${item.availableStock} / ${item.totalStock}`
                    : `${item.totalStock}`}
                </span>
                <EquipmentStatusBadge status={item.status} />
              </div>
            </button>
          ))}
        </div>
      )}

      {equipmentFormPreset && activeStatic && user && (
        <div
          style={{ backgroundColor: 'var(--overlay-scrim)' }}
          className="fixed inset-0 z-50 flex items-center justify-center backdrop-blur-xs sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="eq-modal-title"
        >
          <div
            style={{ boxShadow: 'var(--shadow-modal)' }}
            className="fade-in-soft flex h-full w-full flex-col overflow-hidden bg-[var(--bg-surface)] sm:h-auto sm:max-h-[92vh] sm:max-w-lg sm:rounded-[16px] sm:border sm:border-[var(--border-strong)]"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border-line)] bg-[var(--bg-sticky)] px-5 py-4">
              <div className="flex items-center gap-3">
                <EquipmentLineArt id={activeStatic.id} size="sm" />
                <div>
                  <h2 id="eq-modal-title" className="text-lg font-bold text-[var(--ink-primary)]">
                    {activeStatic.name}
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {editing ? '修改器材申請' : '器材借用申請'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeEquipmentForm}
                aria-label="關閉"
                className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-[12px] text-[var(--ink-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              id="eq-booking-form"
              onSubmit={handleSubmit}
              noValidate
              className="flex-1 space-y-5 overflow-y-auto px-5 py-5"
            >
              <div
                className={`rounded-[12px] border p-4 text-sm ${
                  modalAvail?.status === '不符資格'
                    ? 'border-[var(--st-err-border)] bg-[var(--st-err-bg)] text-[var(--st-err-fg)]'
                    : activeStatic.restriction === 'pending_check'
                    ? 'border-[var(--st-warn-border)] bg-[var(--st-warn-bg)] text-[var(--st-warn-fg)]'
                    : 'border-[var(--border-line)] bg-[var(--bg-input)] text-[var(--ink-primary)]'
                }`}
              >
                <div className="flex items-center gap-2 font-bold">
                  <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>借用限制：{activeStatic.restrictionLabel}</span>
                </div>
                {modalAvail?.status === '不符資格' && (
                  <p className="mt-1.5 text-xs leading-relaxed">
                    {modalAvail.ineligibleReason} 您仍可檢視器材資訊，但無法送出借用申請。
                  </p>
                )}
                {activeStatic.restriction === 'pending_check' && (
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--st-warn-body)]">
                    可以先行送出申請，但<strong className="text-[var(--ink-primary)]">借用資格由系辦確認</strong>。
                  </p>
                )}
                {activeStatic.restriction === 'none' && (
                  <p className="mt-1 text-xs text-[var(--ink-muted)]">
                    所有工設系學生皆可申請，核准後至系辦櫃台領取。
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="eqm-borrow" className="mb-1 block text-sm font-medium text-[var(--ink-secondary)]">
                    借用日期
                  </label>
                  <input
                    id="eqm-borrow"
                    type="date"
                    value={borrowDate}
                    min={FIXED_NOW_DATE}
                    max={maxAllowedDate()}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBorrowDate(val);
                      if (!returnDate || returnDate < val) setReturnDate(val);
                      setModalError(null);
                    }}
                    className={`${inputCls} font-num`}
                  />
                </div>
                <div>
                  <label htmlFor="eqm-return" className="mb-1 block text-sm font-medium text-[var(--ink-secondary)]">
                    歸還日期
                  </label>
                  <input
                    id="eqm-return"
                    type="date"
                    value={returnDate}
                    min={borrowDate || FIXED_NOW_DATE}
                    max={maxAllowedDate()}
                    onChange={(e) => {
                      setReturnDate(e.target.value);
                      setModalError(null);
                    }}
                    className={`${inputCls} font-num`}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-baseline justify-between">
                  <label htmlFor="eqm-qty" className="text-sm font-medium text-[var(--ink-secondary)]">
                    借用數量
                  </label>
                  <span className="font-num text-xs text-[var(--ink-muted)]">
                    {borrowDate && returnDate
                      ? `區間可借：${modalAvail?.availableStock ?? activeStatic.totalStock} / ${activeStatic.totalStock}`
                      : `總數：${activeStatic.totalStock}`}
                  </span>
                </div>
                <input
                  id="eqm-qty"
                  type="number"
                  min={1}
                  max={Math.max(1, modalAvail?.availableStock ?? activeStatic.totalStock)}
                  disabled={modalAvail?.status === '不符資格'}
                  value={quantity}
                  onChange={(e) => {
                    setQuantity(e.target.value);
                    setModalError(null);
                  }}
                  className={`${inputCls} font-num mt-1.5`}
                />
              </div>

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

              <div>
                <label htmlFor="eqm-purpose" className="mb-1 block text-sm font-medium text-[var(--ink-secondary)]">
                  借用用途
                </label>
                <input
                  id="eqm-purpose"
                  type="text"
                  disabled={modalAvail?.status === '不符資格'}
                  value={purposeText}
                  onChange={(e) => {
                    setPurposeText(e.target.value);
                    setModalError(null);
                  }}
                  placeholder="例如：課堂簡報、專題拍攝"
                  className={inputCls}
                />
              </div>

              <div>
                <label htmlFor="eqm-notes" className="mb-1 block text-sm font-medium text-[var(--ink-secondary)]">
                  備註（選填）
                </label>
                <input
                  id="eqm-notes"
                  type="text"
                  disabled={modalAvail?.status === '不符資格'}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="選填說明"
                  className={inputCls}
                />
              </div>

              {modalAvail?.status !== '不符資格' && (
                <div>
                  <button
                    type="button"
                    onClick={handleAiCheck}
                    disabled={aiLoading}
                    className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-[12px] border border-[var(--accent-soft-border)] bg-[var(--accent-soft-bg)] px-3.5 text-xs font-medium text-[var(--accent-soft-ink)] hover:border-[var(--accent)]"
                  >
                    {aiLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
                    )}
                    <span>{aiLoading ? 'AI 檢查中…' : 'AI 檢查申請內容'}</span>
                  </button>
                  {aiError && (
                    <p className="mt-2 rounded-[10px] border border-[var(--st-err-border)] bg-[var(--st-err-bg)] px-3 py-2 text-xs text-[var(--st-err-fg)]">
                      {aiError}
                    </p>
                  )}
                  {aiTip && (
                    <div className="mt-2 rounded-[10px] border border-[var(--accent-soft-border)] bg-[var(--bg-input)] p-3 text-xs text-[var(--ink-secondary)]">
                      <div className="font-semibold text-[var(--ink-primary)]">{aiTip.summary}</div>
                      {aiTip.tips.length > 0 && (
                        <ul className="mt-1 space-y-0.5 pl-4">
                          {aiTip.tips.map((t, idx) => (
                            <li key={idx} className="list-disc">
                              {t}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              )}

              <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-[12px] border border-[var(--border-line)] bg-[var(--bg-input)] px-4 py-2.5 text-sm font-medium text-[var(--ink-primary)]">
                <span className="relative flex h-5 w-5 shrink-0 items-center justify-center">
                  <input
                    type="checkbox"
                    disabled={modalAvail?.status === '不符資格'}
                    checked={agreedReturn}
                    onChange={(e) => {
                      setAgreedReturn(e.target.checked);
                      setModalError(null);
                    }}
                    className="peer h-5 w-5 cursor-pointer appearance-none rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-surface)] checked:border-[var(--accent)] checked:bg-[var(--accent)] disabled:opacity-40"
                  />
                  <Check
                    className="pointer-events-none absolute h-3.5 w-3.5 text-[var(--accent-ink)] opacity-0 peer-checked:opacity-100"
                    strokeWidth={3}
                  />
                </span>
                <span>我同意於歸還日前準時歸還器材並確認配件完整</span>
              </label>

              <div className="rounded-[12px] border border-[var(--border-line)] bg-[var(--bg-input)] p-4 text-sm">
                <div className="mb-1.5 font-bold text-[var(--ink-primary)]">申請摘要</div>
                <dl className="grid grid-cols-2 gap-y-1 text-xs sm:text-sm">
                  <dt className="text-[var(--ink-muted)]">器材</dt>
                  <dd className="text-right font-semibold text-[var(--ink-primary)]">{activeStatic.name}</dd>
                  <dt className="text-[var(--ink-muted)]">數量</dt>
                  <dd className="font-num text-right text-[var(--ink-primary)]">{quantity}</dd>
                  <dt className="text-[var(--ink-muted)]">借用至歸還</dt>
                  <dd className="font-num text-right text-[var(--ink-primary)]">
                    {borrowDate && returnDate
                      ? `${formatDateWithWeekday(borrowDate)} – ${formatDateWithWeekday(returnDate)}`
                      : '尚未選擇'}
                  </dd>
                </dl>
              </div>

              {modalError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-[12px] border border-[var(--st-err-border)] bg-[var(--st-err-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--st-err-fg)]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{modalError}</span>
                </div>
              )}
            </form>

            <div className="flex flex-col-reverse gap-2.5 border-t border-[var(--border-line)] bg-[var(--bg-sticky)] px-5 py-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={closeEquipmentForm}
                className="min-h-[44px] cursor-pointer rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 text-sm font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-elevated)]"
              >
                關閉
              </button>
              <button
                type="submit"
                form="eq-booking-form"
                disabled={submitting || modalAvail?.status === '不符資格' || modalAvail?.status === '已借完'}
                className="min-h-[44px] cursor-pointer rounded-[12px] bg-[var(--accent)] px-6 text-sm font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? '送出中…' : editing ? '送出修改並重新審核' : '送出申請'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
