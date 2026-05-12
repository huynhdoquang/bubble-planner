import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import './styles.css';

import {
  BUCKETS, getBuckets, SEED_DAY, TASK_LIBRARY, CATEGORIES, STORAGE_KEY, STORAGE_KEY_V3,
  fmtTime, fmtDuration, snap15, newId,
  todayStr, addDays, emptyDay,
} from './data.js';
import { Bucket } from './components/Bubbles.jsx';
import { IOSDevice } from './components/IOSFrame.jsx';
import { useTweaks } from './hooks/useTweaks.js';
import {
  ComposeTaskSheet, CreateTaskSheet, EditTaskSheet, EditCategorySheet,
  SettingsSheet, DailyMemo, StatsSection,
} from './components/Screens.jsx';

const TWEAK_DEFAULTS = {
  ppm: 0.9,
  shape: 'circle',
  alignment: 'bottom',
  showAxis: true,
  showLabel: true,
  theme: 'dark',
  morningStart: 6,   morningEnd: 12,
  afternoonStart: 12, afternoonEnd: 18,
  eveningStart: 18,  eveningEnd: 24,
};

function loadState() {
  try {
    // Try v4 first
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (s && s.v === 4) return s;
    }
    // Migrate from v3
    const raw3 = localStorage.getItem(STORAGE_KEY_V3);
    if (raw3) {
      const s = JSON.parse(raw3);
      if (s && s.v === 3 && s.day) {
        const dateStr = s.day.date || todayStr();
        return {
          days: { [dateStr]: { date: dateStr, tasks: s.day.tasks || [], memo: s.day.memo || { mood: '', text: '' } } },
          currentDate: dateStr,
          library: s.library || TASK_LIBRARY,
        };
      }
    }
  } catch (e) {}
  return null;
}
function saveState(s) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...s, v: 4 })); } catch (e) {}
}

