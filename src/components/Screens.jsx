// Screens.jsx — Compose, Create, Edit, Settings, DailyMemo, Stats

import { useState, useRef } from 'react';
import { CATEGORIES, CAT_BY_ID, COLOR_SWATCHES, BUCKETS, THEMES, fmtTime, fmtDuration, snap15, newId } from '../data.js';

function useHDragScroll() {
  const ref  = useRef(null);
  const drag = useRef(null);
  const on = {
    onPointerDown: (e) => {
      // Always track start — capture happens lazily after threshold so button clicks still fire
      drag.current = { startX: e.clientX, startLeft: ref.current.scrollLeft, pointerId: e.pointerId, captured: false };
    },
    onPointerMove: (e) => {
      if (!drag.current || drag.current.pointerId !== e.pointerId) return;
      const dx = e.clientX - drag.current.startX;
      if (!drag.current.captured && Math.abs(dx) > 5) {
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
        drag.current.captured = true;
      }
      if (drag.current.captured) {
        ref.current.scrollLeft = drag.current.startLeft - dx;
      }
    },
    onPointerUp:     () => { drag.current = null; },
    onPointerCancel: () => { drag.current = null; },
  };
  return [ref, on];
}

// ── Sheet shell ────────────────────────────────────────────────
function Sheet({ title, sub, onClose, children, full }) {
  return (
    <div className="sheet-scrim" onClick={onClose}>
      <div className={`sheet ${full ? 'full' : ''}`} onClick={e => e.stopPropagation()}>
        <div className="sheet-grab" />
        <div className="sheet-head">
          <div className="sub">
            {sub && <span className="ja">{sub}</span>}
            <h3>{title}</h3>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="close">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ── Compose (single screen: pick + duration + start) ──────────
export function ComposeTaskSheet({ bucketId, buckets: bucketsProp, library, catById: catByIdProp, suggestedStart, preselectId, onClose, onAdd, onCreateLib, onEditLib }) {
  const catById  = catByIdProp  || CAT_BY_ID;
  const buckets  = bucketsProp  || BUCKETS;
  const bucket   = buckets.find(b => b.id === bucketId);
  const [picked, setPicked]     = useState(preselectId || null);
  const [duration, setDuration] = useState(45);
  const [startMin, setStartMin] = useState(suggestedStart);
  const [search, setSearch]     = useState('');
  const [taskRef, taskDrag] = useHDragScroll();
  const [durRef,  durDrag]  = useHDragScroll();

  const filteredLib = search
    ? library.filter(t =>
        t.name.toLowerCase().includes(search.toLowerCase()) ||
        t.icon.includes(search)
      )
    : library;

  const pickedLib = picked ? library.find(l => l.id === picked) : null;
  const cat       = pickedLib ? catById[pickedLib.categoryId] : null;
  const maxEnd    = bucket.endHour * 60;
  const DURATIONS = [15, 30, 45, 60, 90, 120, 150, 180, 240];

  const handleDurationChange = (d) => {
    // Shift startMin earlier if needed so task fits within bucket
    if (startMin + d > maxEnd) {
      setStartMin(snap15(Math.max(bucket.startHour * 60, maxEnd - d)));
    }
    setDuration(d);
  };

  return (
    <Sheet title={`Thêm vào ${bucket.name}`} sub={`NEW · ${bucket.ja}`} onClose={onClose}>
      <div className="sheet-body" style={{ paddingBottom: 8 }}>

        {/* Preview row */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '2px 0 12px' }}>
          <div style={{
            width: 52, height: 52, borderRadius: '50%', flex: 'none',
            background: pickedLib
              ? `radial-gradient(circle at 32% 30%, ${cat.c1} 0%, ${cat.c2} 78%, oklch(28% 0.04 60) 100%)`
              : 'transparent',
            border: pickedLib ? '.5px solid oklch(96% 0.02 80 / 0.18)' : '.5px dashed var(--line-2)',
            boxShadow: pickedLib ? 'inset 0 1px 0 oklch(96% 0.02 80 / .25), 0 6px 16px rgba(0,0,0,.4)' : 'none',
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            color: 'oklch(98% 0.01 80)',
          }}>
            {pickedLib
              ? <><div style={{ fontSize: 18 }}>{pickedLib.icon}</div><div style={{ fontSize: 8, marginTop: 1, fontFamily: 'var(--mono)' }}>{fmtDuration(duration)}</div></>
              : <span style={{ color: 'var(--ink-4)', fontSize: 18 }}>?</span>}
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontFamily: 'var(--serif)', fontSize: 16, color: pickedLib ? 'var(--ink-1)' : 'var(--ink-4)' }}>
              {pickedLib ? pickedLib.name : 'Chọn task bên dưới'}
            </div>
            <div style={{ fontFamily: 'var(--mono)', fontSize: 12, color: 'var(--ink-3)', marginTop: 3, fontVariantNumeric: 'tabular-nums' }}>
              {fmtTime(startMin)} – {fmtTime(startMin + duration)}
              <span style={{ color: 'var(--ink-4)', marginLeft: 6 }}>· {fmtDuration(duration)}</span>
            </div>
          </div>
          {/* Edit selected lib task */}
          {pickedLib && onEditLib && (
            <button
              onClick={() => onEditLib(pickedLib)}
              style={{
                flex: 'none', display: 'flex', alignItems: 'center', gap: 4,
                padding: '6px 10px', borderRadius: 999,
                background: 'var(--bg-3)', border: '.5px solid var(--line-2)',
                color: 'var(--ink-3)', fontSize: 11, fontFamily: 'var(--serif)',
              }}
            >✎</button>
          )}
        </div>

        {/* Search */}
        <input
          type="search"
          placeholder="Tìm task..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{
            width: '100%', marginBottom: 8,
            background: 'var(--bg-2)', border: '.5px solid var(--line-1)', borderRadius: 10,
            padding: '8px 12px', color: 'var(--ink-1)',
            fontFamily: 'var(--serif)', fontSize: 13, outline: 'none',
          }}
        />

        {/* Task picker — single horizontal row */}
        <div style={{ fontSize: 10, color: 'var(--ink-4)', letterSpacing: '.14em', textTransform: 'uppercase', marginBottom: 6 }}>Task</div>
        <div ref={taskRef} className="h-scroll" style={{ display: 'flex', gap: 7, overflowX: 'auto', paddingBottom: 6 }} {...taskDrag}>
          {filteredLib.map(t => {
            const c    = catById[t.categoryId] || CAT_BY_ID[t.categoryId] || {};
            const isOn = picked === t.id;
            return (
              <button key={t.id} onClick={() => setPicked(t.id)} style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5,
                padding: '8px 6px', minWidth: 58, flex: 'none',
                background: isOn ? 'var(--bg-3)' : 'var(--bg-2)',
                border: `.5px solid ${isOn ? 'var(--gold)' : 'var(--line-1)'}`,
                borderRadius: 12, transition: 'all .15s',
              }}>
                <span style={{
                  width: 28, height: 28, borderRadius: '50%',
                  background: `radial-gradient(circle at 32% 30%, ${c.c1}, ${c.c2})`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 13, color: 'oklch(98% 0.01 80)',
                  boxShadow: 'inset 0 1px 0 oklch(96% 0.02 80 / .25)',
                }}>{t.icon}</span>
                <span style={{ fontFamily: 'var(--serif)', fontSize: 10, color: isOn ? 'var(--ink-1)' : 'var(--ink-3)', whiteSpace: 'nowrap' }}>
                  {t.name}
                </span>
              </button>
            );
          })}
          {!search && (
            <button onClick={onCreateLib} style={{
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5,
              padding: '8px 6px', minWidth: 52, flex: 'none',
              background: 'transparent', border: '.5px dashed var(--line-2)', borderRadius: 12,
              color: 'var(--ink-4)',
            }}>
              <span style={{ fontSize: 16, lineHeight: '28px' }}>＋</span>
              <span style={{ fontFamily: 'var(--serif)', fontSize: 10 }}>Tạo mới</span>
            </button>
          )}
          {filteredLib.length === 0 && (
            <div style={{ color: 'var(--ink-4)', fontFamily: 'var(--serif)', fontSize: 13, fontStyle: 'italic', padding: '10px 4px' }}>
              Không tìm thấy task
            </div>
          )}
        </div>

        {/* Duration */}
        <div style={{ fontSize: 10, color: 'var(--ink-4)', letterSpacing: '.14em', textTransform: 'uppercase', margin: '14px 0 6px' }}>Thời lượng</div>
        <div ref={durRef} className="h-scroll" style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 6 }} {...durDrag}>
          {DURATIONS.map(d => (
            <button key={d} className={`chip ${duration === d ? 'active' : ''}`} onClick={() => handleDurationChange(d)} style={{ flex: 'none' }}>
              {fmtDuration(d)}
            </button>
          ))}
        </div>

        {/* Start time */}
        <div style={{ fontSize: 10, color: 'var(--ink-4)', letterSpacing: '.14em', textTransform: 'uppercase', margin: '14px 0 6px' }}>Bắt đầu</div>
        <TimeStepper value={startMin} onChange={setStartMin} minBound={bucket.startHour * 60} maxBound={maxEnd - duration} />

        <div className="btn-bar">
          <button className="btn btn-ghost" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" disabled={!picked}
            style={{ opacity: picked ? 1 : 0.4 }}
            onClick={() => onAdd({ id: newId(), taskId: picked, startMin, duration })}>
            Thêm
          </button>
        </div>
      </div>
    </Sheet>
  );
}

