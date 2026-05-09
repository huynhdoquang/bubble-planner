// screens.jsx — Compose (single-screen add), Create lib task, Edit, Settings, DailyMemo

const { useState: uS_s, useEffect: uE_s, useRef: uR_s } = React;

// ─────────────── Sheet shell ───────────────
function Sheet({ title, sub, onClose, children, full }) {
  return (
    <div className="sheet-scrim" onClick={onClose}>
      <div className={`sheet ${full ? 'full' : ''}`} onClick={(e)=>e.stopPropagation()}>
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

// ─────────────── Compose (single screen: pick + duration + start) ───────────────
function ComposeTaskSheet({ bucketId, library, suggestedStart, preselectId, onClose, onAdd, onCreateLib }) {
  const bucket = BUCKETS.find(b => b.id === bucketId);
  const [filter, setFilter] = uS_s('all');
  const [picked, setPicked] = uS_s(preselectId || null);
  const [duration, setDuration] = uS_s(45);
  const [startMin, setStartMin] = uS_s(suggestedStart);

  const filtered = filter === 'all' ? library : library.filter(t => t.categoryId === filter);
  const pickedLib = picked ? library.find(l => l.id === picked) : null;
  const cat = pickedLib ? CAT_BY_ID[pickedLib.categoryId] : null;

  const DURATIONS = [15, 30, 45, 60, 90, 120];

  return (
    <Sheet title={`Thêm vào ${bucket.name}`} sub={`NEW · ${bucket.ja}`} onClose={onClose} full>
      <div className="sheet-body" style={{ paddingBottom: 8 }}>

        {/* Preview */}
        <div style={{
          display:'flex', alignItems:'center', gap: 14,
          padding: '4px 0 14px',
        }}>
          <div style={{
            width: 64, height: 64, borderRadius: '50%', flex:'none',
            background: pickedLib
              ? `radial-gradient(circle at 32% 30%, ${cat.c1} 0%, ${cat.c2} 78%, oklch(28% 0.04 60) 100%)`
              : 'transparent',
            border: pickedLib
              ? '.5px solid oklch(96% 0.02 80 / 0.18)'
              : '.5px dashed var(--line-2)',
            boxShadow: pickedLib ? 'inset 0 1px 0 oklch(96% 0.02 80 / .25), 0 6px 16px rgba(0,0,0,.4)' : 'none',
            display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center',
            color:'oklch(98% 0.01 80)', fontFamily:'var(--serif)',
          }}>
            {pickedLib ? (
              <>
                <div style={{ fontSize: 22 }}>{pickedLib.icon}</div>
                <div style={{ fontSize: 9, marginTop: 2, fontFamily:'var(--mono)' }}>{fmtDuration(duration)}</div>
              </>
            ) : <span style={{ color: 'var(--ink-4)', fontSize: 20 }}>?</span>}
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontFamily:'var(--serif)', fontSize: 17, color:'var(--ink-1)', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>
              {pickedLib ? pickedLib.name : 'Chọn task'}
            </div>
            <div style={{ fontFamily:'var(--mono)', fontSize: 12, color:'var(--ink-3)', marginTop: 4, fontVariantNumeric:'tabular-nums' }}>
              {fmtTime(startMin)} – {fmtTime(startMin + duration)}
              <span style={{ color:'var(--ink-4)', marginLeft: 8 }}>· {fmtDuration(duration)}</span>
            </div>
          </div>
        </div>

        {/* Task picker */}
        <div style={{ fontSize: 10.5, color:'var(--ink-3)', letterSpacing: '.14em', textTransform:'uppercase', margin:'4px 2px 8px' }}>
          Task
        </div>
        <div style={{ display:'flex', gap: 6, overflowX:'auto', paddingBottom: 8, marginBottom: 4 }} className="cat-tabs-inline">
          <button className={`cat-tab ${filter==='all'?'active':''}`} onClick={()=>setFilter('all')}>
            <span style={{fontFamily:'var(--serif)'}}>All</span>
          </button>
          {CATEGORIES.map(c => (
            <button key={c.id} className={`cat-tab ${filter===c.id?'active':''}`} onClick={()=>setFilter(c.id)}>
              <span className="dot" style={{ background: c.c1 }}></span>
              <span>{c.name}</span>
            </button>
          ))}
        </div>
        <div style={{
          display:'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(76px, 1fr))',
          gap: 8, paddingBottom: 12,
        }}>
          {filtered.map(t => {
            const c = CAT_BY_ID[t.categoryId];
            const isOn = picked === t.id;
            return (
              <button key={t.id} onClick={()=>setPicked(t.id)}
                style={{
                  display:'flex', flexDirection:'column', alignItems:'center', gap: 6,
                  padding: '10px 4px',
                  background: isOn ? 'var(--bg-3)' : 'var(--bg-2)',
                  border: `.5px solid ${isOn ? 'var(--gold)' : 'var(--line-1)'}`,
                  borderRadius: 12, transition: 'all .15s',
                }}>
                <span style={{
                  width: 30, height: 30, borderRadius:'50%',
                  background: `radial-gradient(circle at 32% 30%, ${c.c1}, ${c.c2})`,
                  display:'flex', alignItems:'center', justifyContent:'center',
                  fontFamily:'var(--serif)', fontSize: 14, color:'oklch(98% 0.01 80)',
                  boxShadow:'inset 0 1px 0 oklch(96% 0.02 80 / .25)',
                }}>{t.icon}</span>
                <span style={{ fontFamily:'var(--serif)', fontSize: 11, color:'var(--ink-2)',
                  whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', maxWidth:'100%' }}>
                  {t.name}
                </span>
              </button>
            );
          })}
          <button onClick={onCreateLib} style={{
            display:'flex', flexDirection:'column', alignItems:'center', gap: 6,
            padding: '10px 4px',
            background: 'transparent',
            border: '.5px dashed var(--line-2)',
            borderRadius: 12, color: 'var(--ink-3)',
            fontFamily:'var(--serif)',
          }}>
            <span style={{ fontSize: 18, lineHeight: '30px' }}>＋</span>
            <span style={{ fontSize: 11 }}>Tạo mới</span>
          </button>
        </div>

        {/* Duration */}
        <div style={{ fontSize: 10.5, color:'var(--ink-3)', letterSpacing: '.14em', textTransform:'uppercase', margin:'14px 2px 8px' }}>
          Thời lượng
        </div>
        <div className="dur-chips">
          {DURATIONS.map(d => (
            <button key={d} className={`chip ${duration===d?'active':''}`} onClick={()=>setDuration(d)}>
              {fmtDuration(d)}
            </button>
          ))}
        </div>

        {/* Start time */}
        <div style={{ fontSize: 10.5, color:'var(--ink-3)', letterSpacing: '.14em', textTransform:'uppercase', margin:'18px 2px 8px' }}>
          Bắt đầu
        </div>
        <TimeStepper value={startMin} onChange={setStartMin}
          minBound={bucket.startHour*60} maxBound={bucket.endHour*60 - 15} />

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

// ─────────────── Create-task form ───────────────
function CreateTaskSheet({ onClose, onSave }) {
  const [name, setName] = uS_s('');
  const [icon, setIcon] = uS_s('◯');
  const [catId, setCatId] = uS_s('work');
  const ICONS = ['◯','✦','◇','✉','☱','➶','☯','◍','冊','筆','☏','盃','☾','➴','✎','♪','◐','☘'];

  return (
    <Sheet title="Tạo task" sub="NEW TASK" onClose={onClose}>
      <div className="sheet-body">
        <div className="field">
          <label>Tên</label>
          <input value={name} onChange={(e)=>setName(e.target.value)} placeholder="Vd. Đi cà phê" />
        </div>
        <div className="field">
          <label>Icon</label>
          <div className="dur-chips">
            {ICONS.map(i => (
              <button key={i} className={`chip ${icon===i?'active':''}`} onClick={()=>setIcon(i)}
                style={{ width: 38, height: 38, padding: 0, fontSize: 16, fontFamily: 'var(--serif)' }}>
                {i}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <label>Category</label>
          <div className="dur-chips">
            {CATEGORIES.map(c => (
              <button key={c.id} className={`chip ${catId===c.id?'active':''}`} onClick={()=>setCatId(c.id)}>
                <span style={{ display:'inline-block', width:7, height:7, borderRadius:'50%',
                  background: c.c1, marginRight: 6, verticalAlign: 'middle' }}/>
                {c.name}
              </button>
            ))}
          </div>
        </div>
        <div className="btn-bar">
          <button className="btn btn-ghost" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" disabled={!name.trim()}
            style={{ opacity: name.trim() ? 1 : 0.4 }}
            onClick={() => onSave({ id: 't_'+newId(), name: name.trim(), icon, categoryId: catId })}>
            Lưu
          </button>
        </div>
      </div>
    </Sheet>
  );
}

// ─────────────── Edit existing task instance ───────────────
function EditTaskSheet({ instance, lib, onClose, onUpdate, onDelete }) {
  const cat = CAT_BY_ID[lib.categoryId];
  const [duration, setDuration] = uS_s(instance.duration);
  const [startMin, setStartMin] = uS_s(instance.startMin);
  const DURATIONS = [15, 30, 45, 60, 75, 90, 120];

  return (
    <Sheet title={lib.name} sub={`EDIT · ${cat.name.toUpperCase()}`} onClose={onClose}>
      <div className="sheet-body">
        <div style={{ display:'flex', justifyContent:'center', padding:'8px 0 16px' }}>
          <div style={{
            width: 72, height: 72, borderRadius: '50%',
            background: `radial-gradient(circle at 32% 30%, ${cat.c1} 0%, ${cat.c2} 78%, oklch(28% 0.04 60) 100%)`,
            display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center',
            color:'oklch(98% 0.01 80)', fontFamily:'var(--serif)',
            boxShadow:'inset 0 1px 0 oklch(96% 0.02 80 / .25), 0 8px 22px rgba(0,0,0,.4)',
          }}>
            <div style={{ fontSize: 22 }}>{lib.icon}</div>
            <div style={{ fontSize: 10, marginTop: 3, fontFamily:'var(--mono)' }}>{fmtDuration(duration)}</div>
          </div>
        </div>
        <div className="field">
          <label>Thời lượng</label>
          <div className="dur-chips">
            {DURATIONS.map(d => (
              <button key={d} className={`chip ${duration===d?'active':''}`} onClick={()=>setDuration(d)}>
                {fmtDuration(d)}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <label>Bắt đầu</label>
          <TimeStepper value={startMin} onChange={setStartMin} />
        </div>
        <div className="btn-bar">
          <button className="btn btn-danger" onClick={onDelete}>
            <span style={{ display:'inline-flex', alignItems:'center', gap: 6 }}>
              <svg width="14" height="14" viewBox="0 0 14 14" style={{ marginTop: -1 }}>
                <path d="M3 4h8M5.5 4V2.5h3V4M4 4l.6 7.5h4.8L10 4" stroke="currentColor" strokeWidth="1.2" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              Xóa
            </span>
          </button>
          <button className="btn btn-primary"
            onClick={() => onUpdate({ ...instance, duration, startMin })}>Lưu</button>
        </div>
      </div>
    </Sheet>
  );
}

// ─────────────── Time stepper (15-min snap) ───────────────
function TimeStepper({ value, onChange, minBound = 0, maxBound = 24*60-15 }) {
  const dec = () => onChange(Math.max(minBound, snap15(value - 15)));
  const inc = () => onChange(Math.min(maxBound, snap15(value + 15)));
  return (
    <div style={{ display:'flex', alignItems:'center', gap: 12, justifyContent:'space-between',
      background: 'var(--bg-2)', border: '.5px solid var(--line-1)', borderRadius: 12, padding: '8px 12px' }}>
      <button className="icon-btn" onClick={dec} style={{ width: 32, height: 32, fontSize: 18 }}>−</button>
      <div style={{
        flex: 1, textAlign: 'center', fontFamily:'var(--mono)', fontSize: 22,
        color: 'var(--ink-1)', fontVariantNumeric: 'tabular-nums', letterSpacing: '.04em',
      }}>{fmtTime(value)}</div>
      <button className="icon-btn" onClick={inc} style={{ width: 32, height: 32, fontSize: 18 }}>+</button>
    </div>
  );
}

// ─────────────── Settings ───────────────
function SettingsSheet({ tweaks, setTweak, onClose, onReset }) {
  return (
    <Sheet title="Cài đặt" sub="SETTINGS" onClose={onClose} full>
      <div className="sheet-body">
        <div style={{ fontFamily:'var(--serif)', fontSize: 12, color:'var(--ink-3)',
          letterSpacing: '.14em', textTransform: 'uppercase', margin: '6px 4px 8px' }}>Hiển thị</div>
        <div className="settings-group">
          <div className="settings-row">
            <div>
              <div className="lbl">Hình dạng bubble</div>
              <div className="sub">Tròn / squircle / chữ nhật</div>
            </div>
            <div style={{ display:'flex', gap: 4 }}>
              {['circle','squircle','rect'].map(s => (
                <button key={s} className={`chip ${tweaks.shape===s?'active':''}`}
                  onClick={()=>setTweak('shape', s)} style={{ padding: '6px 10px' }}>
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
            <div style={{ display:'flex', gap: 4 }}>
              {[['bottom','dưới'],['center','giữa']].map(([a,label]) => (
                <button key={a} className={`chip ${(tweaks.alignment||'bottom')===a?'active':''}`}
                  onClick={()=>setTweak('alignment', a)} style={{ padding:'6px 10px' }}>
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
          <div style={{ padding:'4px 16px 14px' }}>
            <input type="range" min="0.7" max="1.6" step="0.05" value={tweaks.ppm}
              onChange={(e)=>setTweak('ppm', parseFloat(e.target.value))}
              style={{ width:'100%' }} />
          </div>
          <div className="settings-row">
            <div>
              <div className="lbl">Hiện trục giờ</div>
              <div className="sub">Số giờ ngang trên mỗi mốc</div>
            </div>
            <Toggle on={tweaks.showAxis} onChange={(v)=>setTweak('showAxis', v)} />
          </div>
          <div className="settings-row">
            <div>
              <div className="lbl">Hiện tên task</div>
              <div className="sub">Trong bubble đủ lớn</div>
            </div>
            <Toggle on={tweaks.showLabel} onChange={(v)=>setTweak('showLabel', v)} />
          </div>
        </div>

        <div style={{ fontFamily:'var(--serif)', fontSize: 12, color:'var(--ink-3)',
          letterSpacing: '.14em', textTransform: 'uppercase', margin: '14px 4px 8px' }}>Categories</div>
        <div className="settings-group">
          {CATEGORIES.map(c => (
            <div key={c.id} className="settings-row">
              <div style={{ display:'flex', alignItems:'center', gap: 12 }}>
                <span style={{ width: 22, height: 22, borderRadius:'50%',
                  background: `radial-gradient(circle at 32% 30%, ${c.c1}, ${c.c2})`,
                  border:'.5px solid oklch(96% 0.02 80 / 0.18)' }}/>
                <div>
                  <div className="lbl">{c.name}</div>
                  <div className="sub">{c.ja}</div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div style={{ fontFamily:'var(--serif)', fontSize: 12, color:'var(--ink-3)',
          letterSpacing: '.14em', textTransform: 'uppercase', margin: '14px 4px 8px' }}>Dữ liệu</div>
        <div className="settings-group">
          <button className="settings-row" style={{ width:'100%', textAlign:'left' }} onClick={onReset}>
            <div>
              <div className="lbl">Khôi phục dữ liệu mẫu</div>
              <div className="sub">Reset về ngày demo</div>
            </div>
            <div className="val">↺</div>
          </button>
        </div>

        <div style={{ textAlign:'center', color:'var(--ink-4)', fontFamily:'var(--serif)',
          fontStyle:'italic', fontSize: 12, padding: '16px 0 8px' }}>
          ぶくぶく · v3
        </div>
      </div>
    </Sheet>
  );
}

function Toggle({ on, onChange }) {
  return (
    <button onClick={()=>onChange(!on)} style={{
      width: 44, height: 26, borderRadius: 999,
      background: on ? 'var(--gold)' : 'var(--bg-4)',
      border: '.5px solid var(--line-1)',
      position:'relative', transition:'background .15s',
    }}>
      <span style={{
        position:'absolute', top: 2, left: on ? 20 : 2,
        width: 20, height: 20, borderRadius:'50%',
        background:'var(--ink-1)',
        transition:'left .18s',
        boxShadow:'0 1px 3px rgba(0,0,0,.3)',
      }}/>
    </button>
  );
}

// ─────────────── DailyMemo (one emoji + note) ───────────────
//
// 一日一筆 — minimalist Japanese diary line.
// Single emoji as the day's "stamp", a single line/textarea for the note.
function DailyMemo({ memo, onSetMood, onSetText }) {
  const [pickerOpen, setPickerOpen] = uS_s(false);
  // Curated, restrained set — natural elements + small moods, in the washi spirit.
  const EMOJIS = [
    '🌱','🌸','🍵','🍶','☔','🌙','⛅','🔥',
    '🍂','❄️','☕','🪷','🕊️','◯','✦','☯',
  ];
  const today = memo.mood;

  return (
    <div className="memo daily-memo">
      <div className="memo-row">
        <button
          className="memo-stamp"
          onClick={() => setPickerOpen(v => !v)}
          aria-label="Chọn emoji ngày"
        >
          {today ? (
            <span className="stamp-glyph">{today}</span>
          ) : (
            <span className="stamp-empty">＋</span>
          )}
        </button>
        <div className="memo-meta">
          <div className="memo-kicker">一日一筆 · NHẬT KÝ</div>
          <div className="memo-date">{today ? 'Cảm xúc đã ghi' : 'Chọn 1 emoji cho ngày'}</div>
        </div>
      </div>
      {pickerOpen && (
        <div className="emoji-picker">
          {EMOJIS.map(e => (
            <button key={e}
              className={`emoji-cell ${today===e ? 'sel':''}`}
              onClick={() => { onSetMood(e); setPickerOpen(false); }}>
              {e}
            </button>
          ))}
          {today && (
            <button className="emoji-cell clear" onClick={() => { onSetMood(''); setPickerOpen(false); }}>
              ✕
            </button>
          )}
        </div>
      )}
      <textarea
        value={memo.text}
        onChange={(e)=>onSetText(e.target.value)}
        placeholder="一日を綴る — vài dòng cho hôm nay..."
        rows={3}
      />
    </div>
  );
}

Object.assign(window, {
  Sheet,
  ComposeTaskSheet, CreateTaskSheet, EditTaskSheet,
  SettingsSheet, Toggle,
  TimeStepper, DailyMemo,
});
