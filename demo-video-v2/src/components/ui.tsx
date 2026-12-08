import React from 'react';
import {Img, spring, staticFile, useCurrentFrame} from 'remotion';
import {C, fraunces, heebo, tween} from '../theme';

/** Hebrew kinetic line — animated word by word, RTL base direction kept (see arabic-text.md). */
export const KineticLine: React.FC<{
	text: string;
	start: number;
	stagger?: number;
	size: number;
	weight?: number;
	color?: string;
	accentWords?: string[];
	accentColor?: string;
	style?: React.CSSProperties;
	exit?: number;
}> = ({text, start, stagger = 4, size, weight = 700, color = '#F1F1EC', accentWords = [], accentColor = C.accent, style, exit}) => {
	const frame = useCurrentFrame();
	const words = text.split(' ');
	const out = exit === undefined ? 1 : tween(frame, [exit, exit + 12], [1, 0]);
	return (
		<div
			dir="rtl"
			lang="he"
			style={{fontFamily: heebo, fontSize: size, fontWeight: weight, color, lineHeight: 1.15, opacity: out, ...style}}
		>
			{words.map((w, i) => {
				const f0 = start + i * stagger;
				const t = tween(frame, [f0, f0 + 18], [0, 1]);
				const latin = /^[A-Za-z0-9+.#-]+[,.]?$/.test(w);
				return (
					<React.Fragment key={i}>
						<span
							style={{
								display: 'inline-block',
								opacity: t,
								translate: `0 ${(1 - t) * size * 0.45}px`,
								filter: `blur(${(1 - t) * 10}px)`,
								color: accentWords.includes(w.replace(/[,.]/g, '')) ? accentColor : undefined,
								fontFamily: latin ? fraunces : undefined,
								fontWeight: latin ? 500 : undefined,
							}}
						>
							{w}
						</span>
						{i < words.length - 1 ? ' ' : null}
					</React.Fragment>
				);
			})}
		</div>
	);
};

/** A screenshot of the real dashboard in a minimal browser frame. */
export const BrowserFrame: React.FC<{
	src: string;
	width: number;
	ratio: number;
	style?: React.CSSProperties;
	dark?: boolean;
	crop?: {top?: number};
}> = ({src, width, ratio, style, dark = false, crop}) => {
	const bar = Math.round(width * 0.028);
	return (
		<div
			style={{
				width,
				borderRadius: width * 0.014,
				overflow: 'hidden',
				background: dark ? '#0b2225' : '#fff',
				boxShadow: '0 60px 120px -30px rgba(0,0,0,0.55), 0 0 0 1px rgba(241,241,236,0.12)',
				...style,
			}}
		>
			<div
				style={{
					height: bar,
					display: 'flex',
					alignItems: 'center',
					gap: bar * 0.3,
					paddingLeft: bar * 0.6,
					background: dark ? '#0b2225' : '#ECECE6',
					borderBottom: `1px solid ${dark ? 'rgba(241,241,236,0.08)' : C.border}`,
				}}
			>
				{[0, 1, 2].map((i) => (
					<div key={i} style={{width: bar * 0.32, height: bar * 0.32, borderRadius: 99, background: dark ? 'rgba(241,241,236,0.18)' : '#D3D4CC'}} />
				))}
				<div
					style={{
						marginLeft: bar * 0.8,
						height: bar * 0.55,
						width: width * 0.3,
						borderRadius: 99,
						background: dark ? 'rgba(241,241,236,0.06)' : '#fff',
						display: 'flex',
						alignItems: 'center',
						paddingLeft: bar * 0.4,
						fontFamily: heebo,
						fontSize: bar * 0.32,
						color: dark ? 'rgba(241,241,236,0.5)' : C.muted,
					}}
				>
					Career Compass
				</div>
			</div>
			<div style={{width, height: width / ratio, overflow: 'hidden', position: 'relative'}}>
				<Img
					src={staticFile(src)}
					style={{width: '100%', position: 'absolute', top: crop?.top ? -crop.top * width : 0}}
				/>
			</div>
		</div>
	);
};

/** Score ring — like the job detail score in matches/job-detail.jsx. */
export const ScoreRing: React.FC<{value: number; progress: number; size: number; dark?: boolean}> = ({
	value,
	progress,
	size,
	dark = false,
}) => {
	const r = 42;
	const circ = 2 * Math.PI * r;
	const shown = Math.round(value * progress);
	return (
		<div style={{position: 'relative', width: size, height: size}}>
			<svg viewBox="0 0 100 100" style={{width: size, height: size, rotate: '-90deg'}}>
				<circle cx="50" cy="50" r={r} fill="none" stroke={dark ? 'rgba(241,241,236,0.12)' : C.secondary} strokeWidth="5" />
				<circle
					cx="50"
					cy="50"
					r={r}
					fill="none"
					stroke={C.accent}
					strokeWidth="5"
					strokeLinecap="round"
					strokeDasharray={`${(circ * value * progress) / 100} ${circ}`}
				/>
			</svg>
			<div
				dir="ltr"
				style={{
					position: 'absolute',
					inset: 0,
					display: 'flex',
					flexDirection: 'column',
					alignItems: 'center',
					justifyContent: 'center',
					fontFamily: fraunces,
					color: dark ? '#F1F1EC' : C.primary,
				}}
			>
				<span style={{fontSize: size * 0.32, lineHeight: 1}}>{shown}</span>
				<span style={{fontSize: size * 0.1, opacity: 0.6, fontFamily: heebo}}>/100</span>
			</div>
		</div>
	);
};

export const Chip: React.FC<{children: React.ReactNode; tone?: 'accent' | 'soft' | 'dark' | 'outline'; size?: number; style?: React.CSSProperties}> = ({
	children,
	tone = 'soft',
	size = 22,
	style,
}) => {
	const tones = {
		accent: {background: C.accent, color: C.primary, border: C.accent},
		soft: {background: C.accentSoft, color: C.brand, border: C.accentSoft},
		dark: {background: C.primary, color: '#F1F1EC', border: 'rgba(241,241,236,0.25)'},
		outline: {background: '#fff', color: C.brand, border: '#BFE3DD'},
	}[tone];
	return (
		<div
			style={{
				display: 'inline-flex',
				alignItems: 'center',
				gap: size * 0.4,
				padding: `${size * 0.35}px ${size * 0.8}px`,
				borderRadius: 999,
				background: tones.background,
				color: tones.color,
				border: `1.5px solid ${tones.border}`,
				fontFamily: heebo,
				fontSize: size,
				fontWeight: 500,
				whiteSpace: 'nowrap',
				...style,
			}}
		>
			{children}
		</div>
	);
};

export const Card: React.FC<{children: React.ReactNode; style?: React.CSSProperties; dark?: boolean}> = ({children, style, dark}) => (
	<div
		style={{
			background: dark ? C.primary : C.card,
			borderRadius: 28,
			border: `1px solid ${dark ? 'rgba(241,241,236,0.12)' : C.border}`,
			boxShadow: dark
				? '0 40px 80px -20px rgba(0,0,0,0.6)'
				: '0 40px 80px -24px rgba(14,43,47,0.28), 0 2px 6px rgba(14,43,47,0.06)',
			fontFamily: heebo,
			color: dark ? '#F1F1EC' : C.foreground,
			...style,
		}}
	>
		{children}
	</div>
);

/** Browser-style window that can hold any content (e.g. a real UI recording). */
export const Window: React.FC<{width: number; height: number; children: React.ReactNode; style?: React.CSSProperties; label?: string}> = ({
	width,
	height,
	children,
	style,
	label = 'Career Compass',
}) => {
	const bar = Math.round(width * 0.026);
	return (
		<div
			style={{
				width,
				borderRadius: width * 0.014,
				overflow: 'hidden',
				background: '#fff',
				boxShadow: '0 60px 120px -30px rgba(0,0,0,0.6), 0 0 0 1px rgba(241,241,236,0.14)',
				...style,
			}}
		>
			<div style={{height: bar, display: 'flex', alignItems: 'center', gap: bar * 0.3, paddingLeft: bar * 0.6, background: '#ECECE6', borderBottom: `1px solid ${C.border}`}}>
				{[0, 1, 2].map((i) => (
					<div key={i} style={{width: bar * 0.32, height: bar * 0.32, borderRadius: 99, background: '#D3D4CC'}} />
				))}
				<div
					style={{
						marginLeft: bar * 0.8,
						height: bar * 0.55,
						width: width * 0.3,
						borderRadius: 99,
						background: '#fff',
						display: 'flex',
						alignItems: 'center',
						paddingLeft: bar * 0.4,
						fontFamily: heebo,
						fontSize: bar * 0.34,
						color: C.muted,
					}}
				>
					{label}
				</div>
			</div>
			<div style={{width, height, overflow: 'hidden', position: 'relative'}}>{children}</div>
		</div>
	);
};

/** Scene header: eyebrow with step number + kinetic headline. Right-aligned, RTL. */
export const SceneHeader: React.FC<{
	step: string;
	eyebrow: string;
	title: string;
	accent?: string[];
	start?: number;
	size?: number;
	style?: React.CSSProperties;
	exit?: number;
}> = ({step, eyebrow, title, accent = [], start = 4, size = 64, style, exit}) => {
	const frame = useCurrentFrame();
	const t = tween(frame, [start, start + 16], [0, 1]);
	const out = exit === undefined ? 1 : tween(frame, [exit, exit + 12], [1, 0]);
	return (
		<div style={{position: 'absolute', right: 110, top: 86, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 14, opacity: out, ...style}}>
			<div dir="rtl" style={{display: 'flex', alignItems: 'center', gap: 14, opacity: t, translate: `${(1 - t) * -20}px 0`, fontFamily: heebo, fontSize: 24, fontWeight: 500, color: C.accent}}>
				<span style={{fontFamily: fraunces, fontSize: 22, padding: '2px 12px', borderRadius: 99, border: `1px solid ${C.accent}55`}}>{step}</span>
				{eyebrow}
			</div>
			<KineticLine text={title} start={start + 6} stagger={3} size={size} weight={800} accentWords={accent} style={{whiteSpace: 'nowrap'}} />
		</div>
	);
};

/** Lower caption that explains a step in plain words. */
export const Explainer: React.FC<{tool: string; text: string; from: number; to: number; style?: React.CSSProperties}> = ({tool, text, from, to, style}) => {
	const frame = useCurrentFrame();
	const t = tween(frame, [from, from + 12], [0, 1]) * tween(frame, [to - 10, to], [1, 0]);
	if (t <= 0) return null;
	return (
		<div
			dir="rtl"
			style={{
				position: 'absolute',
				left: '50%',
				bottom: 70,
				translate: `-50% ${(1 - t) * 18}px`,
				opacity: t,
				display: 'flex',
				alignItems: 'center',
				gap: 20,
				padding: '18px 30px',
				borderRadius: 999,
				background: 'rgba(8,27,30,0.78)',
				border: '1px solid rgba(241,241,236,0.14)',
				backdropFilter: 'blur(10px)',
				fontFamily: heebo,
				fontSize: 30,
				color: '#F1F1EC',
				whiteSpace: 'nowrap',
				...style,
			}}
		>
			<span dir="ltr" style={{fontFamily: `${fraunces}, ${heebo}`, color: C.accent, fontSize: 30}}>{tool}</span>
			<span style={{width: 1, height: 30, background: 'rgba(241,241,236,0.25)'}} />
			<span>{text}</span>
		</div>
	);
};

export const popSpring = (frame: number, fps: number, at: number) =>
	spring({frame: frame - at, fps, config: {damping: 15, stiffness: 120, mass: 0.8}});
