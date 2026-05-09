import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import './styles.css';

import {
  BUCKETS, SEED_DAY, TASK_LIBRARY, STORAGE_KEY,
  fmtTime, fmtDuration, snap15, newId,
} from './data.js';
import { layoutBucket, Bucket } from './components/Bubbles.jsx';
import { IOSDevice } from './components/IOSFrame.jsx';
import { useTweaks } from './hooks/useTweaks.js';
import {
  ComposeTaskSheet, CreateTaskSheet, EditTaskSheet,
  SettingsSheet, DailyMemo,
} from './components/Screens.jsx';

const TWEAK_DEFAULTS = {
  ppm: 0.9,
  shape: 'circle',
  alignment: 'bottom',
  showAxis: true,
  showLabel: true,
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (s && s.v === 3) return s;
  } catch (e) {}
  return null;
}
function saveState(s) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...s, v: 3 })); } catch (e) {}
}

function App() {
  const [t, setTweak] = useTweaks(TWEAK_DEFAULTS);

  const [state, setState] = useState(() => {
    const stored = loadState();
    return stored || { day: SEED_DAY, library: TASK_LIBRARY };
  });
  useEffect(() => saveState(state), [state]);

  const { day, library } = state;
  const setDay     = (u) => setState(s => ({ ...s, day: typeof u === 'function' ? u(s.day) : u }));
  const setLibrary = (u) => setState(s => ({ ...s, library: typeof u === 'function' ? u(s.library) : u }));

  const [modal, setModal] = useState(null);
  const [drag,  setDrag]  = useState(null);
  const trackRefs = useRef({});
  const trashRef  = useRef(null);
  const scrollRef = useRef(null);
  const [toast, setToast] = useState(null);
  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(null), 2200); };

  // Lock scroll while dragging
  useEffect(() => {
    const sc = scrollRef.current;
    if (drag) {
      if (sc) { sc.style.overflow = 'hidden'; sc.style.touchAction = 'none'; }
      document.body.style.overflow = 'hidden';
      const block = (e) => e.preventDefault();
      document.addEventListener('touchmove', block, { passive: false });
      return () => {
        if (sc) { sc.style.overflow = ''; sc.style.touchAction = ''; }
        document.body.style.overflow = '';
        document.removeEventListener('touchmove', block);
      };
    }
  }, [!!drag]);

  const registerTrackEl = useCallback((bucketId, el, info) => {
    if (el) trackRefs.current[bucketId] = { el, ...info };
  }, []);

  // Per-bucket slot suggestion
  const suggestStartInBucket = (bucketId, durationMin = 45) => {
    const b        = BUCKETS.find(x => x.id === bucketId);
    const startCap = b.startHour * 60, endCap = b.endHour * 60;
    const sorted   = [...day.tasks]
      .filter(task => task.startMin >= startCap && task.startMin < endCap)
      .sort((a, b) => a.startMin - b.startMin);
    let cursor = startCap;
    for (const task of sorted) {
      if (task.startMin - cursor >= durationMin) return cursor;
      cursor = Math.max(cursor, task.startMin + task.duration);
    }
    return Math.min(cursor, endCap - durationMin);
  };

  const onAddInstance    = (inst) => { setDay(d => ({ ...d, tasks: [...d.tasks, inst] })); setModal(null); };
  const onUpdateInstance = (inst) => { setDay(d => ({ ...d, tasks: d.tasks.map(x => x.id === inst.id ? inst : x) })); setModal(null); };
  const onDeleteInstance = (id)   => { setDay(d => ({ ...d, tasks: d.tasks.filter(x => x.id !== id) })); setModal(null); };

  const setMood    = (m)    => setDay(d => ({ ...d, memo: { ...d.memo, mood: m } }));
  const setMemoText = (txt) => setDay(d => ({ ...d, memo: { ...d.memo, text: txt } }));

  // ── Drag & drop ────────────────────────────────────────────
  const dragRefs = useRef({ startX: 0, startY: 0, instance: null, lib: null, cat: null, diameter: 0, started: false, longPress: null });

  const onDragStart = (e, instance, lib, cat, diameter) => {
    if (drag) return;
    e.preventDefault();
    const refs = dragRefs.current;
    refs.startX = e.clientX; refs.startY = e.clientY;
    refs.instance = instance; refs.lib = lib; refs.cat = cat; refs.diameter = diameter;
    refs.started = false;

    refs.longPress = setTimeout(() => {
      if (!refs.started) startActualDrag(refs.startX, refs.startY);
    }, 220);

    const move = (ev) => {
      const dx = ev.clientX - refs.startX, dy = ev.clientY - refs.startY;
      if (!refs.started && Math.hypot(dx, dy) > 8) startActualDrag(ev.clientX, ev.clientY);
      if (refs.started) { ev.preventDefault?.(); updateDrag(ev.clientX, ev.clientY); }
    };
    const up = (ev) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup',   up);
      window.removeEventListener('pointercancel', up);
      if (refs.longPress) clearTimeout(refs.longPress);
      if (refs.started) commitDrag(ev.clientX, ev.clientY);
      else openEditFor(instance);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup',   up);
    window.addEventListener('pointercancel', up);
  };

  const startActualDrag = (x, y) => {
    const refs = dragRefs.current;
    refs.started = true;
    if (refs.longPress) clearTimeout(refs.longPress);
    setDrag({ id: refs.instance.id, instance: refs.instance, libTask: refs.lib, cat: refs.cat, diameter: refs.diameter, px: x, py: y, ghost: null });
    if (navigator.vibrate) try { navigator.vibrate(8); } catch (e) {}
  };

  // Compute ghost: snap position + which row + row band bounds
  const computeGhost = useCallback((clientX, clientY) => {
    const refs     = dragRefs.current;
    const diameter = refs.diameter;

    // Find target bucket
    let target = null;
    for (const [bid, info] of Object.entries(trackRefs.current)) {
      const r = info.el.getBoundingClientRect();
      if (clientY >= r.top - 30 && clientY <= r.bottom + 30) { target = { bid, info, rect: r }; break; }
    }
    if (!target) {
      let best = null, bestD = Infinity;
      for (const [bid, info] of Object.entries(trackRefs.current)) {
        const r  = info.el.getBoundingClientRect();
        const cy = (r.top + r.bottom) / 2;
        const d  = Math.abs(clientY - cy);
        if (d < bestD) { bestD = d; best = { bid, info, rect: r }; }
      }
      target = best;
    }
    if (!target) return null;

    const { info, rect, bid } = target;
    const localX          = clientX - rect.left;
    const leftEdgeX       = Math.max(0, localX - diameter / 2);
    const startMinRaw     = info.startMin + leftEdgeX / info.ppm;
    let startMin          = snap15(startMinRaw);
    const maxStart        = info.endMin - refs.instance.duration;
    startMin = maxStart < info.startMin ? info.startMin : Math.max(info.startMin, Math.min(maxStart, startMin));

    // Simulate layout to find which row the ghost lands in
    const others    = day.tasks.filter(x => x.id !== refs.instance.id && x.startMin >= info.startMin && x.startMin < info.endMin);
    const tentative = { ...refs.instance, startMin };
    const sim       = layoutBucket([...others, tentative], info.ppm, tentative.id);
    const place     = sim.placements.get(tentative.id);

    const bottomPad   = 8;
    const topPad      = 8;
    const trackHeight = Math.max(70, sim.totalH + bottomPad + topPad);

    let rowBandBottom = trackHeight - bottomPad;
    for (let i = 0; i < place.row; i++) rowBandBottom -= (sim.rowHeights[i] || 0);
    const rowH    = sim.rowHeights[place.row] || diameter;
    const bandTop = rowBandBottom - rowH;

    const y = (t.alignment || 'bottom') === 'bottom'
      ? rowBandBottom - diameter / 2
      : rowBandBottom - rowH / 2;

    const ghostX = (startMin - info.startMin) * info.ppm + diameter / 2;

    return {
      bucketId: bid, x: ghostX, y, d: diameter,
      startMin, durationMin: refs.instance.duration,
      row: place.row,
      bandTop, bandHeight: rowH,  // precomputed row highlight coords
    };
  }, [day.tasks, t.alignment]);

  const isOverTrash = (x, y) => {
    if (!trashRef.current) return false;
    const r = trashRef.current.getBoundingClientRect();
    return x >= r.left - 12 && x <= r.right + 12 && y >= r.top - 12 && y <= r.bottom + 12;
  };

  const updateDrag = (x, y) => {
    const overTrash = isOverTrash(x, y);
    const ghost     = overTrash ? null : computeGhost(x, y);
    setDrag(d => d ? { ...d, px: x, py: y, ghost, overTrash } : null);
  };

  const commitDrag = (x, y) => {
    const refs0 = dragRefs.current;
    if (isOverTrash(x, y)) {
      const id   = refs0.instance.id;
      const name = refs0.lib?.name || 'Task';
      setDay(d => ({ ...d, tasks: d.tasks.filter(o => o.id !== id) }));
      setDrag(null);
      showToast(`Đã xóa "${name}"`);
      if (navigator.vibrate) try { navigator.vibrate(12); } catch (e) {}
      return;
    }
    const ghost = computeGhost(x, y);
    if (!ghost) { setDrag(null); return; }

    const newStart = ghost.startMin;
    const movedId  = refs0.instance.id;
    const oldStart = refs0.instance.startMin;
    const dur      = refs0.instance.duration;

    setDay(d => {
      // Find the bucket for the ghost target
      const info = trackRefs.current[ghost.bucketId];
      if (!info) return { ...d, tasks: d.tasks.map(o => o.id === movedId ? { ...o, startMin: newStart } : o) };

      // After moving, compute placement of the moved task to find its row
      const otherTasks = d.tasks.filter(o => o.id !== movedId && o.startMin >= info.startMin && o.startMin < info.endMin);
      const movedMock  = { ...refs0.instance, startMin: newStart };
      const simAfter   = layoutBucket([...otherTasks, movedMock], info.ppm, null);
      const movedPlace = simAfter.placements.get(movedId);
      const movedRow   = movedPlace ? movedPlace.row : 0;

      // Find swap candidate: a task in same row that overlaps the new position
      let partner = null;
      for (const [, place] of simAfter.placements) {
        if (place === movedPlace) continue;
        const o = otherTasks.find(ot => simAfter.placements.get(ot.id) === place);
        if (!o) continue;
        if (simAfter.placements.get(o.id)?.row !== movedRow) continue;
        const overlaps = !(newStart + dur <= o.startMin || o.startMin + o.duration <= newStart);
        if (overlaps) { partner = o; break; }
      }

      let next = d.tasks.map(o => o.id === movedId ? { ...o, startMin: newStart } : o);
      if (partner) {
        next = next.map(o => o.id === partner.id ? { ...o, startMin: oldStart } : o);
      }
      return { ...d, tasks: next };
    });
    setDrag(null);
  };

  const openEditFor = (instance) => setModal({ kind: 'edit', instance });

  // Overflow tasks (overnight)
  const overflow = day.tasks
    .map(task => task.startMin + task.duration > 24 * 60 ? { ...task, remainingMin: task.startMin + task.duration - 24 * 60 } : null)
    .filter(Boolean)[0];

  const totalBooked = day.tasks.reduce((s, task) => s + task.duration, 0);
  const today       = new Date();
  const dayNames    = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const dayJa       = ['Nichiyōbi','Getsuyōbi','Kayōbi','Suiyōbi','Mokuyōbi','Kin\'yōbi','Doyōbi'];
  const monthNames  = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

  return (
    <div className={`app ${drag ? 'is-dragging' : ''}`}>
      <div className="scroll" ref={scrollRef}>
        <div className="topbar">
          <div className="date">
            <div>
              <div className="day-week">{dayNames[today.getDay()]} · {dayJa[today.getDay()]}</div>
              <div className="day-num" style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                {String(today.getDate()).padStart(2, '0')}
                <span className="day-month">{monthNames[today.getMonth()]} {today.getFullYear()}</span>
              </div>
            </div>
          </div>
          <div className="actions">
            <button className="icon-btn" onClick={() => setModal({ kind: 'settings' })} aria-label="settings">
              <svg width="18" height="18" viewBox="0 0 18 18">
                <circle cx="9" cy="9" r="2.2" fill="none" stroke="currentColor" strokeWidth="1.4"/>
                <path d="M9 1.5v2M9 14.5v2M1.5 9h2M14.5 9h2M3.6 3.6l1.4 1.4M13 13l1.4 1.4M14.4 3.6L13 5M5 13l-1.4 1.4"
                  stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
              </svg>
            </button>
          </div>
        </div>

        {BUCKETS.map(b => (
          <Bucket key={b.id} bucket={b}
            tasks={day.tasks}
            library={library}
            ppm={t.ppm}
            shape={t.shape}
            showLabel={t.showLabel}
            showAxis={t.showAxis}
            alignment={t.alignment || 'bottom'}
            onTaskTap={openEditFor}
            onDragStart={onDragStart}
            draggingId={drag?.id}
            ghost={drag?.ghost}
            registerTrackEl={registerTrackEl}
            continuationFor={b.id === 'morning' ? overflow : null}
            onAddInBucket={() => setModal({
              kind: 'compose',
              bucketId: b.id,
              suggestedStart: snap15(suggestStartInBucket(b.id, 45)),
            })}
          />
        ))}

        <DailyMemo memo={day.memo} onSetMood={setMood} onSetText={setMemoText} />

        <div style={{ textAlign: 'center', color: 'var(--ink-4)', fontFamily: 'var(--serif)', fontStyle: 'italic', fontSize: 11, padding: '8px 0 24px', letterSpacing: '.1em' }}>
          {fmtDuration(totalBooked)} · {day.tasks.length} bubbles
        </div>
      </div>

      {/* Trash zone */}
      {drag && (
        <div ref={trashRef} className={`trash-zone ${drag.overTrash ? 'hot' : ''}`}>
          <svg width="22" height="22" viewBox="0 0 22 22">
            <path d="M5 6.5h12M9 6.5V4.5h4v2M6.5 6.5l.9 11h7.2l.9-11"
              stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          <span>{drag.overTrash ? 'Thả để xóa' : 'Kéo vào đây để xóa'}</span>
        </div>
      )}

      {/* Toast */}
      {toast && <div className="toast">{toast}</div>}

      {/* Drag clone */}
      {drag && (
        <div className="drag-clone" style={{
          left: drag.px, top: drag.py,
          width: drag.diameter, height: drag.diameter,
          opacity: drag.overTrash ? 0.4 : 1,
          filter: drag.overTrash ? 'grayscale(.6)' : 'drop-shadow(0 12px 24px rgba(0,0,0,.5))',
        }}>
          <div className={`bubble shape-${t.shape}`} style={{
            position: 'static', transform: 'none',
            width: '100%', height: '100%',
            background: `radial-gradient(circle at 32% 30%, ${drag.cat.c1} 0%, ${drag.cat.c2} 78%, oklch(28% 0.04 60) 100%)`,
            border: '.5px solid oklch(96% 0.02 80 / 0.18)',
            boxShadow: `inset 0 1px 0 oklch(96% 0.02 80 / .25), 0 12px 32px rgba(0,0,0,.6)`,
          }}>
            {drag.diameter >= 28 && (
              <div className="b-icon" style={{ fontSize: Math.min(20, drag.diameter * 0.32) }}>
                {drag.libTask.icon}
              </div>
            )}
            {drag.diameter >= 64 && (
              <div className="b-label" style={{ fontSize: Math.min(13, Math.max(10, drag.diameter * 0.13)) }}>
                {drag.libTask.name}
              </div>
            )}
            {drag.ghost && (
              <div style={{
                position: 'absolute', bottom: -22, left: '50%', transform: 'translateX(-50%)',
                fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--gold)',
                background: 'oklch(15% 0.012 55 / .7)', padding: '2px 6px', borderRadius: 4,
                border: '.5px solid var(--gold)', whiteSpace: 'nowrap',
              }}>
                {fmtTime(drag.ghost.startMin)} – {fmtTime(drag.ghost.startMin + drag.ghost.durationMin)}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modals */}
      {modal?.kind === 'compose' && (
        <ComposeTaskSheet
          bucketId={modal.bucketId}
          library={library}
          suggestedStart={modal.suggestedStart}
          preselectId={modal.preselectId}
          onClose={() => setModal(null)}
          onAdd={onAddInstance}
          onCreateLib={() => setModal({ ...modal, _stash: modal, kind: 'create' })}
        />
      )}
      {modal?.kind === 'create' && (
        <CreateTaskSheet
          onClose={() => setModal(modal._stash || null)}
          onSave={(libTask) => {
            setLibrary(L => [...L, libTask]);
            const stash = modal._stash;
            if (stash) setModal({ ...stash, preselectId: libTask.id });
            else setModal(null);
          }}
        />
      )}
      {modal?.kind === 'edit' && (() => {
        const lib = library.find(l => l.id === modal.instance.taskId);
        return (
          <EditTaskSheet
            instance={modal.instance}
            lib={lib}
            onClose={() => setModal(null)}
            onUpdate={onUpdateInstance}
            onDelete={() => onDeleteInstance(modal.instance.id)}
          />
        );
      })()}
      {modal?.kind === 'settings' && (
        <SettingsSheet
          tweaks={t}
          setTweak={setTweak}
          onClose={() => setModal(null)}
          onReset={() => { setState({ day: SEED_DAY, library: TASK_LIBRARY }); setModal(null); }}
        />
      )}
    </div>
  );
}

export default function Mount() {
  return (
    <div className="stage">
      <IOSDevice dark>
        <App />
      </IOSDevice>
    </div>
  );
}