function App() {
  const [t, setTweak] = useTweaks(TWEAK_DEFAULTS);

  const [state, setState] = useState(() => {
    const stored = loadState();
    return stored || {
      days: { [SEED_DAY.date]: SEED_DAY },
      currentDate: SEED_DAY.date,
      library: TASK_LIBRARY,
    };
  });
  useEffect(() => saveState(state), [state]);

  const { days, currentDate, library } = state;
  const categories = state.categories || CATEGORIES;
  const day = days[currentDate] || emptyDay(currentDate);

  const catById = useMemo(
    () => Object.fromEntries(categories.map(c => [c.id, c])),
    [categories]
  );

  // Week strip — Mon..Sun containing currentDate
  const weekDates = useMemo(() => {
    const [y, m, d] = currentDate.split('-').map(Number);
    const cur = new Date(y, m - 1, d);
    const dow = cur.getDay(); // 0=Sun
    const diffToMon = dow === 0 ? -6 : 1 - dow;
    return Array.from({ length: 7 }, (_, i) => {
      const dt = new Date(y, m - 1, d + diffToMon + i);
      return `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`;
    });
  }, [currentDate]);

  // ISO week number for currentDate
  const isoWeek = useMemo(() => {
    const [y, m, d] = currentDate.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() - ((dt.getDay() + 6) % 7) + 3); // Thursday of ISO week
    const jan1 = new Date(dt.getFullYear(), 0, 1);
    return Math.round(((dt - jan1) / 86400000 + 1) / 7);
  }, [currentDate]);


  const setDay        = (u) => setState(s => {
    const cur = s.days[s.currentDate] || emptyDay(s.currentDate);
    return { ...s, days: { ...s.days, [s.currentDate]: typeof u === 'function' ? u(cur) : u } };
  });
  const setLibrary    = (u) => setState(s => ({ ...s, library:     typeof u === 'function' ? u(s.library)                      : u }));
  const setCategories = (u) => setState(s => ({ ...s, categories: typeof u === 'function' ? u(s.categories || CATEGORIES) : u }));
  const navDate       = (n) => setState(s => ({ ...s, currentDate: addDays(s.currentDate, n) }));

  const [modal, setModal] = useState(null);
  const [drag,  setDrag]  = useState(null);
  const trackRefs = useRef({});
  const trashRef  = useRef(null);
  const scrollRef = useRef(null);

  const [toast,    setToast]    = useState(null);
  const [undoTask, setUndoTask] = useState(null);
  const toastTimerRef = useRef(null);

  const showToast = (msg, undoData = null) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(msg);
    setUndoTask(undoData);
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      setUndoTask(null);
    }, 2800);
  };

  const undoDelete = () => {
    if (!undoTask) return;
    setDay(d => ({ ...d, tasks: [...d.tasks, undoTask] }));
    setUndoTask(null);
    setToast(null);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
  };

  // Current time — updated every 30s
  const [nowMin, setNowMin] = useState(() => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  });
  useEffect(() => {
    const id = setInterval(() => {
      const d = new Date();
      setNowMin(d.getHours() * 60 + d.getMinutes());
    }, 30000);
    return () => clearInterval(id);
  }, []);

  // Computed buckets from hour tweaks — each bucket independent
  const activeBuckets = useMemo(
    () => getBuckets({
      morningStart:   t.morningStart,   morningEnd:   t.morningEnd,
      afternoonStart: t.afternoonStart, afternoonEnd: t.afternoonEnd,
      eveningStart:   t.eveningStart,   eveningEnd:   t.eveningEnd,
    }),
    [t.morningStart, t.morningEnd, t.afternoonStart, t.afternoonEnd, t.eveningStart, t.eveningEnd]
  );

  // Sync theme to html element so CSS variables cascade globally
  useEffect(() => {
    document.documentElement.dataset.theme = t.theme || 'dark';
  }, [t.theme]);

  const dayTasksRef = useRef(day.tasks);
  useEffect(() => { dayTasksRef.current = day.tasks; }, [day.tasks]);

  const scrollDragRef  = useRef(null);
  const momentumRafRef = useRef(null);

  const cancelMomentum = () => {
    if (momentumRafRef.current) { cancelAnimationFrame(momentumRafRef.current); momentumRafRef.current = null; }
  };

  const onScrollPointerDown = (e) => {
    if (e.pointerType === 'touch') return;   // let native scroll + CSS inertia handle touch
    if (drag || e.target.closest('.bubble') || e.target.closest('button')) return;
    cancelMomentum();
    scrollDragRef.current = {
      startY: e.clientY, startTop: scrollRef.current.scrollTop,
      lastY: e.clientY, lastTime: Date.now(), velocity: 0,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onScrollPointerMove = (e) => {
    if (!scrollDragRef.current) return;
    const now = Date.now();
    const dt  = now - scrollDragRef.current.lastTime;
    if (dt > 0) scrollDragRef.current.velocity = (e.clientY - scrollDragRef.current.lastY) / dt;
    scrollDragRef.current.lastY   = e.clientY;
    scrollDragRef.current.lastTime = now;
    scrollRef.current.scrollTop = scrollDragRef.current.startTop - (e.clientY - scrollDragRef.current.startY);
  };
  const onScrollPointerUp = () => {
    if (!scrollDragRef.current) return;
    let v = scrollDragRef.current.velocity * -18;   // px/frame, invert (drag up → scroll down)
    scrollDragRef.current = null;
    const step = () => {
      if (!scrollRef.current || Math.abs(v) < 0.4) { momentumRafRef.current = null; return; }
      scrollRef.current.scrollTop += v;
      v *= 0.90;   // friction — tweak 0.88–0.93 for feel
      momentumRafRef.current = requestAnimationFrame(step);
    };
    momentumRafRef.current = requestAnimationFrame(step);
  };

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
    const b        = activeBuckets.find(x => x.id === bucketId);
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

  // Cap task duration so it never overflows past the bucket's end hour
  const capInst = (inst) => {
    const b = activeBuckets.find(bk => bk.startHour * 60 <= inst.startMin && inst.startMin < bk.endHour * 60);
    if (!b) return inst;
    const maxDur = b.endHour * 60 - inst.startMin;
    return maxDur < inst.duration ? { ...inst, duration: Math.max(15, snap15(maxDur)) } : inst;
  };

  const onAddInstance    = (inst) => { setDay(d => ({ ...d, tasks: [...d.tasks, capInst(inst)] })); setModal(null); };
  const onUpdateInstance = (inst) => { setDay(d => ({ ...d, tasks: d.tasks.map(x => x.id === inst.id ? capInst(inst) : x) })); setModal(null); };
  const onDeleteInstance = (id)   => {
    const task = day.tasks.find(x => x.id === id);
    const lib  = library.find(l => l.id === task?.taskId);
    setDay(d => ({ ...d, tasks: d.tasks.filter(x => x.id !== id) }));
    setModal(null);
    showToast(`Đã xóa "${lib?.name || 'Task'}"`, task);
  };
  const onDuplicateInstance = (inst) => {
    const newInst = { ...inst, id: newId(), startMin: snap15(inst.startMin + inst.duration) };
    setDay(d => ({ ...d, tasks: [...d.tasks, newInst] }));
    setModal(null);
    showToast('Đã sao chép task');
  };

  // Library edit/delete — affects all days
  const onUpdateLib = (libTask) => setLibrary(L => L.map(x => x.id === libTask.id ? libTask : x));
  const onDeleteLib = (id) => {
    setLibrary(L => L.filter(x => x.id !== id));
    setState(s => ({
      ...s,
      days: Object.fromEntries(
        Object.entries(s.days).map(([date, d]) => [
          date,
          { ...d, tasks: d.tasks.filter(t => t.taskId !== id) },
        ])
      ),
    }));
  };

  // Category CRUD — removing a category also removes its lib tasks and instances
  const onAddCategory    = (cat) => setCategories(cs => [...cs, cat]);
  const onUpdateCategory = (cat) => setCategories(cs => cs.map(c => c.id === cat.id ? cat : c));
  const onDeleteCategory = (id) => {
    setState(s => {
      const lib      = s.library || [];
      const libIds   = new Set(lib.filter(l => l.categoryId === id).map(l => l.id));
      return {
        ...s,
        categories: (s.categories || CATEGORIES).filter(c => c.id !== id),
        library:    lib.filter(l => l.categoryId !== id),
        days: Object.fromEntries(
          Object.entries(s.days).map(([date, d]) => [
            date,
            { ...d, tasks: d.tasks.filter(t => !libIds.has(t.taskId)) },
          ])
        ),
      };
    });
  };

  const setMood     = (m)    => setDay(d => ({ ...d, memo: { ...d.memo, mood: m } }));
  const setMemoText = (txt)  => setDay(d => ({ ...d, memo: { ...d.memo, text: txt } }));

  // ── Drag & drop ────────────────────────────────────────────
  const dragRefs = useRef({ startX: 0, startY: 0, instance: null, lib: null, cat: null, width: 0, height: 0, started: false, longPress: null });

  const onDragStart = (e, instance, lib, cat, width, height) => {
    if (drag) return;
    e.preventDefault();
    const refs = dragRefs.current;
    refs.startX = e.clientX; refs.startY = e.clientY;
    refs.instance = instance; refs.lib = lib; refs.cat = cat; refs.width = width; refs.height = height;
    refs.started = false;

    // Long-press always starts drag (regardless of direction)
    refs.longPress = setTimeout(() => {
      if (!refs.started) startActualDrag(refs.startX, refs.startY);
    }, 300);

    const cleanup = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup',   up);
      window.removeEventListener('pointercancel', up);
      if (refs.longPress) { clearTimeout(refs.longPress); refs.longPress = null; }
    };

    const move = (ev) => {
      const dx = ev.clientX - refs.startX;
      const dy = ev.clientY - refs.startY;

      if (!refs.started) {
        if (Math.hypot(dx, dy) < 10) return;   // dead zone — wait for clear intent

        // Touch moving more vertically than horizontally → user is scrolling, not dragging
        if (ev.pointerType === 'touch' && Math.abs(dy) > Math.abs(dx)) {
          cleanup();
          // Forward scroll manually (bubble's touch-action:none blocks native scroll)
          let lastY = ev.clientY;
          const onScroll = (se) => {
            if (scrollRef.current) scrollRef.current.scrollTop -= se.clientY - lastY;
            lastY = se.clientY;
          };
          const onScrollEnd = () => {
            window.removeEventListener('pointermove', onScroll);
            window.removeEventListener('pointerup',   onScrollEnd);
            window.removeEventListener('pointercancel', onScrollEnd);
          };
          window.addEventListener('pointermove', onScroll);
          window.addEventListener('pointerup',   onScrollEnd);
          window.addEventListener('pointercancel', onScrollEnd);
          return;
        }

        startActualDrag(ev.clientX, ev.clientY);
      }
      if (refs.started) { ev.preventDefault?.(); updateDrag(ev.clientX, ev.clientY); }
    };

    const up = (ev) => {
      cleanup();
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
    setDrag({ id: refs.instance.id, instance: refs.instance, libTask: refs.lib, cat: refs.cat, width: refs.width, height: refs.height, px: x, py: y, ghost: null });
    if (navigator.vibrate) try { navigator.vibrate(8); } catch (e) {}
  };

  const computeGhost = useCallback((clientX, clientY) => {
    const refs  = dragRefs.current;
    const taskW = refs.width;
    const taskH = refs.height;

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

    const localX      = clientX - rect.left;
    const leftEdgeX   = Math.max(0, localX - taskW / 2);
    const startMinRaw = info.startMin + leftEdgeX / info.ppm;
    let startMin      = snap15(startMinRaw);
    const maxStart    = info.endMin - refs.instance.duration;
    startMin = maxStart < info.startMin ? info.startMin : Math.max(info.startMin, Math.min(maxStart, startMin));

    const fixedRowH   = Math.max(14, 120 * info.ppm);
    const bottomPad   = 8;
    const topPad      = 8;
    const trackHeight = rect.height;
    const localY      = clientY - rect.top;
    const fromBottom  = trackHeight - bottomPad - localY;
    const numRows     = Math.max(1, Math.round((trackHeight - topPad - bottomPad) / fixedRowH));
    const targetRow   = Math.max(0, Math.min(numRows - 1, Math.floor(fromBottom / fixedRowH)));

    const rowBandBottom = trackHeight - bottomPad - targetRow * fixedRowH;
    const bandTop       = rowBandBottom - fixedRowH;

    const y = (t.alignment || 'bottom') === 'bottom'
      ? rowBandBottom - taskH / 2
      : rowBandBottom - fixedRowH / 2;

    const ghostX    = (startMin - info.startMin) * info.ppm + taskW / 2;
    const isCapsule = taskW > taskH + 2;

    // Conflict detection: tasks in same bucket that overlap the ghost interval
    const ghostEnd = startMin + refs.instance.duration;
    const conflictIds = new Set(
      dayTasksRef.current
        .filter(task => {
          if (task.id === refs.instance.id) return false;
          if (task.startMin < info.startMin || task.startMin >= info.endMin) return false;
          return !(ghostEnd <= task.startMin || task.startMin + task.duration <= startMin);
        })
        .map(task => task.id)
    );

    return {
      bucketId: bid, x: ghostX, y, w: taskW, h: taskH, isCapsule,
      startMin, durationMin: refs.instance.duration,
      row: targetRow,
      bandTop, bandHeight: fixedRowH,
      overlaps: conflictIds.size > 0,
      conflictIds,
    };
  }, [t.alignment]);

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
      const task = refs0.instance;
      setDay(d => ({ ...d, tasks: d.tasks.filter(o => o.id !== id) }));
      setDrag(null);
      showToast(`Đã xóa "${name}"`, task);
      if (navigator.vibrate) try { navigator.vibrate(12); } catch (e) {}
      return;
    }
    const ghost = computeGhost(x, y);
    if (!ghost) { setDrag(null); return; }

    const newStart = ghost.startMin;
    const movedId  = refs0.instance.id;

    setDay(d => ({
      ...d,
      tasks: d.tasks.map(o => o.id === movedId ? { ...o, startMin: newStart } : o),
    }));
    setDrag(null);
  };

  const openEditFor = (instance) => setModal({ kind: 'edit', instance });

  // Overflow tasks (overnight)
  const overflow = day.tasks
    .map(task => task.startMin + task.duration > 24 * 60 ? { ...task, remainingMin: task.startMin + task.duration - 24 * 60 } : null)
    .filter(Boolean)[0];

  const totalBooked = day.tasks.reduce((s, task) => s + task.duration, 0);

  // Parse currentDate for display
  const [dateYear, dateMon, dateDayN] = currentDate.split('-').map(Number);
  const parsedDate = new Date(dateYear, dateMon - 1, dateDayN);
  const dayNames   = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const dayJa      = ['日','月','火','水','木','金','土'];
  const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const isToday    = currentDate === todayStr();

  return (
    <div className={`app ${drag ? 'is-dragging' : ''}`}>
      <div className="scroll" ref={scrollRef}
        onPointerDown={onScrollPointerDown}
        onPointerMove={onScrollPointerMove}
        onPointerUp={onScrollPointerUp}
        onPointerCancel={onScrollPointerUp}
      >
        <div className="topbar">
          {/* Left: date nav */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button className="icon-btn" style={{ width: 32, height: 32, fontSize: 18 }}
              onClick={() => navDate(-1)} aria-label="Ngày trước">‹</button>
            <div className="date">
              <div>
                <div className="day-week">
                  {dayNames[parsedDate.getDay()]} · {dayJa[parsedDate.getDay()]}
                  {isToday && <span style={{ marginLeft: 6, fontSize: 9, color: 'var(--gold)', letterSpacing: '.08em', verticalAlign: 'middle' }}>今日</span>}
                </div>
                <div className="day-num" style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                  {String(parsedDate.getDate()).padStart(2, '0')}
                  <span className="day-month">{monthNames[parsedDate.getMonth()]} {parsedDate.getFullYear()}</span>
                </div>
              </div>
            </div>
            <button className="icon-btn" style={{ width: 32, height: 32, fontSize: 18 }}
              onClick={() => navDate(1)} aria-label="Ngày sau">›</button>
          </div>

          {/* Center: week dots — display only, Mon→Sun */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, paddingBottom: 4 }}>
            <span style={{ fontFamily: 'var(--mono)', fontSize: 8, color: 'var(--ink-4)', letterSpacing: '.06em' }}>W{isoWeek}</span>
            <div className="week-dots">
              {weekDates.map((dateStr, i) => {
                const isCurrent = dateStr === currentDate;
                const isTodayD  = dateStr === todayStr();
                const isWeekend = i >= 5;
                let cls = 'week-dot';
                if (isCurrent) cls += ' wd-current';
                else if (isTodayD) cls += ' wd-today';
                if (isWeekend) cls += ' wd-weekend';
                return <span key={i} className={cls} />;
              })}
            </div>
          </div>

          {/* Right: actions */}
          <div className="actions">
            {!isToday && (
              <button className="icon-btn"
                onClick={() => setState(s => ({ ...s, currentDate: todayStr() }))}
                aria-label="Về hôm nay"
                style={{ fontSize: 11, fontFamily: 'var(--serif)', letterSpacing: '.06em', width: 42 }}>
                今日
              </button>
            )}
            <button className="icon-btn" onClick={() => setModal({ kind: 'settings' })} aria-label="settings">
              <svg width="18" height="18" viewBox="0 0 18 18">
                <circle cx="9" cy="9" r="2.2" fill="none" stroke="currentColor" strokeWidth="1.4"/>
                <path d="M9 1.5v2M9 14.5v2M1.5 9h2M14.5 9h2M3.6 3.6l1.4 1.4M13 13l1.4 1.4M14.4 3.6L13 5M5 13l-1.4 1.4"
                  stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
              </svg>
            </button>
          </div>
        </div>

        {activeBuckets.map(b => (
          <Bucket key={b.id} bucket={b}
            tasks={day.tasks}
            library={library}
            catById={catById}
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
            nowMin={isToday ? nowMin : undefined}
          />
        ))}

        <StatsSection tasks={day.tasks} library={library} catById={catById} />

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

      {/* Toast with undo */}
      {toast && (
        <div className="toast" style={{ pointerEvents: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
          <span>{toast}</span>
          {undoTask && (
            <button onClick={undoDelete} style={{
              color: 'var(--gold)', fontFamily: 'var(--serif)', fontSize: 12, fontWeight: 600,
              letterSpacing: '.06em', padding: '3px 8px',
              borderRadius: 6, border: '.5px solid var(--gold)',
              background: 'transparent', cursor: 'default',
            }}>Hoàn tác</button>
          )}
        </div>
      )}

      {/* Drag clone */}
      {drag && (() => {
        const isCapsule = drag.width > drag.height + 2;
        const minDim    = Math.min(drag.width, drag.height);
        let borderRadius;
        if (isCapsule) {
          if (t.shape === 'rect')          borderRadius = 12;
          else if (t.shape === 'squircle') borderRadius = Math.round(drag.height * 0.36);
          else                             borderRadius = drag.height / 2;
        }
        return (
          <div className="drag-clone" style={{
            left: drag.px, top: drag.py,
            width: drag.width, height: drag.height,
            opacity: drag.overTrash ? 0.4 : 1,
            filter: drag.overTrash ? 'grayscale(.6)' : 'drop-shadow(0 12px 24px rgba(0,0,0,.5))',
          }}>
            <div
              className={`bubble ${isCapsule ? 'shape-capsule' : `shape-${t.shape}`}`}
              style={{
                position: 'static', transform: 'none',
                width: '100%', height: '100%',
                borderRadius,
                background: `radial-gradient(circle at 32% 30%, ${drag.cat.c1} 0%, ${drag.cat.c2} 78%, var(--bubble-deep) 100%)`,
                border: '.5px solid var(--bubble-rim)',
                boxShadow: `inset 0 1px 0 var(--bubble-glow), 0 12px 32px rgba(0,0,0,.6)`,
              }}>
              {minDim >= 28 && (
                <div className="b-icon" style={{ fontSize: Math.min(20, drag.height * 0.32) }}>
                  {drag.libTask.icon}
                </div>
              )}
              {drag.height >= 56 && (
                <div className="b-label" style={{ fontSize: Math.min(13, Math.max(10, drag.height * 0.13)) }}>
                  {drag.libTask.name}
                </div>
              )}
              {drag.ghost && (
                <div style={{
                  position: 'absolute', top: -46, left: '50%', transform: 'translateX(-50%)',
                  background: 'var(--tooltip-bg)', padding: '4px 8px', borderRadius: 6,
                  border: `.5px solid ${drag.ghost?.overlaps ? 'oklch(64% 0.18 22 / .9)' : 'var(--gold)'}`,
                  whiteSpace: 'nowrap',
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1,
                }}>
                  <div style={{ fontFamily: 'var(--serif)', fontSize: 10, color: 'var(--ink-2)', letterSpacing: '.04em' }}>
                    {drag.libTask.icon} {drag.libTask.name}
                  </div>
                  <div style={{ fontFamily: 'var(--mono)', fontSize: 10, fontVariantNumeric: 'tabular-nums',
                    color: drag.ghost?.overlaps ? 'oklch(72% 0.18 22)' : 'var(--gold)' }}>
                    {fmtTime(drag.ghost.startMin)} – {fmtTime(drag.ghost.startMin + drag.ghost.durationMin)}
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Modals */}
      {modal?.kind === 'compose' && (
        <ComposeTaskSheet
          bucketId={modal.bucketId}
          buckets={activeBuckets}
          library={library}
          catById={catById}
          suggestedStart={modal.suggestedStart}
          preselectId={modal.preselectId}
          onClose={() => setModal(null)}
          onAdd={onAddInstance}
          onCreateLib={() => setModal({ ...modal, _stash: modal, kind: 'create' })}
          onEditLib={(libTask) => setModal({ ...modal, _stash: modal, kind: 'editLib', libTask })}
        />
      )}
      {modal?.kind === 'create' && (
        <CreateTaskSheet
          categories={categories}
          onClose={() => setModal(modal._stash || null)}
          onSave={(libTask) => {
            setLibrary(L => [...L, libTask]);
            const stash = modal._stash;
            if (stash) setModal({ ...stash, preselectId: libTask.id });
            else setModal(null);
          }}
        />
      )}
      {modal?.kind === 'editLib' && (
        <CreateTaskSheet
          initialValues={modal.libTask}
          categories={categories}
          onClose={() => setModal(modal._stash || null)}
          onUpdate={(libTask) => {
            onUpdateLib(libTask);
            setModal(modal._stash || null);
          }}
          onDelete={() => {
            onDeleteLib(modal.libTask.id);
            setModal(modal._stash ? { ...modal._stash, preselectId: null } : null);
          }}
        />
      )}
      {modal?.kind === 'edit' && (() => {
        const lib = library.find(l => l.id === modal.instance.taskId);
        return (
          <EditTaskSheet
            instance={modal.instance}
            lib={lib}
            catById={catById}
            buckets={activeBuckets}
            onClose={() => setModal(null)}
            onUpdate={onUpdateInstance}
            onDelete={() => onDeleteInstance(modal.instance.id)}
            onDuplicate={() => onDuplicateInstance(modal.instance)}
          />
        );
      })()}
      {modal?.kind === 'settings' && (
        <SettingsSheet
          tweaks={t}
          setTweak={setTweak}
          library={library}
          categories={categories}
          catById={catById}
          onEditLib={(libTask) => setModal({ kind: 'editLib', libTask, _stash: { kind: 'settings' } })}
          onCreateLib={() => setModal({ kind: 'create', _stash: { kind: 'settings' } })}
          onDeleteLib={onDeleteLib}
          onEditCategory={(cat) => setModal({ kind: 'editCat', category: cat, _stash: { kind: 'settings' } })}
          onCreateCategory={() => setModal({ kind: 'createCat', _stash: { kind: 'settings' } })}
          onDeleteCategory={onDeleteCategory}
          onClose={() => setModal(null)}
          onReset={() => {
            setState({
              days: { [SEED_DAY.date]: SEED_DAY },
              currentDate: SEED_DAY.date,
              library: TASK_LIBRARY,
              categories: CATEGORIES,
            });
            setModal(null);
          }}
        />
      )}
      {modal?.kind === 'createCat' && (
        <EditCategorySheet
          onClose={() => setModal(modal._stash || null)}
          onSave={(cat) => {
            onAddCategory({ ...cat, id: 'c_' + newId() });
            setModal(modal._stash || null);
          }}
        />
      )}
      {modal?.kind === 'editCat' && (
        <EditCategorySheet
          category={modal.category}
          onClose={() => setModal(modal._stash || null)}
          onSave={(cat) => {
            onUpdateCategory(cat);
            setModal(modal._stash || null);
          }}
          onDelete={() => {
            onDeleteCategory(modal.category.id);
            setModal(modal._stash || null);
          }}
        />
      )}
    </div>
  );
}

// True when running inside a Capacitor native shell (Android / iOS).
// Safe to call even before Capacitor is installed — falls back to false.
const isNative = () =>
  typeof window !== 'undefined' && !!window?.Capacitor?.isNativePlatform?.();

export default function Mount() {
  if (isNative()) {
    // Full-screen native: no iPhone frame, respect OS safe areas via CSS env()
    return (
      <div className="native-root">
        <App />
      </div>
    );
  }
  // Browser / desktop: keep the iPhone mockup frame
  return (
    <div className="stage">
      <IOSDevice dark>
        <App />
      </IOSDevice>
    </div>
  );
}
