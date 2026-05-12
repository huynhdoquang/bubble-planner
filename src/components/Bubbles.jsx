// Bubbles.jsx — bubble layout engine + Bubble component + Bucket timeline
//
// Layout: rows stack bottom-up. row 0 is the bottommost.
// A bubble goes in the lowest row where its [startMin, startMin+duration)
// doesn't overlap any existing task in that row.

import { useState, useRef, useEffect, useMemo } from 'react';
import { CAT_BY_ID, fmtDuration } from '../data.js';

// ── layout engine ──────────────────────────────────────────────
export function layoutBucket(tasks, ppm, movedId, bucketEndMin) {
  const others = movedId ? tasks.filter(t => t.id !== movedId) : tasks;
  const moved   = movedId ? tasks.find(t => t.id === movedId)  : null;
  const sorted  = [...others].sort((a, b) => a.startMin - b.startMin || b.duration - a.duration);

  const rows = [];
  const placements = new Map();

  const fixedH = Math.max(14, 120 * ppm);
  const place = (t) => {
    let row = 0;
    while (true) {
      const arr = rows[row] || [];
      const conflict = arr.some(other =>
        !(t.startMin + t.duration <= other.startMin || other.startMin + other.duration <= t.startMin)
      );
      if (!conflict) {
        if (!rows[row]) rows[row] = [];
        rows[row].push(t);
        // rawW drives height (full duration); visW is clipped at bucket end for display
        const rawW = Math.max(14, t.duration * ppm);
        const maxW = bucketEndMin != null
          ? Math.max(14, (bucketEndMin - t.startMin) * ppm)
          : Infinity;
        const visW = Math.min(rawW, maxW);
        const h    = Math.min(rawW, fixedH);  // height from full duration, not clipped width
        placements.set(t.id, { row, width: visW, height: h });
        return;
      }
      row++;
    }
  };

  for (const t of sorted) place(t);
  if (moved) place(moved);

  const fixedRowH = Math.max(14, 120 * ppm);
  const rowHeights = rows.map(() => fixedRowH);
  const totalH = rowHeights.reduce((a, b) => a + b, 0);
  return { placements, rowHeights, totalH, rows };
}

// ── Bubble ─────────────────────────────────────────────────────
function Bubble({ task, lib, cat, x, y, width, height, shape, showLabel, onPress, isDragging, isContinuation, isConflict }) {
  const isCapsule = width > height + 2;
  const minDim    = Math.min(width, height);

  let content;
  if (minDim < 28) {
    content = null;
  } else if (minDim < 56) {
    content = <div className="b-icon" style={{ fontSize: Math.min(20, minDim * 0.42) }}>{lib.icon}</div>;
  } else {
    content = (
      <>
        <div className="b-icon" style={{ fontSize: Math.min(22, height * 0.22), marginBottom: 2 }}>{lib.icon}</div>
        {showLabel && minDim >= 56 && (
          <div className="b-label" style={{ fontSize: Math.min(13, Math.max(10, height * 0.13)) }}>
            {lib.name}
          </div>
        )}
        {height >= 84 && <div className="b-time">{fmtDuration(task.duration)}</div>}
      </>
    );
  }

  const grad   = `radial-gradient(circle at 32% 30%, ${cat.c1} 0%, ${cat.c2} 78%, var(--bubble-deep) 100%)`;
  const border = '0.5px solid var(--bubble-rim)';
  const inset  = `inset 0 1px 0 var(--bubble-glow), inset 0 -10px 24px ${cat.c2}`;
  const shadow = `0 6px 16px oklch(15% 0.02 60 / .55), 0 1px 0 oklch(15% 0.02 60 / .6)`;

  // Capsule border-radius respects shape setting
  let borderRadius;
  if (isCapsule) {
    if (shape === 'rect')     borderRadius = 12;
    else if (shape === 'squircle') borderRadius = Math.round(height * 0.36);
    else                      borderRadius = height / 2;
  }

  return (
    <div
      className={`bubble ${isCapsule ? 'shape-capsule' : `shape-${shape}`} ${isDragging ? 'dragging-source' : ''} ${isContinuation ? 'continuation' : ''} ${isConflict ? 'is-conflict' : ''}`}
      style={{
        left: x, top: y, width, height,
        transform: 'translate(-50%, -50%)',
        borderRadius,
        background: grad, border,
        boxShadow: `${inset}, ${shadow}`,
      }}
      onPointerDown={onPress}
      data-id={task.id}
    >
      {content}
    </div>
  );
}

