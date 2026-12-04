import { useEffect, useMemo, useRef, useState } from 'react';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { zoom, zoomIdentity, type ZoomBehavior } from 'd3-zoom';
import { select } from 'd3-selection';
import { feature } from 'topojson-client';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import worldUrl from 'world-atlas/countries-50m.json?url';
import type { Result } from '../lib/types';
import { categoryOf } from '../lib/engine';
import { CATEGORY_LABEL, type Category } from '../lib/status';
import { countryName, featureToAlpha2 } from '../lib/countries';

interface Props {
  results: Map<string, Result>;
  focus: Category | null;
  minDays: number;
  selected: string | null;
  onSelect: (code: string) => void;
  onCountries: (codes: string[]) => void;
}

type Shape = { code?: string; name: string; d: string };
const W = 960, H = 500;
/** Categories where you can go without applying for a visa first. */
const EASY = new Set<Category>(['own', 'residence', 'visa-free', 'permit', 'voa', 'eta']);

export function WorldMap({ results, focus, minDays, selected, onSelect, onCountries }: Props) {
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [tip, setTip] = useState<{ x: number; y: number; code?: string; name: string } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const gRef = useRef<SVGGElement>(null);
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown>>();

  useEffect(() => {
    fetch(worldUrl).then((r) => r.json()).then((topo) => {
      const fc = feature(topo, topo.objects.countries) as unknown as FeatureCollection<Geometry, { name: string }>;
      const features = fc.features.filter((f) => f.properties.name !== 'Antarctica');
      const projection = geoNaturalEarth1().fitExtent([[4, 4], [W - 4, H - 4]], { type: 'FeatureCollection', features } as FeatureCollection);
      const path = geoPath(projection);
      const list = features.map((f: Feature<Geometry, { name: string }>) => ({
        code: featureToAlpha2(f.id as string | undefined, f.properties.name),
        name: f.properties.name,
        d: path(f) ?? '',
      }));
      setShapes(list);
      onCountries([...new Set(list.map((s) => s.code).filter(Boolean) as string[])]);
    });
  }, [onCountries]);

  useEffect(() => {
    if (!svgRef.current || !gRef.current) return;
    const g = select(gRef.current);
    const z = zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 12])
      .translateExtent([[0, 0], [W, H]])
      .on('zoom', (e) => g.attr('transform', e.transform.toString()));
    select(svgRef.current).call(z);
    zoomRef.current = z;
  }, []);

  const classes = useMemo(() => {
    const m = new Map<string, Category>();
    for (const [code, r] of results) m.set(code, categoryOf(r.best));
    return m;
  }, [results]);

  const zoomBy = (k: number) => svgRef.current && zoomRef.current && select(svgRef.current).call(zoomRef.current.scaleBy, k);
  const reset = () => svgRef.current && zoomRef.current && select(svgRef.current).call(zoomRef.current.transform, zoomIdentity);

  const tipResult = tip?.code ? results.get(tip.code) : undefined;
  return (
    <div className="map-wrap" onMouseLeave={() => setTip(null)}>
      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="map" role="img" aria-label="World map coloured by entry requirement. Use the List tab for a text version.">
        <rect width={W} height={H} className="ocean" onClick={() => setTip(null)} />
        <g ref={gRef}>
          {shapes.map((s, i) => {
            const cat = s.code ? classes.get(s.code) ?? 'unknown' : 'unknown';
            const r = s.code ? results.get(s.code) : undefined;
            const tooShort = minDays > 0 && !(r && EASY.has(cat) && (r.best.days === undefined || r.best.days >= minDays));
            const dim = (focus && cat !== focus && !(focus === 'own' && cat === 'residence')) || tooShort;
            return (
              <path
                key={i}
                d={s.d}
                className={`country fill-${cat} ${dim ? 'dim' : ''} ${s.code && s.code === selected ? 'selected' : ''}`}
                onMouseMove={(e) => {
                  const box = svgRef.current!.getBoundingClientRect();
                  setTip({ x: e.clientX - box.left, y: e.clientY - box.top, code: s.code, name: s.code ? countryName(s.code) : s.name });
                }}
                onClick={() => s.code && onSelect(s.code)}
              />
            );
          })}
        </g>
      </svg>
      <div className="zoom-controls">
        <button aria-label="Zoom in" onClick={() => zoomBy(1.6)}>+</button>
        <button aria-label="Zoom out" onClick={() => zoomBy(1 / 1.6)}>−</button>
        <button aria-label="Reset zoom" onClick={reset}>⟲</button>
      </div>
      {tip && (
        <div className="tooltip" style={{ left: tip.x + 14, top: tip.y + 14 }}>
          <strong>{tip.name}</strong>
          {tipResult && (
            <div>
              {CATEGORY_LABEL[categoryOf(tipResult.best)]}
              {tipResult.best.days ? ` · ${tipResult.best.days} days` : ''}
              {tipResult.best.via.kind === 'permit' && tipResult.best.via.rule.confidence === 'uncertain' && ' · ⚠ check'}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
