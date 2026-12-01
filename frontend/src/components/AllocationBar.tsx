import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

const HANDLE_SIZE = 32; // Keep in sync with the hit target in index.css.
const MIN_SEGMENT_WIDTH = 44;

interface AllocationBarProps {
  names: string[];
  units: number[] | null;
  total: number;
  digits: number;
  step?: number;
  colorFor: (index: number) => string;
  formatValue: (units: number) => string;
  onChange: (index: number, left: number, right: number) => void;
}

function placeDividers(units: number[], total: number, width: number) {
  const dividers: { x: number; lane: number }[] = [];
  const lanes: number[] = [];
  let position = 0;
  for (let index = 0; index < units.length - 1; index++) {
    position += units[index];
    const x = position / total * width;
    // Stagger handles when unequal or zero shares put their targets too close together.
    let lane = lanes.findIndex((last) => x - last >= HANDLE_SIZE + 4);
    if (lane === -1) lane = lanes.length;
    lanes[lane] = x;
    dividers.push({ x, lane });
  }
  return { dividers, height: lanes.length * HANDLE_SIZE };
}

export default function AllocationBar({ names, units, total, digits, step = 1, colorFor, formatValue, onChange }: AllocationBarProps) {
  const track = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const drag = useRef<{ pointer: number; x: number; left: number } | null>(null);
  const helpId = useId();

  useEffect(() => {
    if (!track.current || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(track.current);
    return () => observer.disconnect();
  }, []);

  const hasDividers = names.length > 1;
  const tooFewUnits = total < names.length;
  const crowded = tooFewUnits || width < names.length * MIN_SEGMENT_WIDTH;
  const available = units !== null && hasDividers && !crowded;
  const layout = available ? placeDividers(units, total, width) : null;
  const scale = 10 ** digits;
  const arrowStep = Math.max(1, Math.round(total / (100 * step)));

  return (
    <div className="mb-2">
      <div ref={track} className="split-chart" style={{ height: layout?.height }}>
        {units && layout && (
          <>
            <div className="split-chart-track" aria-hidden="true">
              {units.map((value, index) => (
                <div key={index} style={{ width: `${value / total * 100}%`, backgroundColor: colorFor(index) }} />
              ))}
            </div>
            {layout.dividers.map(({ x, lane }, index) => {
              const left = units[index];
              const pair = left + units[index + 1];
              const leftStep = left / step;
              const maxStep = Math.floor(pair / step);
              const move = (steps: number) => {
                // Keep any fractional remainder in the right share so the pair's total does not change.
                const next = Math.max(0, Math.min(maxStep, steps)) * step;
                if (next !== left) onChange(index, next, pair - next);
              };
              const onKeyDown = (event: KeyboardEvent) => {
                switch (event.key) {
                  case "ArrowLeft": case "ArrowDown": move(Math.ceil(leftStep) - arrowStep); break;
                  case "ArrowRight": case "ArrowUp": move(Math.floor(leftStep) + arrowStep); break;
                  case "PageDown": move(Math.ceil(leftStep) - 10 * arrowStep); break;
                  case "PageUp": move(Math.floor(leftStep) + 10 * arrowStep); break;
                  case "Home": move(0); break;
                  case "End": move(maxStep); break;
                  default: return;
                }
                event.preventDefault();
              };
              return (
                <div key={index} className="split-chart-divider" style={{ left: `${x}px` }}>
                  {lane > 0 && <div aria-hidden="true" className="split-chart-connector" style={{ height: lane * HANDLE_SIZE }} />}
                  <div role="slider" tabIndex={0} className="split-chart-handle" style={{ top: lane * HANDLE_SIZE }}
                    aria-label={`Adjust ${names[index]} and ${names[index + 1]}`} aria-describedby={helpId}
                    aria-valuemin={0} aria-valuemax={Math.max(left, maxStep * step) / scale} aria-valuenow={left / scale}
                    aria-valuetext={`${names[index]}: ${formatValue(left)}; ${names[index + 1]}: ${formatValue(pair - left)}`}
                    onKeyDown={onKeyDown}
                    onPointerDown={(event) => {
                      if (event.button !== 0 || drag.current) return;
                      event.currentTarget.setPointerCapture(event.pointerId);
                      event.currentTarget.focus({ preventScroll: true });
                      drag.current = { pointer: event.pointerId, x: event.clientX, left };
                    }}
                    onPointerMove={(event) => {
                      const start = drag.current;
                      if (start?.pointer === event.pointerId) {
                        const target = start.left + (event.clientX - start.x) / width * total;
                        move(Math.round(target / step));
                      }
                    }}
                    onLostPointerCapture={() => { drag.current = null; }}
                  >
                    <span aria-hidden="true" />
                  </div>
                </div>
              );
            })}
          </>
        )}
      </div>
      {available && <p id={helpId} className="small text-white-50 mb-0">Drag a divider or use the arrow keys to shift the two shares on either side.</p>}
      {units !== null && hasDividers && crowded && width > 0 && (
        <p className="small text-white-50 mb-0">
          {tooFewUnits ? "There are not enough whole units for sliders." : "There is not enough room for sliders."} Enter shares below.
        </p>
      )}
    </div>
  );
}
