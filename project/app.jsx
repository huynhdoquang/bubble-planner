// app.jsx — main App, day view, drag/drop coordinator, persistence

const { useState: uS, useEffect: uE, useRef: uR, useMemo: uM, useCallback: uCb } = React;

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "ppm": 0.9,
  "shape": "circle",
  "alignment": "bottom",
  "showAxis": true,
  "showLabel": true
}/*EDITMODE-END*/;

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
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...s, v: 3 })); } catch(e) {}
}

function App() {
  const [t, setTweak] = useTweaks(TWEAK_DEFAULTS);

  const [state, setState] = uS(() => {
    const stored = loadState();
    if (stored) return stored;
    return { day: SEED_DAY, library: TASK_LIBRARY };
  });
  uE(() => saveState(state), [state]);

  const { day, library } = state;
  const setDay = (updater) => setState(s => ({ ...s, day: typeof updater === 'function' ? updater(s.day) : updater }));
  const setLibrary = (updater) => setState(s => ({ ...s, library: typeof updater === 'function' ? updater(s.library) : updater }));

  // Modal stack
  const [modal, setModal] = uS(null);
  // shapes: {kind:'library'} | {kind:'create'} | {kind:'add', libTask, suggestedStart} | {kind:'edit', instance} | {kind:'settings'}

  // Drag state
  const [drag, setDrag] = uS(null); // { id, libTask, cat, diameter, x, y, originBucket, ghost, overTrash }
  const trackRefs = uR({}); // bucketId -> { el, startMin, endMin, ppm }
  const trashRef = uR(null);
  const scrollRef = uR(null);
  const [toast, setToast] = uS(null);
  const showToast = (msg) => { setToast(msg); setTimeout(()=>setToast(null), 2200); };

  // Lock page scroll while dragging — prevents accidental vertical scroll on touch.
  uE(() => {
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

  const registerTrackEl = uCb((bucketId, el, info) => {
    if (el) trackRefs.current[bucketId] = { el, ...info };
  }, []);

  // Auto-suggest: find first empty 30-min slot in bucket area starting at 6:00
  const suggestStart = (durationMin = 45) => {
    const sorted = [...day.tasks].sort((a,b)=>a.startMin-b.startMin);
    let cursor = 6*60;
    for (const t of sorted) {
      if (t.startMin - cursor >= durationMin) return cursor;
      cursor = Math.max(cursor, t.startMin + t.duration);
    }
    return Math.min(cursor, 24*60 - durationMin);
  };

  // Per-bucket suggest: first free 15-min slot inside that bucket
  const suggestStartInBucket = (bucketId, durationMin = 45) => {
    const b = BUCKETS.find(x => x.id === bucketId);
    const startCap = b.startHour * 60, endCap = b.endHour * 60;
    const sorted = [...day.tasks].filter(t => t.startMin >= startCap && t.startMin < endCap)
      .sort((a,b)=>a.startMin-b.startMin);
    let cursor = startCap;
    for (const t of sorted) {
      if (t.startMin - cursor >= durationMin) return cursor;
      cursor = Math.max(cursor, t.startMin + t.duration);
    }
    return Math.min(cursor, endCap - durationMin);
  };
  const onAddInstance = (inst) => {
    setDay(d => ({ ...d, tasks: [...d.tasks, inst] }));
    setModal(null);
  };
  const onUpdateInstance = (inst) => {
    setDay(d => ({ ...d, tasks: d.tasks.map(x => x.id === inst.id ? inst : x) }));
    setModal(null);
  };
  const onDeleteInstance = (id) => {
    setDay(d => ({ ...d, tasks: d.tasks.filter(x => x.id !== id) }));
    setModal(null);
  };

  // Mood + memo
  const setMood = (m) => setDay(d => ({ ...d, memo: { ...d.memo, mood: m } }));
  const setMemoText = (text) => setDay(d => ({ ...d, memo: { ...d.memo, text } }));

  // ─────── Drag & drop ───────
  // Long-press + move flow: on pointerdown → start dragging after 180ms or 6px move.
  const dragRefs = uR({ startX: 0, startY: 0, t: null, instance: null, lib: null, cat: null, diameter: 0, started: false, longPress: null });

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
      if (!refs.started && Math.hypot(dx, dy) > 8) {
        startActualDrag(ev.clientX, ev.clientY);
      }
      if (refs.started) {
        ev.preventDefault?.();
        updateDrag(ev.clientX, ev.clientY);
      }
    };
    const up = (ev) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      if (refs.longPress) clearTimeout(refs.longPress);
      if (refs.started) commitDrag(ev.clientX, ev.clientY);
      else openEditFor(instance);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  const startActualDrag = (x, y) => {
    const refs = dragRefs.current;
    refs.started = true;
    if (refs.longPress) clearTimeout(refs.longPress);
    setDrag({
      id: refs.instance.id,
      instance: refs.instance,
      libTask: refs.lib, cat: refs.cat, diameter: refs.diameter,
      px: x, py: y,
      ghost: null,
    });
    // try haptic
    if (navigator.vibrate) try { navigator.vibrate(8); } catch(e){}
  };

  const computeGhost = (clientX, clientY) => {
    // Determine which bucket the pointer is inside (or nearest)
    const refs = dragRefs.current;
    const diameter = refs.diameter;
    let target = null;
    for (const [bid, info] of Object.entries(trackRefs.current)) {
      const r = info.el.getBoundingClientRect();
      if (clientY >= r.top - 30 && clientY <= r.bottom + 30) {
        target = { bid, info, rect: r };
        break;
      }
    }
    if (!target) {
      // pick closest by vertical distance
      let best = null, bestD = Infinity;
      for (const [bid, info] of Object.entries(trackRefs.current)) {
        const r = info.el.getBoundingClientRect();
        const cy = (r.top + r.bottom) / 2;
        const d = Math.abs(clientY - cy);
        if (d < bestD) { bestD = d; best = { bid, info, rect: r }; }
      }
      target = best;
    }
    if (!target) return null;
    const { info, rect, bid } = target;
    const localX = clientX - rect.left;
    // Drag clone is centered on the finger, so bubble's LEFT edge is at finger - diameter/2.
    // Snap from LEFT edge of bubble.
    const leftEdgeX = Math.max(0, localX - diameter/2);
    const startMinUnsnapped = info.startMin + leftEdgeX / info.ppm;
    let startMin = snap15(startMinUnsnapped);
    // Clamp so bubble doesn't extend past bucket end
    const maxStart = info.endMin - refs.instance.duration;
    if (maxStart < info.startMin) startMin = info.startMin;
    else startMin = Math.max(info.startMin, Math.min(maxStart, startMin));

    // Determine which row by center y of bubble
    // Tentatively place at center vertically, then resolve overlaps later (display only)
    const ghostX = (startMin - info.startMin) * info.ppm + diameter/2;

    // Compute placement using existing tasks minus this one
    const others = day.tasks.filter(x => x.id !== refs.instance.id && x.startMin >= info.startMin && x.startMin < info.endMin);
    const tentative = { ...refs.instance, startMin };
    const sim = layoutBucket([...others, tentative], info.ppm, tentative.id);
    const place = sim.placements.get(tentative.id);
    const trackHeight = Math.max(70, sim.totalH + 16);
    let bottomPad = 8;
    let bandBottom = trackHeight - bottomPad;
    for (let i = 0; i < place.row; i++) bandBottom -= sim.rowHeights[i];
    const y = (t.alignment || 'bottom') === 'bottom'
      ? bandBottom - diameter/2
      : bandBottom - sim.rowHeights[place.row]/2;

    return { bucketId: bid, x: ghostX, y, d: diameter, startMin, durationMin: refs.instance.duration };
  };

  const isOverTrash = (x, y) => {
    if (!trashRef.current) return false;
    const r = trashRef.current.getBoundingClientRect();
    return x >= r.left - 12 && x <= r.right + 12 && y >= r.top - 12 && y <= r.bottom + 12;
  };

  const updateDrag = (x, y) => {
    const overTrash = isOverTrash(x, y);
    const ghost = overTrash ? null : computeGhost(x, y);
    setDrag(d => d ? { ...d, px: x, py: y, ghost, overTrash } : null);
  };

  const commitDrag = (x, y) => {
    const refs0 = dragRefs.current;
    if (isOverTrash(x, y)) {
      const id = refs0.instance.id;
      const name = refs0.lib?.name || 'Task';
      setDay(d => ({ ...d, tasks: d.tasks.filter(o => o.id !== id) }));
      setDrag(null);
      showToast(`Đã xóa “${name}”`);
      if (navigator.vibrate) try { navigator.vibrate(12); } catch(e){}
      return;
    }
    const ghost = computeGhost(x, y);
    if (!ghost) { setDrag(null); return; }
    const refs = dragRefs.current;
    const newStart = ghost.startMin;

    // Detect overlap with task in same row → swap targets
    // Simpler heuristic: if there's an existing task whose [start, start+dur) intersects new [newStart, newStart+dur)
    // and they would land in same row in new layout, swap their startMin (B → A's old slot).
    const movedId = refs.instance.id;
    const oldStart = refs.instance.startMin;
    const dur = refs.instance.duration;

    setDay(d => {
      // find tasks intersecting moved range, excluding self
      const targets = d.tasks.filter(o =>
        o.id !== movedId &&
        !(newStart + dur <= o.startMin || o.startMin + o.duration <= newStart)
      );
      let next = d.tasks.map(o => o.id === movedId ? { ...o, startMin: newStart } : o);
      if (targets.length > 0) {
        // Pick the largest-overlap target as swap partner
        const partner = targets.reduce((best, o) => {
          const ov = Math.min(newStart + dur, o.startMin + o.duration) - Math.max(newStart, o.startMin);
          return (!best || ov > best.ov) ? { o, ov } : best;
        }, null).o;
        // Try swap: partner gets old start (snapped), but only if it fits within day
        const swappedStart = oldStart;
        next = next.map(o => o.id === partner.id ? { ...o, startMin: swappedStart } : o);
      }
      return { ...d, tasks: next };
    });
    setDrag(null);
  };

  const openEditFor = (instance) => {
    setModal({ kind: 'edit', instance });
  };

  // ─────── Memo & top bar ───────
  const totalBooked = day.tasks.reduce((s, t) => s + t.duration, 0);
  const today = new Date();

  // Compute continuation: any task that crosses 24:00 → continuation in morning.
  // For now, support tasks with startMin < 24*60 and startMin + duration > 24*60 (none in seed)
  const overflow = day.tasks
    .map(t => {
      if (t.startMin + t.duration > 24*60) {
        return { ...t, remainingMin: t.startMin + t.duration - 24*60 };
      }
      return null;
    })
    .filter(Boolean)[0];

  return (
    <div className={`app ${drag ? 'is-dragging' : ''}`}>
      <div className="scroll" ref={scrollRef}>
        <div className="topbar">
          <div className="date">
            <div>
              <div className="day-week">Sat · Doyōbi</div>
              <div className="day-num" style={{display:'flex', alignItems:'baseline', gap: 8}}>
                09<span className="day-month">May 2026</span>
              </div>
            </div>
          </div>
          <div className="actions">
            <button className="icon-btn" onClick={()=>setModal({kind:'settings'})} aria-label="settings">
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

        <DailyMemo
          memo={day.memo}
          onSetMood={setMood}
          onSetText={setMemoText}
        />

        <div style={{ textAlign:'center', color:'var(--ink-4)', fontFamily:'var(--serif)',
          fontStyle:'italic', fontSize: 11, padding: '8px 0 24px', letterSpacing: '.1em' }}>
          {fmtDuration(totalBooked)} · {day.tasks.length} bubbles
        </div>
      </div>

      {/* Drag trash zone */}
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
            position:'static',
            transform: 'none',
            width:'100%', height:'100%',
            background: `radial-gradient(circle at 32% 30%, ${drag.cat.c1} 0%, ${drag.cat.c2} 78%, oklch(28% 0.04 60) 100%)`,
            border:'.5px solid oklch(96% 0.02 80 / 0.18)',
            boxShadow:`inset 0 1px 0 oklch(96% 0.02 80 / .25), 0 12px 32px rgba(0,0,0,.6)`,
          }}>
            {drag.diameter >= 28 && (
              <div className="b-icon" style={{ fontSize: Math.min(20, drag.diameter*0.32) }}>
                {drag.libTask.icon}
              </div>
            )}
            {drag.diameter >= 64 && (
              <div className="b-label" style={{ fontSize: Math.min(13, Math.max(10, drag.diameter*0.13)) }}>
                {drag.libTask.name}
              </div>
            )}
            {drag.ghost && (
              <div style={{ position:'absolute', bottom: -22, left: '50%', transform: 'translateX(-50%)',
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
            // bounce back to compose with the new task pre-selected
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

// Mount inside iOS frame
function Mount() {
  return (
    <div className="stage">
      <IOSDevice dark>
        <App />
      </IOSDevice>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<Mount />);
