import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {DarkStage} from '../components/Stage';
import {Explainer, popSpring, SceneHeader} from '../components/ui';
import {C, EASE_IN_OUT, fraunces, heebo, tween} from '../theme';

const Icon: React.FC<{kind: string; color: string}> = ({kind, color}) => {
	const p = {fill: 'none', stroke: color, strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const};
	return (
		<svg viewBox="0 0 40 40" width={46} height={46}>
			{kind === 'search' && (
				<>
					<circle cx="17" cy="17" r="10" {...p} />
					<path d="M25 25 L33 33" {...p} />
				</>
			)}
			{kind === 'filter' && <path d="M7 9 H33 L23 21 V31 L17 34 V21 Z" {...p} />}
			{kind === 'spark' && <path d="M20 5 C21 14 26 19 35 20 C26 21 21 26 20 35 C19 26 14 21 5 20 C14 19 19 14 20 5 Z" {...p} />}
			{kind === 'calc' && (
				<>
					<rect x="8" y="6" width="24" height="28" rx="4" {...p} />
					<path d="M13 13 H27 M14 21 H16 M19 21 H21 M24 21 H26 M14 27 H16 M19 27 H21 M24 27 H26" {...p} />
				</>
			)}
			{kind === 'db' && (
				<>
					<ellipse cx="20" cy="10" rx="12" ry="4.5" {...p} />
					<path d="M8 10 V30 C8 33 32 33 32 30 V10 M8 20 C8 23 32 23 32 20" {...p} />
				</>
			)}
		</svg>
	);
};

// Real run of 7 Dec 2026 (submission/הסבר-Career-Compass.md): 10 received, 1 without apply link, 5 senior, 4 saved and analysed.
const NODES = [
	{tool: 'JSearch', role: 'איסוף משרות', detail: 'שאילתה אחת ביום · ישראל', icon: 'search', stat: '10 משרות התקבלו'},
	{tool: 'n8n', role: 'סינון', detail: 'רעננות · בכירות · קישור · כפילות', icon: 'filter', stat: '6 נדחו · 4 עברו'},
	{tool: 'Gemini', role: 'ניתוח מובנה', detail: 'כישורים · ניסיון · השכלה · ציטוט', icon: 'spark', stat: '4 נותחו'},
	{tool: 'n8n · Code', role: 'ציון דטרמיניסטי', detail: 'נוסחה קבועה, בלי מודל', icon: 'calc', stat: 'Cellebrite · 70'},
	{tool: 'Supabase', role: 'שמירה', detail: 'משרות · ניתוחים · ציונים · מסלול', icon: 'db', stat: '18 משרות · 26 ניתוחים'},
];
const X = [1560, 1250, 940, 630, 320]; // right → left (RTL reading order)
const Y = 560;
const T0 = 70;
const STEP = 58;

const EXPLAIN = [
	'מקור משרות מורשה. שאילתה אחת בכל בוקר, משרות בישראל מהחודש האחרון.',
	'משרה בלי קישור הגשה, עם כותרת בכירה, או כפולה — לא ממשיכה.',
	'מחלץ דרישות לפלט מובנה. כל דרישה צריכה ציטוט שמופיע במודעה.',
	'כישורים 70 · ניסיון 20 · השכלה 10. הקוד מחשב, לא המודל.',
	'כל משרה, ניתוח, ציון וגרסת פרופיל נשמרים. כלום לא נמחק.',
];