// ── Create / Edit lib task ─────────────────────────────────────
export function CreateTaskSheet({ onClose, onSave, onUpdate, onDelete, initialValues, categories: categoriesProp }) {
  const categories = categoriesProp || CATEGORIES;
  const [name, setName]   = useState(initialValues?.name         || '');
  const [icon, setIcon]   = useState(initialValues?.icon         || '◯');
  const [catId, setCatId] = useState(initialValues?.categoryId   || (categories[0]?.id || 'work'));
  const isEdit = !!initialValues;
  const ICONS = [
    '🏃','🧘','🍜','🍱','☕','😴','📖','✍️','🎵','🎨',
    '💻','📧','👥','📞','🚶','🏋️','🎯','🧠','💡','🌿',
    '🔥','⚡','🎬','🛒','✈️','🏠','🎮','📝','🩺','🌙',
  ];

  const handleSave = () => {
    const libTask = { id: initialValues?.id || 't_' + newId(), name: name.trim(), icon, categoryId: catId };
    if (isEdit) onUpdate?.(libTask);
    else        onSave?.(libTask);
  };

  return (
    <Sheet title={isEdit ? 'Sửa task' : 'Tạo task'} sub={isEdit ? 'EDIT TASK' : 'NEW TASK'} onClose={onClose}>
      <div className="sheet-body">
        <div className="field">
          <label>Tên</label>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Vd. Đi cà phê" />
        </div>
        <div className="field">
          <label>Icon</label>
          <div className="dur-chips">
            {ICONS.map(i => (
              <button key={i} className={`chip ${icon === i ? 'active' : ''}`} onClick={() => setIcon(i)}
                style={{ width: 38, height: 38, padding: 0, fontSize: 16, fontFamily: 'var(--serif)' }}>
                {i}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <label>Category</label>
          <div className="dur-chips">
            {categories.map(c => (
              <button key={c.id} className={`chip ${catId === c.id ? 'active' : ''}`} onClick={() => setCatId(c.id)}>
                <span style={{ display: 'inline-block', width: 7, height: 7, borderRadius: '50%', background: c.c1, marginRight: 6, verticalAlign: 'middle' }} />
                {c.name}
              </button>
            ))}
          </div>
        </div>
        <div className="btn-bar">
          {isEdit && onDelete && (
            <button className="btn btn-danger" onClick={onDelete}>Xóa</button>
          )}
          <button className="btn btn-ghost" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" disabled={!name.trim()}
            style={{ opacity: name.trim() ? 1 : 0.4 }}
            onClick={handleSave}>
            {isEdit ? 'Cập nhật' : 'Lưu'}
          </button>
        </div>
      </div>
    </Sheet>
  );
}

// ── Edit task instance ─────────────────────────────────────────
export function EditTaskSheet({ instance, lib, catById: catByIdProp, buckets: bucketsProp, onClose, onUpdate, onDelete, onDuplicate }) {
  const catById  = catByIdProp  || CAT_BY_ID;
  const buckets  = bucketsProp  || BUCKETS;
  const cat = catById[lib.categoryId] || {};
  const [duration, setDuration] = useState(instance.duration);
  const [startMin, setStartMin] = useState(instance.startMin);
  const DURATIONS = [15, 30, 45, 60, 75, 90, 120, 150, 180, 240];
  const [durRef, durDrag] = useHDragScroll();

  const taskBucket = buckets.find(b => b.startHour * 60 <= instance.startMin && instance.startMin < b.endHour * 60);
  const maxEnd  = taskBucket ? taskBucket.endHour * 60 : 24 * 60;
  const minStart = taskBucket ? taskBucket.startHour * 60 : 0;

  const handleDurationChange = (d) => {
    if (startMin + d > maxEnd) {
      setStartMin(snap15(Math.max(minStart, maxEnd - d)));
    }
    setDuration(d);
  };

  return (
    <Sheet title={lib.name} sub={`EDIT · ${cat.name.toUpperCase()}`} onClose={onClose}>
      <div className="sheet-body">
        <div style={{ display: 'flex', justifyContent: 'center', padding: '8px 0 16px' }}>
          <div style={{
            width: 72, height: 72, borderRadius: '50%',
            background: `radial-gradient(circle at 32% 30%, ${cat.c1} 0%, ${cat.c2} 78%, oklch(28% 0.04 60) 100%)`,
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            color: 'oklch(98% 0.01 80)', fontFamily: 'var(--serif)',
            boxShadow: 'inset 0 1px 0 oklch(96% 0.02 80 / .25), 0 8px 22px rgba(0,0,0,.4)',
          }}>
            <div style={{ fontSize: 22 }}>{lib.icon}</div>
            <div style={{ fontSize: 10, marginTop: 3, fontFamily: 'var(--mono)' }}>{fmtDuration(duration)}</div>
          </div>
        </div>
        <div className="field">
          <label>Thời lượng</label>
          <div ref={durRef} className="h-scroll" style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 6 }} {...durDrag}>
            {DURATIONS.map(d => (
              <button key={d} className={`chip ${duration === d ? 'active' : ''}`} onClick={() => handleDurationChange(d)} style={{ flex: 'none' }}>
                {fmtDuration(d)}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <label>Bắt đầu</label>
          <TimeStepper value={startMin} onChange={setStartMin} minBound={minStart} maxBound={maxEnd - duration} />
        </div>
        <div className="btn-bar">
          <button className="btn btn-danger" onClick={onDelete}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <svg width="14" height="14" viewBox="0 0 14 14" style={{ marginTop: -1 }}>
                <path d="M3 4h8M5.5 4V2.5h3V4M4 4l.6 7.5h4.8L10 4" stroke="currentColor" strokeWidth="1.2" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              Xóa
            </span>
          </button>
          {onDuplicate && (
            <button className="btn btn-ghost" onClick={onDuplicate}
              style={{ flex: 'none', padding: '14px 16px' }}
              title="Sao chép">
              <svg width="15" height="15" viewBox="0 0 15 15">
                <rect x="4" y="1" width="9" height="9" rx="2" stroke="currentColor" strokeWidth="1.2" fill="none"/>
                <rect x="1" y="5" width="9" height="9" rx="2" stroke="currentColor" strokeWidth="1.2" fill="none" strokeDasharray="2 1"/>
              </svg>
            </button>
          )}
          <button className="btn btn-primary"
            onClick={() => onUpdate({ ...instance, duration, startMin })}>Lưu</button>
        </div>
      </div>
    </Sheet>
  );
}

// ── Time input (replaces 15-min stepper) ──────────────────────
export function TimeStepper({ value, onChange, minBound = 0, maxBound = 24 * 60 - 15 }) {
  const hh = String(Math.floor(value / 60) % 24).padStart(2, '0');
  const mm = String(value % 60).padStart(2, '0');
  const handleChange = (e) => {
    if (!e.target.value) return;
    const [h, m] = e.target.value.split(':').map(Number);
    const snapped = snap15(h * 60 + m);
    onChange(Math.max(minBound, Math.min(maxBound, snapped)));
  };
  return (
    <input
      type="time"
      value={`${hh}:${mm}`}
      onChange={handleChange}
      style={{
        width: '100%', textAlign: 'center',
        background: 'var(--bg-2)',
        border: '.5px solid var(--line-1)',
        borderRadius: 12,
        padding: '10px 14px',
        color: 'var(--ink-1)',
        outline: 'none',
        fontFamily: 'var(--mono)',
        fontSize: 22,
        letterSpacing: '.04em',
        fontVariantNumeric: 'tabular-nums',
        cursor: 'pointer',
      }}
    />
  );
}

// ── Stats section ──────────────────────────────────────────────
export function StatsSection({ tasks, library, catById: catByIdProp }) {
  const catById = catByIdProp || CAT_BY_ID;
  const catTime = {};
  for (const t of tasks) {
    const lib = library.find(l => l.id === t.taskId);
    if (!lib) continue;
    catTime[lib.categoryId] = (catTime[lib.categoryId] || 0) + t.duration;
  }
  const total = Object.values(catTime).reduce((a, b) => a + b, 0);
  if (!total) return null;

  const entries = Object.entries(catTime).sort((a, b) => b[1] - a[1]);

  return (
    <div style={{
      margin: '0 14px 14px',
      padding: '12px 14px',
      background: 'var(--bg-2)',
      border: '.5px solid var(--line-1)',
      borderRadius: 16,
    }}>
      <div style={{ fontFamily: 'var(--serif)', fontSize: 10, color: 'var(--ink-4)', letterSpacing: '.18em', textTransform: 'uppercase', marginBottom: 10 }}>
        Stats · 統計
      </div>
      {entries.map(([catId, mins]) => {
        const cat = catById[catId] || {};
        const pct = mins / total;
        return (
          <div key={catId} style={{ marginBottom: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <span style={{ color: 'var(--ink-2)', fontFamily: 'var(--serif)', fontSize: 12 }}>
                {cat.name}
                <span style={{ color: 'var(--ink-4)', fontSize: 10, marginLeft: 5 }}>{cat.ja}</span>
              </span>
              <span style={{ color: 'var(--ink-3)', fontFamily: 'var(--mono)', fontSize: 10, fontVariantNumeric: 'tabular-nums' }}>
                {fmtDuration(mins)}
              </span>
            </div>
            <div style={{ height: 4, borderRadius: 99, background: 'var(--bg-4)', overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${pct * 100}%`, background: cat.c1, borderRadius: 99, transition: 'width .3s' }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Settings helpers ───────────────────────────────────────────
function SecHead({ children, ja }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'baseline', gap: 8,
      margin: '18px 2px 8px',
    }}>
      <span style={{ fontFamily: 'var(--serif)', fontSize: 13, color: 'var(--ink-2)', fontWeight: 600 }}>{children}</span>
      {ja && <span style={{ fontFamily: 'var(--serif)', fontSize: 10, color: 'var(--ink-4)', letterSpacing: '.18em' }}>{ja}</span>}
    </div>
  );
}

// ── Settings ───────────────────────────────────────────────────
export function SettingsSheet({ tweaks, setTweak, onClose, onReset, library, onEditLib, onCreateLib, onDeleteLib, categories: categoriesProp, catById: catByIdProp, onEditCategory, onCreateCategory, onDeleteCategory }) {
  const categories = categoriesProp || CATEGORIES;
  const catById    = catByIdProp    || CAT_BY_ID;

  return (
    <Sheet title="Cài đặt" sub="SETTINGS" onClose={onClose} full>
      <div className="sheet-body">

        {/* ── 1. Giao diện ── */}
        <SecHead ja="外観">Giao diện</SecHead>

        {/* Theme */}
        <div className="settings-group" style={{ marginBottom: 10 }}>
          <div className="settings-row" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 10 }}>
            <div>
              <div className="lbl">Theme</div>
              <div className="sub">Bảng màu tổng thể của app</div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {THEMES.map(th => {
                const isOn = (tweaks.theme || 'dark') === th.id;
                return (
                  <button key={th.id} onClick={() => setTweak('theme', th.id)} style={{
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5,
                    padding: '8px 10px', borderRadius: 12, minWidth: 56,
                    background: isOn ? 'var(--bg-4)' : 'var(--bg-2)',
                    border: `.5px solid ${isOn ? 'var(--gold)' : 'var(--line-1)'}`,
                    transition: 'all .15s',
                  }}>
                    <span style={{
                      width: 30, height: 30, borderRadius: '50%', display: 'block',
                      background: `radial-gradient(circle at 35% 35%, ${th.accent}, ${th.bg})`,
                      border: '.5px solid oklch(80% 0.01 80 / 0.2)',
                      boxShadow: isOn ? `0 0 0 2px var(--gold)` : 'none',
                    }} />
                    <span style={{ fontFamily: 'var(--serif)', fontSize: 13, color: isOn ? 'var(--ink-1)' : 'var(--ink-3)' }}>{th.label}</span>
                    <span style={{ fontFamily: 'var(--mono)', fontSize: 9, color: 'var(--ink-4)', letterSpacing: '.06em' }}>{th.sub}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bubble appearance */}
        <div className="settings-group">
          <div className="settings-row">
            <div>
              <div className="lbl">Hình dạng bubble</div>
              <div className="sub">Tròn · squircle · chữ nhật</div>
            </div>
            <div style={{ display: 'flex', gap: 4 }}>
              {[['circle','○'], ['squircle','▢'], ['rect','□']].map(([s, icon]) => (
                <button key={s} className={`chip ${tweaks.shape === s ? 'active' : ''}`}
                  onClick={() => setTweak('shape', s)}
                  style={{ padding: '6px 10px', fontSize: 13 }}
                  title={s}>{icon}</button>
              ))}
            </div>
          </div>
          <div className="settings-row">
            <div>
              <div className="lbl">Căn bubble trong hàng</div>
              <div className="sub">Bờ dưới hoặc giữa hàng</div>
            </div>
            <div style={{ display: 'flex', gap: 4 }}>
              {[['bottom','⬇ dưới'], ['center','⬛ giữa']].map(([a, label]) => (
                <button key={a} className={`chip ${(tweaks.alignment || 'bottom') === a ? 'active' : ''}`}
                  onClick={() => setTweak('alignment', a)} style={{ padding: '6px 8px', fontSize: 11 }}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="settings-row">
            <div>
              <div className="lbl">Kích thước bubble</div>
              <div className="sub">ppm · {tweaks.ppm.toFixed(2)} px/phút</div>
            </div>
            <div className="val">{tweaks.ppm.toFixed(2)}</div>
          </div>
          <div style={{ padding: '0 16px 12px' }}>
            <input type="range" min="0.7" max="1.6" step="0.05" value={tweaks.ppm}
              onChange={e => setTweak('ppm', parseFloat(e.target.value))}
              style={{ width: '100%' }} />
          </div>
          <div className="settings-row">
            <div className="lbl">Hiện trục giờ</div>
            <Toggle on={tweaks.showAxis} onChange={v => setTweak('showAxis', v)} />
          </div>
          <div className="settings-row">
            <div className="lbl">Hiện tên task</div>
            <Toggle on={tweaks.showLabel} onChange={v => setTweak('showLabel', v)} />
          </div>
        </div>

        {/* ── 2. Mốc thời gian ── */}
        <SecHead ja="時間">Mốc thời gian</SecHead>
        <div className="settings-group">
          <BucketTimeBar tweaks={tweaks} />

          {/* Sáng */}
          <div style={{ padding: '8px 14px 4px', display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'oklch(65% 0.10 85)', flex: 'none' }} />
            <span style={{ fontFamily: 'var(--serif)', fontSize: 11, color: 'var(--ink-3)', letterSpacing: '.1em' }}>Sáng · 朝</span>
          </div>
          <BucketHourRow label="Bắt đầu" value={tweaks.morningStart ?? 6}
            options={[4,5,6,7,8,9]} onChange={v => setTweak('morningStart', Math.min(v, (tweaks.morningEnd ?? 12) - 1))} />
          <BucketHourRow label="Kết thúc" value={tweaks.morningEnd ?? 12}
            options={[8,9,10,11,12,13,14]} onChange={v => setTweak('morningEnd', Math.max(v, (tweaks.morningStart ?? 6) + 1))} />

          <div style={{ height: .5, background: 'var(--line-1)', margin: '8px 14px' }} />

          {/* Chiều */}
          <div style={{ padding: '8px 14px 4px', display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'oklch(58% 0.09 55)', flex: 'none' }} />
            <span style={{ fontFamily: 'var(--serif)', fontSize: 11, color: 'var(--ink-3)', letterSpacing: '.1em' }}>Chiều · 昼</span>
          </div>
          <BucketHourRow label="Bắt đầu" value={tweaks.afternoonStart ?? 12}
            options={[10,11,12,13,14,15]} onChange={v => setTweak('afternoonStart', Math.min(v, (tweaks.afternoonEnd ?? 18) - 1))} />
          <BucketHourRow label="Kết thúc" value={tweaks.afternoonEnd ?? 18}
            options={[13,14,15,16,17,18,19,20]} onChange={v => setTweak('afternoonEnd', Math.max(v, (tweaks.afternoonStart ?? 12) + 1))} />

          <div style={{ height: .5, background: 'var(--line-1)', margin: '8px 14px' }} />

          {/* Tối */}
          <div style={{ padding: '8px 14px 4px', display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'oklch(40% 0.07 280)', flex: 'none' }} />
            <span style={{ fontFamily: 'var(--serif)', fontSize: 11, color: 'var(--ink-3)', letterSpacing: '.1em' }}>Tối · 夜</span>
          </div>
          <BucketHourRow label="Bắt đầu" value={tweaks.eveningStart ?? 18}
            options={[16,17,18,19,20,21]} onChange={v => setTweak('eveningStart', Math.min(v, (tweaks.eveningEnd ?? 24) - 1))} />
          <BucketHourRow label="Kết thúc" value={tweaks.eveningEnd ?? 24}
            options={[20,21,22,23,24]} onChange={v => setTweak('eveningEnd', Math.max(v, (tweaks.eveningStart ?? 18) + 1))} />
        </div>

        {/* ── 3. Categories ── */}
        <SecHead ja="カテゴリ">Categories</SecHead>
        <div className="settings-group" style={{ marginBottom: 10 }}>
          {categories.map(c => (
            <div key={c.id} className="settings-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{
                  width: 26, height: 26, borderRadius: '50%', flex: 'none',
                  background: `radial-gradient(circle at 32% 30%, ${c.c1}, ${c.c2})`,
                  border: '.5px solid oklch(96% 0.02 80 / 0.18)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontFamily: 'var(--serif)', fontSize: 11, color: 'oklch(90% 0.01 80)',
                }}>{c.ja}</span>
                <div>
                  <div className="lbl">{c.name}</div>
                  <div className="sub" style={{ marginTop: 1 }}>{c.ja}</div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 4 }}>
                <button className="icon-btn" onClick={() => onEditCategory?.(c)}
                  style={{ width: 28, height: 28, fontSize: 13 }}>✎</button>
                <button className="icon-btn" onClick={() => onDeleteCategory?.(c.id)}
                  style={{ width: 28, height: 28, fontSize: 12, color: 'oklch(67% 0.13 25)' }}>✕</button>
              </div>
            </div>
          ))}
          <button className="settings-row" style={{ width: '100%', textAlign: 'left' }} onClick={onCreateCategory}>
            <div className="lbl" style={{ color: 'var(--gold)' }}>＋ Thêm category</div>
          </button>
        </div>

        {/* ── 4. Task preset ── */}
        {library && (<>
          <SecHead ja="タスク">Task preset</SecHead>
          {categories.map(cat => {
            const items = library.filter(t => t.categoryId === cat.id);
            if (items.length === 0) return null;
            return (
              <div key={cat.id} className="settings-group" style={{ marginBottom: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 14px 6px', borderBottom: '.5px solid var(--line-1)' }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: cat.c1, flex: 'none' }} />
                  <span style={{ fontFamily: 'var(--serif)', fontSize: 11, color: 'var(--ink-3)', letterSpacing: '.08em' }}>{cat.name}</span>
                  <span style={{ fontSize: 10, color: 'var(--ink-4)' }}>{cat.ja}</span>
                </div>
                {items.map(t => (
                  <div key={t.id} className="settings-row">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{
                        width: 26, height: 26, borderRadius: '50%', flex: 'none',
                        background: `radial-gradient(circle at 32% 30%, ${cat.c1}, ${cat.c2})`,
                        border: '.5px solid oklch(96% 0.02 80 / 0.18)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: 13, color: 'oklch(98% 0.01 80)',
                      }}>{t.icon}</span>
                      <div className="lbl">{t.name}</div>
                    </div>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button className="icon-btn" onClick={() => onEditLib?.(t)}
                        style={{ width: 28, height: 28, fontSize: 13 }}>✎</button>
                      <button className="icon-btn" onClick={() => onDeleteLib?.(t.id)}
                        style={{ width: 28, height: 28, fontSize: 12, color: 'oklch(67% 0.13 25)' }}>✕</button>
                    </div>
                  </div>
                ))}
              </div>
            );
          })}
          <button className="settings-row" style={{ width: '100%', textAlign: 'left', background: 'var(--bg-2)', border: '.5px solid var(--line-1)', borderRadius: 16, marginBottom: 14 }}
            onClick={onCreateLib}>
            <div className="lbl" style={{ color: 'var(--gold)' }}>＋ Thêm task mới</div>
          </button>
        </>)}

        {/* ── 5. Dữ liệu ── */}
        <SecHead ja="データ">Dữ liệu</SecHead>
        <div className="settings-group">
          <button className="settings-row" style={{ width: '100%', textAlign: 'left' }} onClick={onReset}>
            <div>
              <div className="lbl">Khôi phục dữ liệu mẫu</div>
              <div className="sub">Reset về ngày demo ban đầu</div>
            </div>
            <div className="val">↺</div>
          </button>
        </div>

        <div style={{ textAlign: 'center', color: 'var(--ink-4)', fontFamily: 'var(--serif)', fontStyle: 'italic', fontSize: 12, padding: '20px 0 8px', letterSpacing: '.1em' }}>
          ぶくぶく · v4
        </div>
      </div>
    </Sheet>
  );
}

// ── Bucket time row (hour picker) ──────────────────────────────
function BucketHourRow({ label, sub, value, options, onChange }) {
  return (
    <div className="settings-row" style={{ gap: 10 }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="lbl">{label}</div>
        {sub && <div className="sub">{sub}</div>}
      </div>
      <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
        {options.map(h => (
          <button key={h}
            className={`chip ${value === h ? 'active' : ''}`}
            onClick={() => onChange(h)}
            style={{ padding: '5px 8px', fontFamily: 'var(--mono)', fontSize: 11, minWidth: 34 }}>
            {h}h
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Visual bucket time bar — supports gaps ─────────────────────
function BucketTimeBar({ tweaks }) {
  const ms = tweaks.morningStart   ?? 6;
  const me = tweaks.morningEnd     ?? 12;
  const as = tweaks.afternoonStart ?? 12;
  const ae = tweaks.afternoonEnd   ?? 18;
  const es = tweaks.eveningStart   ?? 18;
  const ee = tweaks.eveningEnd     ?? 24;

  // Build a flat list of slots (buckets + gaps) across 0-24
  const dayStart = Math.min(ms, 0);
  const dayEnd   = 24;
  const total    = dayEnd - dayStart;

  const slots = [];
  const push = (start, end, color, label) => {
    if (end > start) slots.push({ start, end, color, label });
  };
  push(dayStart, ms,  'var(--bg-3)', '');       // before morning (if any)
  push(ms,  me,  'oklch(65% 0.10 85)', 'Sáng');
  push(me,  as,  'var(--bg-3)', '');             // gap between morning & afternoon
  push(as,  ae,  'oklch(58% 0.09 55)', 'Chiều');
  push(ae,  es,  'var(--bg-3)', '');             // gap between afternoon & evening
  push(es,  ee,  'oklch(40% 0.07 280)', 'Tối');
  push(ee,  dayEnd, 'var(--bg-3)', '');          // after evening (if any)

  return (
    <div style={{ padding: '12px 14px 10px' }}>
      <div style={{ display: 'flex', borderRadius: 8, overflow: 'hidden', height: 24, gap: 1 }}>
        {slots.map((seg, i) => (
          <div key={i} style={{
            flex: (seg.end - seg.start) / total,
            background: seg.color,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            minWidth: 0,
          }}>
            {seg.label && (
              <span style={{ fontFamily: 'var(--serif)', fontSize: 8, color: 'oklch(94% 0.01 80)', letterSpacing: '.06em', whiteSpace: 'nowrap', overflow: 'hidden' }}>
                {seg.start}–{seg.end}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Edit / Create category ─────────────────────────────────────
export function EditCategorySheet({ category, onClose, onSave, onDelete }) {
  const isEdit = !!category;
  const [name, setName] = useState(category?.name || '');
  const [ja,   setJa]   = useState(category?.ja   || '');
  const [c1,   setC1]   = useState(category?.c1   || COLOR_SWATCHES[0].c1);
  const [c2,   setC2]   = useState(category?.c2   || COLOR_SWATCHES[0].c2);

  const selectSwatch = (sw) => { setC1(sw.c1); setC2(sw.c2); };
  const isSelected   = (sw) => sw.c1 === c1 && sw.c2 === c2;

  const handleSave = () => {
    if (!name.trim()) return;
    onSave({ ...(category || {}), name: name.trim(), ja: ja.trim(), c1, c2 });
  };

  return (
    <Sheet title={isEdit ? 'Sửa category' : 'Thêm category'} sub={isEdit ? 'EDIT CAT' : 'NEW CAT'} onClose={onClose}>
      <div className="sheet-body">

        {/* Preview */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '4px 0 16px' }}>
          <span style={{
            width: 48, height: 48, borderRadius: '50%', flex: 'none',
            background: `radial-gradient(circle at 32% 30%, ${c1}, ${c2})`,
            border: '.5px solid oklch(96% 0.02 80 / 0.18)',
            boxShadow: 'inset 0 1px 0 oklch(96% 0.02 80 / .25), 0 6px 16px rgba(0,0,0,.4)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontFamily: 'var(--serif)', fontSize: 18, color: 'oklch(92% 0.01 80)',
          }}>{ja || '?'}</span>
          <div>
            <div style={{ fontFamily: 'var(--serif)', fontSize: 17, color: name ? 'var(--ink-1)' : 'var(--ink-4)' }}>
              {name || 'Tên category'}
            </div>
            <div style={{ fontSize: 10, color: 'var(--ink-4)', marginTop: 2, letterSpacing: '.08em' }}>
              {ja ? ja + ' · ' : ''}{c1.slice(0, 22)}…
            </div>
          </div>
        </div>

        <div className="field">
          <label>Tên</label>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Vd. Học tập" />
        </div>

        <div className="field">
          <label>Ký tự Nhật (1–4 ký)</label>
          <input value={ja} onChange={e => setJa(e.target.value)} maxLength={4} placeholder="学" />
        </div>

        <div className="field">
          <label>Màu — Nhật sắc</label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 4 }}>
            {COLOR_SWATCHES.map((sw, i) => (
              <button
                key={i}
                title={sw.name}
                onClick={() => selectSwatch(sw)}
                style={{
                  width: 34, height: 34, borderRadius: '50%', flex: 'none', padding: 0,
                  background: `radial-gradient(circle at 32% 30%, ${sw.c1}, ${sw.c2})`,
                  border: isSelected(sw) ? '2.5px solid var(--gold)' : '.5px solid oklch(60% 0.02 60 / 0.3)',
                  outline: isSelected(sw) ? '2px solid var(--gold)' : 'none',
                  outlineOffset: 2,
                  transition: 'outline .12s, border .12s',
                }}
              />
            ))}
          </div>
          <div style={{ marginTop: 6, fontSize: 10, color: 'var(--ink-4)', fontFamily: 'var(--serif)', letterSpacing: '.06em' }}>
            {COLOR_SWATCHES.find(sw => isSelected(sw))?.name || ''}
          </div>
        </div>

        <div className="btn-bar">
          {isEdit && onDelete && (
            <button className="btn btn-danger" onClick={onDelete}>Xóa</button>
          )}
          <button className="btn btn-ghost" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary"
            disabled={!name.trim()}
            style={{ opacity: name.trim() ? 1 : 0.4 }}
            onClick={handleSave}>
            {isEdit ? 'Cập nhật' : 'Lưu'}
          </button>
        </div>
      </div>
    </Sheet>
  );
}

function Toggle({ on, onChange }) {
  return (
    <button onClick={() => onChange(!on)} style={{
      width: 44, height: 26, borderRadius: 999,
      background: on ? 'var(--gold)' : 'var(--bg-4)',
      border: '.5px solid var(--line-1)',
      position: 'relative', transition: 'background .15s',
    }}>
      <span style={{
        position: 'absolute', top: 2, left: on ? 20 : 2,
        width: 20, height: 20, borderRadius: '50%',
        background: 'var(--ink-1)',
        transition: 'left .18s',
        boxShadow: '0 1px 3px rgba(0,0,0,.3)',
      }} />
    </button>
  );
}

// ── DailyMemo ──────────────────────────────────────────────────
export function DailyMemo({ memo, onSetMood, onSetText }) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const EMOJIS = [
    '🌱', '🌸', '🍵', '🍶', '☔', '🌙', '⛅', '🔥',
    '🍂', '❄️', '☕', '🪷', '🕊️', '◯', '✦', '☯',
  ];
  const today = memo.mood;

  return (
    <div className="memo daily-memo">
      <div className="memo-row">
        <button className="memo-stamp" onClick={() => setPickerOpen(v => !v)} aria-label="Chọn emoji ngày">
          {today
            ? <span className="stamp-glyph">{today}</span>
            : <span className="stamp-empty">＋</span>
          }
        </button>
        <div className="memo-meta">
          <div className="memo-kicker">一日一筆 · NHẬT KÝ</div>
          <div className="memo-date">{today ? 'Cảm xúc đã ghi' : 'Chọn 1 emoji cho ngày'}</div>
        </div>
      </div>
      {pickerOpen && (
        <div className="emoji-picker">
          {EMOJIS.map(e => (
            <button key={e} className={`emoji-cell ${today === e ? 'sel' : ''}`}
              onClick={() => { onSetMood(e); setPickerOpen(false); }}>
              {e}
            </button>
          ))}
          {today && (
            <button className="emoji-cell clear" onClick={() => { onSetMood(''); setPickerOpen(false); }}>✕</button>
          )}
        </div>
      )}
      <textarea
        value={memo.text}
        onChange={e => onSetText(e.target.value)}
        placeholder="一日を綴る — vài dòng cho hôm nay..."
        rows={3}
      />
    </div>
  );
}
