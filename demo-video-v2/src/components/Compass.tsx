import React from 'react';
import {C} from '../theme';

const SIZE = 320;
const M = SIZE / 2;

type Props = {
	/** 0..1 — how much of the outer ring and ticks are drawn */
	draw: number;
	/** needle rotation in degrees (0 = north) */
	needle: number;
	/** 0..1 — opacity of the needle */
	needleIn: number;
	/** 0..1 — glow intensity around the needle tip */
	glow?: number;
	size: number;
	style?: React.CSSProperties;
	/** optional labels around the dial (skill stations, as in the dashboard dial) */
	stations?: {label: string; angle: number; active?: boolean; t: number}[];
};

/**
 * Faithful, animatable version of the dashboard's CompassDial
 * (dashboard/src/components/overview/compass-dial.jsx).
 */
export const Compass: React.FC<Props> = ({
	draw,
	needle,
	needleIn,
	glow = 0,
	size,
	style,
	stations = [],
}) => {
	const ticks = Array.from({length: 72}, (_, i) => i * 5);
	const circ = 2 * Math.PI * 150;
	return (
		<div style={{position: 'relative', width: size, height: size, ...style}}>
			<svg viewBox={`0 0 ${SIZE} ${SIZE}`} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
				<defs>
					<radialGradient id="cc-face" cx="50%" cy="45%" r="55%">
						<stop offset="0%" stopColor="#F1F1EC" stopOpacity={0.07} />
						<stop offset="100%" stopColor="#F1F1EC" stopOpacity={0} />
					</radialGradient>
					<radialGradient id="cc-glow" cx="50%" cy="50%" r="50%">
						<stop offset="0%" stopColor={C.accent} stopOpacity={0.55} />
						<stop offset="100%" stopColor={C.accent} stopOpacity={0} />
					</radialGradient>
				</defs>
				<circle cx={M} cy={M} r={150} fill="url(#cc-face)" opacity={draw} />
				<circle
					cx={M}
					cy={M}
					r={150}
					fill="none"
					stroke="#F1F1EC"
					strokeOpacity={0.22}
					strokeWidth={1}
					strokeDasharray={`${circ * draw} ${circ}`}
					transform={`rotate(-90 ${M} ${M})`}
				/>
				<circle cx={M} cy={M} r={112} fill="none" stroke="#F1F1EC" strokeOpacity={0.12 * draw} strokeWidth={1} />
				<circle
					cx={M}
					cy={M}
					r={64}
					fill="#F1F1EC"
					fillOpacity={0.04 * draw}
					stroke="#F1F1EC"
					strokeOpacity={0.12 * draw}
					strokeWidth={1}
				/>
				{ticks.map((deg, i) => {
					const visible = draw * 72 - i;
					if (visible <= 0) return null;
					const o = Math.min(1, visible / 6);
					const major = deg % 30 === 0;
					const r1 = major ? 134 : 142;
					const rad = (deg * Math.PI) / 180;
					return (
						<line
							key={deg}
							x1={M + r1 * Math.sin(rad)}
							y1={M - r1 * Math.cos(rad)}
							x2={M + 148 * Math.sin(rad)}
							y2={M - 148 * Math.cos(rad)}
							stroke={deg === 0 ? C.accent : '#F1F1EC'}
							strokeOpacity={(deg === 0 ? 1 : major ? 0.45 : 0.18) * o}
							strokeWidth={major ? 1.6 : 1}
						/>
					);
				})}
				{stations.map((s) => {
					const rad = (s.angle * Math.PI) / 180;
					return (
						<line
							key={s.label}
							x1={M + 70 * Math.sin(rad)}
							y1={M - 70 * Math.cos(rad)}
							x2={M + 108 * Math.sin(rad)}
							y2={M - 108 * Math.cos(rad)}
							stroke={s.active ? C.accent : '#F1F1EC'}
							strokeOpacity={(s.active ? 0.9 : 0.25) * s.t}
							strokeWidth={1}
							strokeDasharray="2 4"
						/>
					);
				})}
			</svg>

			{/* needle */}
			<svg
				viewBox={`0 0 ${SIZE} ${SIZE}`}
				style={{position: 'absolute', inset: 0, rotate: `${needle}deg`, opacity: needleIn, overflow: 'visible'}}
			>
				<circle cx={M} cy={M - 96} r={40} fill="url(#cc-glow)" opacity={glow} />
				<path d={`M${M} ${M - 104} L${M + 9} ${M} L${M} ${M + 8} L${M - 9} ${M} Z`} fill={C.accent} />
				<path d={`M${M} ${M - 104} L${M + 9} ${M} L${M} ${M + 2} Z`} fill="#000" fillOpacity={0.16} />
				<path d={`M${M} ${M + 78} L${M - 9} ${M} L${M} ${M - 8} L${M + 9} ${M} Z`} fill="#F1F1EC" fillOpacity={0.3} />
				<circle cx={M} cy={M} r={7} fill={C.primary} stroke="#F1F1EC" strokeOpacity={0.6} strokeWidth={1.5} />
			</svg>

			{stations.map((s) => {
				const rad = (s.angle * Math.PI) / 180;
				const x = 50 + 46 * Math.sin(rad);
				const y = 50 - 46 * Math.cos(rad);
				return (
					<div
						key={s.label}
						dir="ltr"
						style={{
							position: 'absolute',
							left: `${x}%`,
							top: `${y}%`,
							translate: '-50% -50%',
							scale: `${0.6 + 0.4 * s.t}`,
							opacity: s.t,
							padding: `${size * 0.018}px ${size * 0.04}px`,
							borderRadius: 999,
							border: `1px solid ${s.active ? C.accent : 'rgba(241,241,236,0.3)'}`,
							background: s.active ? C.accent : C.primary,
							color: s.active ? C.primary : 'rgba(241,241,236,0.85)',
							fontSize: size * 0.04,
							fontWeight: 500,
							whiteSpace: 'nowrap',
						}}
					>
						{s.label}
					</div>
				);
			})}
		</div>
	);
};

/** The small brand mark (dashboard/src/components/shared/brand.jsx). */
export const CompassMark: React.FC<{size: number; color?: string; needle?: number}> = ({
	size,
	color = '#F1F1EC',
	needle = 0,
}) => (
	<svg viewBox="0 0 40 40" width={size} height={size} style={{overflow: 'visible'}}>
		<circle cx="20" cy="20" r="18.5" fill="none" stroke={color} strokeOpacity="0.25" strokeWidth="1" />
		<circle cx="20" cy="20" r="14" fill="none" stroke={color} strokeOpacity="0.5" strokeWidth="1" strokeDasharray="0.6 3.1" />
		<g transform={`rotate(${needle} 20 20)`}>
			<path d="M20 4.5 L23.2 20 L20 22.5 L16.8 20 Z" fill={C.accent} />
			<path d="M20 35.5 L16.8 20 L20 17.5 L23.2 20 Z" fill={color} fillOpacity="0.55" />
		</g>
		<circle cx="20" cy="20" r="1.8" fill={color} />
	</svg>
);