/** 21–35s — the engine: JSearch → n8n → Gemini → score → Supabase, orchestrated by n8n. */
export const Engine: React.FC = () => {
	const frame = useCurrentFrame();
	const {fps, durationInFrames} = useVideoConfig();
	const active = Math.min(4, Math.max(-1, Math.floor((frame - T0) / STEP)));
	const all = tween(frame, [T0 + STEP * 5, T0 + STEP * 5 + 20], [0, 1]);
	const tilt = tween(frame, [0, 60], [28, 14], EASE_IN_OUT) - all * 6;
	const frameIn = tween(frame, [6, 40], [0, 1]);

	// packet position along the path
	const pkt = tween(frame, [T0, T0 + STEP * 4], [0, 4], (t) => t);
	const seg = Math.min(3, Math.floor(pkt));
	const local = pkt - seg;
	const eased = EASE_IN_OUT(Math.min(1, local * 1.6));
	const px = X[seg] - 125 + (X[Math.min(4, seg + 1)] + 125 - (X[seg] - 125)) * eased;
	const pktO = Math.min(1, local / 0.08) * Math.max(0, Math.min(1, (0.66 - local) / 0.06));

	return (
		<AbsoluteFill>
			<DarkStage glowX={50} glowY={55} glow={1.1} grid={0.8} />
			<SceneHeader step="03" eyebrow="המנוע" title="מהמודעה לציון, בכל בוקר" accent={['לציון,']} size={60} />

			<AbsoluteFill style={{perspective: 1800}}>
				<div style={{position: 'absolute', inset: 0, transformStyle: 'preserve-3d', transform: `rotateX(${tilt}deg) translateY(${30 - all * 10}px)`}}>
					{/* n8n orchestration frame */}
					<div
						style={{
							position: 'absolute',
							left: 150,
							top: Y - 230,
							width: 1620,
							height: 470,
							borderRadius: 40,
							border: `1.5px dashed rgba(70,184,169,${0.45 * frameIn})`,
							background: `rgba(70,184,169,${0.04 * frameIn})`,
						}}
					>
						<div
							dir="rtl"
							style={{
								position: 'absolute',
								top: -24,
								right: 60,
								padding: '6px 22px',
								borderRadius: 99,
								background: C.primaryDeep,
								border: `1px solid ${C.accent}`,
								fontFamily: heebo,
								fontSize: 24,
								color: '#F1F1EC',
								opacity: frameIn,
								display: 'flex',
								gap: 12,
								alignItems: 'center',
							}}
						>
							<span dir="ltr" style={{fontFamily: fraunces, color: C.accent}}>n8n Cloud</span>
							<span>מתזמר את כל הזרימה · כל יום ב-08:00</span>
						</div>
					</div>

					{/* connectors */}
					<svg width={1920} height={1080} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
						{X.slice(0, 4).map((x, i) => {
							const done = tween(frame, [T0 + i * STEP + 10, T0 + i * STEP + 40], [0, 1]);
							return (
								<g key={i}>
									<line x1={x - 125} y1={Y} x2={X[i + 1] + 125} y2={Y} stroke="rgba(241,241,236,0.16)" strokeWidth={2} strokeDasharray="4 8" strokeDashoffset={-frame * 1.5} />
									<line x1={x - 125} y1={Y} x2={x - 125 - (x - 125 - X[i + 1] - 125) * done} y2={Y} stroke={C.accent} strokeWidth={3} />
								</g>
							);
						})}
					</svg>

					{/* nodes */}
					{NODES.map((n, i) => {
						const s = popSpring(frame, fps, 14 + i * 8);
						const on = active === i || all > 0;
						const lit = tween(frame, [T0 + i * STEP - 6, T0 + i * STEP + 8], [0, 1]);
						const statT = tween(frame, [T0 + i * STEP + 14, T0 + i * STEP + 30], [0, 1]);
						return (
							<div
								key={n.tool + i}
								style={{
									position: 'absolute',
									left: X[i] - 125,
									top: Y - 160,
									width: 250,
									opacity: s * (on || active < i ? 1 : 0.55),
									transform: `translateZ(${active === i ? 60 : 0}px) translateY(${(1 - s) * 60}px)`,
									display: 'flex',
									flexDirection: 'column',
									alignItems: 'center',
								}}
							>
								<div
									style={{
										width: 250,
										height: 250,
										borderRadius: 34,
										background: lit > 0.5 ? 'linear-gradient(160deg, #134047, #0B2629)' : 'rgba(14,43,47,0.85)',
										border: `1.5px solid ${lit > 0.5 ? C.accent : 'rgba(241,241,236,0.14)'}`,
										boxShadow: lit > 0.5 ? `0 0 ${50 * lit}px rgba(70,184,169,0.35), 0 40px 60px -20px rgba(0,0,0,0.6)` : '0 40px 60px -20px rgba(0,0,0,0.6)',
										display: 'flex',
										flexDirection: 'column',
										alignItems: 'center',
										justifyContent: 'center',
										gap: 10,
										fontFamily: heebo,
										color: '#F1F1EC',
										textAlign: 'center',
									}}
								>
									<div style={{width: 78, height: 78, borderRadius: 24, display: 'grid', placeItems: 'center', background: lit > 0.5 ? C.accent : 'rgba(241,241,236,0.07)'}}>
										<Icon kind={n.icon} color={lit > 0.5 ? C.primary : '#F1F1EC'} />
									</div>
									<div dir="ltr" style={{fontFamily: fraunces, fontSize: 30}}>{n.tool}</div>
									<div dir="rtl" style={{fontSize: 26, fontWeight: 700, color: lit > 0.5 ? C.accent : 'rgba(241,241,236,0.8)'}}>{n.role}</div>
								</div>
								<div dir="rtl" style={{marginTop: 18, fontFamily: heebo, fontSize: 20, color: 'rgba(241,241,236,0.6)', textAlign: 'center', width: 290}}>{n.detail}</div>
								<div
									dir="rtl"
									style={{
										marginTop: 12,
										padding: '8px 18px',
										borderRadius: 99,
										background: C.accentSoft,
										color: C.brand,
										fontFamily: heebo,
										fontWeight: 700,
										fontSize: 22,
										opacity: statT,
										scale: `${0.8 + statT * 0.2}`,
										whiteSpace: 'nowrap',
									}}
								>
									{n.stat}
								</div>
							</div>
						);
					})}

					{/* travelling job packet */}
					{frame > T0 - 5 && frame < T0 + STEP * 4 - 4 && (
						<div
							style={{
								position: 'absolute',
								left: px,
								top: Y,
								translate: '-50% -50%',
								transform: 'translateZ(120px)',
								width: 26,
								height: 26,
								borderRadius: 99,
								background: C.accent,
								boxShadow: `0 0 30px 10px rgba(70,184,169,0.55)`,
								opacity: pktO,
							}}
						/>
					)}
				</div>
			</AbsoluteFill>

			{/* Gemini output card: a real verified quote from the Cellebrite posting */}
			<div
				dir="ltr"
				style={{
					position: 'absolute',
					left: 600,
					top: 220,
					opacity: tween(frame, [T0 + STEP * 2 + 12, T0 + STEP * 2 + 26], [0, 1]) * tween(frame, [T0 + STEP * 3 + 20, T0 + STEP * 3 + 32], [1, 0]),
					padding: '16px 24px',
					borderRadius: 18,
					background: '#fff',
					fontFamily: fraunces,
					fontStyle: 'italic',
					fontSize: 24,
					color: C.primary,
					boxShadow: '0 30px 60px -20px rgba(0,0,0,0.6)',
					borderLeft: `4px solid ${C.accent}`,
				}}
			>
				“Suitable for entry-level candidates and recent graduates.”
				<div dir="rtl" style={{fontFamily: heebo, fontStyle: 'normal', fontSize: 18, color: C.brand, marginTop: 6, fontWeight: 700}}>✓ הציטוט נמצא במודעה</div>
			</div>

			{/* score formula card */}
			<div
				dir="rtl"
				style={{
					position: 'absolute',
					left: 360,
					top: 215,
					opacity: tween(frame, [T0 + STEP * 3 + 12, T0 + STEP * 3 + 26], [0, 1]) * tween(frame, [T0 + STEP * 4 + 20, T0 + STEP * 4 + 32], [1, 0]),
					padding: '16px 26px',
					borderRadius: 18,
					background: '#fff',
					fontFamily: heebo,
					fontSize: 26,
					color: C.primary,
					fontWeight: 700,
					boxShadow: '0 30px 60px -20px rgba(0,0,0,0.6)',
					display: 'flex',
					gap: 14,
					alignItems: 'center',
				}}
			>
				<span>כישורים 40/70</span>
				<span style={{color: C.muted}}>+</span>
				<span>ניסיון 20/20</span>
				<span style={{color: C.muted}}>+</span>
				<span>השכלה 10/10</span>
				<span style={{color: C.muted}}>=</span>
				<span style={{fontFamily: fraunces, fontSize: 36, color: C.brand}}>70</span>
			</div>

			{NODES.map((n, i) => (
				<Explainer key={i} tool={n.tool} text={EXPLAIN[i]} from={T0 + i * STEP + 4} to={i === 4 ? durationInFrames - 6 : T0 + (i + 1) * STEP + 2} />
			))}
		</AbsoluteFill>
	);
};