// ── Bucket (timeline) ──────────────────────────────────────────
export function Bucket({
  bucket, tasks, library, ppm, shape, showLabel, showAxis,
  alignment = 'bottom',
  onTaskTap, onDragStart, draggingId, ghost,
  registerTrackEl, continuationFor, onAddInBucket,
  nowMin, catById: catByIdProp,
}) {
  const catById   = catByIdProp || CAT_BY_ID;
  const startMin  = bucket.startHour * 60;
  const endMin    = bucket.endHour   * 60;
  const span      = endMin - startMin;
  const trackWidth = span * ppm;

  const trackRef = useRef(null);
  useEffect(() => {
    if (registerTrackEl) registerTrackEl(bucket.id, trackRef.current, { startMin, endMin, ppm });
  });

  const inBucket = tasks.filter(t => t.startMin >= startMin && t.startMin < endMin);
  const { placements, rowHeights, totalH } = useMemo(
    () => layoutBucket(inBucket, ppm, draggingId, endMin),
    [JSON.stringify(inBucket), ppm, draggingId, endMin]
  );

  const minsBooked  = inBucket.reduce((s, t) => s + Math.min(t.duration, endMin - t.startMin), 0);
  const bottomPad   = 8;
  const topPad      = 8;
  const trackHeight = Math.max(70, totalH + bottomPad + topPad);
  const ratio       = Math.min(1, minsBooked / span);

  const ghostBand = (ghost && ghost.bucketId === bucket.id)
    ? { top: ghost.bandTop, height: ghost.bandHeight }
    : null;

  const ticks = [];
  for (let h = bucket.startHour; h <= bucket.endHour; h++) {
    const x = (h - bucket.startHour) * 60 * ppm;
    ticks.push({ h, x, major: h % 2 === 0 });
  }

  // Current time indicator
  const nowDefined  = nowMin !== undefined;
  const bucketPast  = nowDefined && nowMin >= endMin;           // bucket fully elapsed
  const nowInRange  = nowDefined && nowMin >= startMin && nowMin < endMin;
  const nowX        = nowInRange ? (nowMin - startMin) * ppm : null;
  const elapsedW    = bucketPast ? trackWidth : nowX;           // width to fill (null = no fill)

  return (
    <section className="bucket">
      <div className="bucket-head">
        <div className="name">
          <span>{bucket.name}</span>
          <span className="ja">{bucket.ja}</span>
        </div>
        <div className="meter">
          <svg className="ring" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="9" fill="none" stroke="oklch(35% 0.014 55)" strokeWidth="2"/>
            <circle cx="12" cy="12" r="9" fill="none" stroke="var(--gold)" strokeWidth="2"
              strokeDasharray={`${2 * Math.PI * 9}`}
              strokeDashoffset={`${2 * Math.PI * 9 * (1 - ratio)}`}
              strokeLinecap="round" transform="rotate(-90 12 12)"/>
          </svg>
          <span>{fmtDuration(minsBooked)}<span style={{ opacity: .5 }}> / {span / 60}h</span></span>
          {onAddInBucket && (
            <button className="bucket-add" onClick={onAddInBucket} aria-label={`Thêm vào ${bucket.name}`}>
              <svg width="14" height="14" viewBox="0 0 14 14">
                <path d="M7 2v10M2 7h10" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
              </svg>
            </button>
          )}
        </div>
      </div>

      <div className="timeline" style={{ position: 'relative' }}>
        {showAxis && (
          <div className="axis" style={{ width: trackWidth }}>
            {/* Elapsed time fill (past buckets = full width; current = up to now) */}
            {elapsedW != null && (
              <div className="axis-elapsed" style={{ width: elapsedW }} />
            )}
            {ticks.map(({ h, x, major }) => (
              <span key={h} className={`tick ${major ? 'major' : ''}`} style={{ left: x }}>
                {h}
              </span>
            ))}
          </div>
        )}
        <div
          ref={trackRef}
          className="track"
          data-bucket-id={bucket.id}
          style={{
            width: trackWidth, height: trackHeight,
            '--hourPx': `${60 * ppm}px`,
          }}
        >
          {/* Elapsed tint on track */}
          {elapsedW != null && (
            <div className="track-elapsed" style={{ width: elapsedW }} />
          )}

          {/* Row band highlight during drag */}
          {ghostBand && (
            <div
              className="row-band"
              style={{ top: ghostBand.top, height: ghostBand.height }}
            />
          )}

          {inBucket.map(t => {
            const lib   = library.find(l => l.id === t.taskId);
            if (!lib) return null;
            const cat   = catById[lib.categoryId] || {};
            const place = placements.get(t.id);
            if (!place) return null;
            const cxLeft   = (t.startMin - startMin) * ppm;
            const x        = cxLeft + place.width / 2;
            let bandBottom = trackHeight - bottomPad;
            for (let i = 0; i < place.row; i++) bandBottom -= rowHeights[i];
            const y = alignment === 'bottom'
              ? bandBottom - place.height / 2
              : bandBottom - rowHeights[place.row] / 2;
            return (
              <Bubble
                key={t.id}
                task={t} lib={lib} cat={cat}
                x={x} y={y}
                width={place.width} height={place.height}
                shape={shape} showLabel={showLabel}
                isDragging={draggingId === t.id}
                isConflict={!!(ghost?.conflictIds?.has(t.id))}
                onPress={(e) => onDragStart(e, t, lib, cat, place.width, place.height)}
              />
            );
          })}

          {/* Overnight continuation */}
          {continuationFor && bucket.id === 'morning' && (() => {
            const c      = continuationFor;
            const lib    = library.find(l => l.id === c.taskId);
            if (!lib) return null;
            const cat    = catById[lib.categoryId] || {};
            const fixedH = Math.max(14, 120 * ppm);
            const bW     = Math.max(14, c.remainingMin * ppm);
            const bH     = Math.min(bW, fixedH);
            const x      = bW / 2;
            const y      = trackHeight - bottomPad - bH / 2;
            return (
              <Bubble
                key="cont"
                task={{ ...c, duration: c.remainingMin, startMin: bucket.startHour * 60 }}
                lib={lib} cat={cat}
                x={x} y={y} width={bW} height={bH}
                shape={shape} showLabel={false}
                isContinuation
                onPress={() => {}}
              />
            );
          })()}

          {/* Ghost drop indicator */}
          {ghost && ghost.bucketId === bucket.id && (() => {
            let br;
            if (ghost.isCapsule) {
              if (shape === 'rect')          br = 12;
              else if (shape === 'squircle') br = Math.round(ghost.h * 0.36);
              else                           br = ghost.h / 2;
            }
            return (
              <div
                className={`ghost ${ghost.isCapsule ? '' : `shape-${shape}`} ${ghost.overlaps ? 'is-overlap' : ''}`}
                style={{
                  left: ghost.x, top: ghost.y,
                  width: ghost.w, height: ghost.h,
                  transform: 'translate(-50%, -50%)',
                  borderRadius: ghost.isCapsule ? br : undefined,
                }}
              />
            );
          })()}

          {/* Current time "now" line */}
          {nowInRange && (
            <div className="now-line" style={{ left: nowX }} />
          )}
        </div>
      </div>
    </section>
  );
}
