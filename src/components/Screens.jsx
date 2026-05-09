// Screens.jsx — Compose, Create, Edit, Settings, DailyMemo, Stats

import { useState, useRef } from 'react';
import { CATEGORIES, CAT_BY_ID, COLOR_SWATCHES, BUCKETS, fmtTime, fmtDuration, snap15, newId } from '../data.js';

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
export function ComposeTaskSheet({ bucketId, library, catById: catByIdProp, suggestedStart, preselectId, onClose, onAdd, onCreateLib, onEditLib }) {
  const catById = catByIdProp || CAT_BY_ID;
  const bucket = BUCKETS.find(b => b.id === bucketId);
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
export function EditTaskSheet({ instance, lib, catById: catByIdProp, onClose, onUpdate, onDelete, onDuplicate }) {
  const catById = catByIdProp || CAT_BY_ID;
  const cat = catById[lib.categoryId] || {};
  const [duration, setDuration] = useState(instance.duration);
  const [startMin, setStartMin] = useState(instance.startMin);
  const DURATIONS = [15, 30, 45, 60, 75, 90, 120, 150, 180, 240];
  const [durRef, durDrag] = useHDragScroll();

  const taskBucket = BUCKETS.find(b => b.startHour * 60 <= instance.startMin && instance.startMin < b.endHour * 60);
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

// ── Settings ───────────────────────────────────────────────────
export function SettingsSheet({ tweaks, setTweak, onClose, onReset, library, onEditLib, onCreateLib, onDeleteLib, categories: categoriesProp, catById: catByIdProp, onEditCategory, onCreateCategory, onDeleteCategory }) {
  const categories = categoriesProp || CATEGORIES;
  const catById    = catByIdProp    || CAT_BY_ID;
  return (
    <Sheet title="Cài đặt" sub="SETTINGS" onClose={onClose} full>
      <div className="sheet-body">
        <div style={{ fontFamily: 'var(--serif)', fontSize: 12, color: 'var(--ink-3)', letterSpacing: '.14em', textTransform: 'uppercase', margin: '6px 4px 8px' }}>Hiển thị</div>
        <div className="settings-group">
          <div className="settings-row">
            <div>
              <div className="lbl">Hình dạng bubble</div>
              <div className="sub">Tròn / squircle / chữ nhật</div>
            </div>
            <div style={{ display: 'flex', gap: 4 }}>
              {['circle', 'squircle', 'rect'].map(s => (
                <button key={s} className={`chip ${tweaks.shape === s ? 'active' : ''}`}
                  onClick={() => setTweak('shape', s)} style={{ padding: '6px 10px' }}>
                  {s}
                </button>
              ))}
            </div>
          </div>
          <div className="settings-row">
            <div>
              <div className="lbl">Căn bubble</div>
              <div className="sub">Trên hàng — bờ dưới hoặc giữa</div>
            </div>
            <div style={{ display: 'flex', gap: 4 }}>
              {[['bottom', 'dưới'], ['center', 'giữa']].map(([a, label]) => (
                <button key={a} className={`chip ${(tweaks.alignment || 'bottom') === a ? 'active' : ''}`}
                  onClick={() => setTweak('alignment', a)} style={{ padding: '6px 10px' }}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="settings-row">
            <div>
              <div className="lbl">ppm</div>
              <div className="sub">Pixel mỗi phút — kích thước bubble</div>
            </div>
            <div className="val">{tweaks.ppm.toFixed(2)}</div>
          </div>
          <div style={{ padding: '4px 16px 14px' }}>
            <input type="range" min="0.7" max="1.6" step="0.05" value={tweaks.ppm}
              onChange={e => setTweak('ppm', parseFloat(e.target.value))}
              style={{ width: '100%' }} />
          </div>
          <div className="settings-row">
            <div>
              <div className="lbl">Hiện trục giờ</div>
              <div className="sub">Số giờ ngang trên mỗi mốc</div>
            </div>
            <Toggle on={tweaks.showAxis} onChange={v => setTweak('showAxis', v)} />
          </div>
          <div className="settings-row">
            <div>
              <div className="lbl">Hiện tên task</div>
              <div className="sub">Trong bubble đủ lớn</div>
            </div>
            <Toggle on={tweaks.showLabel} onChange={v => setTweak('showLabel', v)} />
          </div>
        </div>

        {/* Category management */}
        <div style={{ fontFamily: 'var(--serif)', fontSize: 12, color: 'var(--ink-3)', letterSpacing: '.14em', textTransform: 'uppercase', margin: '14px 4px 8px' }}>Categories · カテゴリ</div>
        <div className="settings-group" style={{ marginBottom: 10 }}>
          {categories.map(c => (
            <div key={c.id} className="settings-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{
                  width: 26, height: 26, borderRadius: '50%', flex: 'none',
                  background: `radial-gradient(circle at 32% 30%, ${c.c1}, ${c.c2})`,
                  border: '.5px solid oklch(96% 0.02 80 / 0.18)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontFamily: 'var(--serif)', fontSize: 11, color: 'oklch(90% 0.01 80)',
                }}>{c.ja}</span>
                <div>
                  <div className="lbl">{c.name}</div>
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
        </div>
        <button className="settings-row" style={{ width: '100%', textAlign: 'left', background: 'var(--bg-2)', border: '.5px solid var(--line-1)', borderRadius: 16, marginBottom: 14 }}
          onClick={onCreateCategory}>
          <div className="lbl">Thêm category</div>
          <div className="val">＋</div>
        </button>

        {/* Library management */}
        {library && (
          <>
            <div style={{ fontFamily: 'var(--serif)', fontSize: 12, color: 'var(--ink-3)', letterSpacing: '.14em', textTransform: 'uppercase', margin: '14px 4px 8px' }}>Task preset</div>
            {categories.map(cat => {
              const items = library.filter(t => t.categoryId === cat.id);
              if (items.length === 0) return null;
              return (
                <div key={cat.id} className="settings-group" style={{ marginBottom: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 14px 6px', borderBottom: '.5px solid var(--line-1)' }}>
                    <span style={{ width: 10, height: 10, borderRadius: '50%', background: cat.c1, flex: 'none' }} />
                    <span style={{ fontFamily: 'var(--serif)', fontSize: 11, color: 'var(--ink-3)', letterSpacing: '.1em' }}>{cat.name}</span>
                    <span style={{ fontSize: 10, color: 'var(--ink-4)', marginLeft: 2 }}>{cat.ja}</span>
                  </div>
                  {items.map(t => (
                    <div key={t.id} className="settings-row">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span style={{
                          width: 28, height: 28, borderRadius: '50%', flex: 'none',
                          background: `radial-gradient(circle at 32% 30%, ${cat.c1}, ${cat.c2})`,
                          border: '.5px solid oklch(96% 0.02 80 / 0.18)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontSize: 14, color: 'oklch(98% 0.01 80)',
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
              <div className="lbl">Thêm task mới</div>
              <div className="val">＋</div>
            </button>
          </>
        )}

        <div style={{ fontFamily: 'var(--serif)', fontSize: 12, color: 'var(--ink-3)', letterSpacing: '.14em', textTransform: 'uppercase', margin: '14px 4px 8px' }}>Dữ liệu</div>
        <div className="settings-group">
          <button className="settings-row" style={{ width: '100%', textAlign: 'left' }} onClick={onReset}>
            <div>
              <div className="lbl">Khôi phục dữ liệu mẫu</div>
              <div className="sub">Reset về ngày demo</div>
            </div>
            <div className="val">↺</div>
          </button>
        </div>

        <div style={{ textAlign: 'center', color: 'var(--ink-4)', fontFamily: 'var(--serif)', fontStyle: 'italic', fontSize: 12, padding: '16px 0 8px' }}>
          ぶくぶく · v4
        </div>
      </div>
    </Sheet>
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
