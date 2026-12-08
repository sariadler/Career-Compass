import React from 'react';
import {AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {DarkStage} from '../components/Stage';
import {popSpring, SceneHeader, Window} from '../components/ui';
import {C, EASE_IN_OUT, fraunces, heebo, tween} from '../theme';

// Focus points in the real Job Discovery v5 canvas (01-job-discovery-canvas.png, 1655×747).
const IMG_W = 1655;
const IMG_H = 747;
const FOCUS = [
	{f: 0, x: 827, y: 373, s: 1, label: ''},
	{f: 40, x: 420, y: 270, s: 2.1, label: 'Fetch Jobs · JSearch'},
	{f: 85, x: 760, y: 290, s: 2.0, label: 'Freshness · Seniority · Deduplicate'},
	{f: 130, x: 1090, y: 320, s: 2.1, label: 'Analyze Job Fit · Gemini'},
	{f: 175, x: 1430, y: 330, s: 2.0, label: 'Score Personal Match → Supabase'},
	{f: 215, x: 827, y: 373, s: 1, label: ''},
];

const WORKFLOWS: [string, string][] = [
	['Job Discovery v5', 'איסוף, סינון, ניתוח וציון · כל יום'],
	['Weekly Learning', 'מסלול שבועי ודוח במייל · יום ראשון'],
	['Profile', 'חילוץ, אישור וחישוב מחדש'],
	['Dashboard Read', 'קריאה בלבד לממשק'],
	['Learning Preferences', 'שעות, התקדמות ושורת קורות חיים'],
];

/** 35–43s — the real n8n canvas, then the five published workflows. */
export const Workflows: React.FC = () => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const fs = FOCUS.map((k) => k.f);
	const opt = {extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const, easing: EASE_IN_OUT};
	const fx = interpolate(frame, fs, FOCUS.map((k) => k.x), opt);
	const fy = interpolate(frame, fs, FOCUS.map((k) => k.y), opt);
	const s = interpolate(frame, fs, FOCUS.map((k) => k.s), opt);
	const W = 1240;
	const H = (W / IMG_W) * IMG_H;
	const k = W / IMG_W;
	const enter = popSpring(frame, fps, 0);
	const listIn = tween(frame, [200, 230], [0, 1]);

	const idx = FOCUS.findIndex((p, i) => i > 0 && frame >= p.f - 8 && frame < (FOCUS[i + 1]?.f ?? 9999) - 8);
	const label = idx > 0 ? FOCUS[idx].label : '';
	const labelT = idx > 0 && label ? tween(frame, [FOCUS[idx].f - 4, FOCUS[idx].f + 8], [0, 1]) : 0;

	return (
		<AbsoluteFill>
			<DarkStage glowX={40} glow={1} grid={0.6} />
			<SceneHeader step="04" eyebrow="Workflows אמיתיים" title="פעילים ב-n8n, כל יום" accent={['n8n,']} size={60} />

			<AbsoluteFill style={{perspective: 2400}}>
				<div
					style={{
						position: 'absolute',
						left: 90,
						top: 280,
						transform: `translateY(${(1 - enter) * 100}px) rotateY(${14 - enter * 6 + listIn * 8}deg) rotateX(${6 - enter * 3}deg) translateX(${-listIn * 60}px) scale(${1 - listIn * 0.08})`,
						opacity: 1 - listIn * 0.35,
					}}
				>
					<Window width={W} height={H} label="n8n · Career Compass | Job Discovery v5">
						<div style={{position: 'absolute', inset: 0, background: '#F7F7F5'}}>
							<Img
								src={staticFile('shots/01-job-discovery-canvas.png')}
								style={{
									position: 'absolute',
									width: W,
									left: 0,
									top: 0,
									transformOrigin: '0 0',
									transform: `translate(${W / 2 - fx * k * s}px, ${H / 2 - fy * k * s}px) scale(${s})`,
								}}
							/>
						</div>
						{/* focus ring + label */}
						<div
							style={{
								position: 'absolute',
								left: W / 2,
								top: H / 2,
								translate: '-50% -50%',
								width: 300,
								height: 170,
								borderRadius: 28,
								border: `3px solid ${C.accent}`,
								boxShadow: `0 0 0 9999px rgba(8,27,30,${0.28 * labelT})`,
								opacity: labelT,
							}}
						/>
						<div
							dir="ltr"
							style={{
								position: 'absolute',
								left: W / 2,
								top: H / 2 + 110,
								translate: '-50% 0',
								opacity: labelT,
								padding: '10px 22px',
								borderRadius: 99,
								background: C.primary,
								color: '#F1F1EC',
								fontFamily: fraunces,
								fontSize: 26,
								whiteSpace: 'nowrap',
							}}
						>
							{label}
						</div>
					</Window>
				</div>
			</AbsoluteFill>

			{/* published workflow list */}
			<div style={{position: 'absolute', right: 110, top: 300, width: 640, display: 'flex', flexDirection: 'column', gap: 12, opacity: listIn}}>
				{WORKFLOWS.map(([name, role], i) => {
					const t = popSpring(frame, fps, 205 + i * 6);
					return (
						<div
							key={name}
							style={{
								display: 'flex',
								alignItems: 'center',
								gap: 18,
								padding: '18px 24px',
								borderRadius: 20,
								background: '#fff',
								boxShadow: '0 30px 60px -24px rgba(0,0,0,0.6)',
								opacity: t,
								translate: `${(1 - t) * 80}px 0`,
								fontFamily: heebo,
							}}
						>
							<div dir="ltr" style={{display: 'flex', alignItems: 'center', gap: 8, padding: '4px 12px', borderRadius: 99, border: '1px solid #cfe9d6', fontSize: 17, color: '#1c7a3e'}}>
								<span style={{width: 9, height: 9, borderRadius: 9, background: '#22a04b'}} />
								Published
							</div>
							<div dir="rtl" style={{marginInlineStart: 'auto', textAlign: 'right'}}>
								<div dir="ltr" style={{fontSize: 24, fontWeight: 700, color: C.primary}}>{name}</div>
								<div style={{fontSize: 19, color: C.muted}}>{role}</div>
							</div>
						</div>
					);
				})}
			</div>
		</AbsoluteFill>
	);
};
