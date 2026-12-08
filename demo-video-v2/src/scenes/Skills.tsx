import React from 'react';
import {Video} from '@remotion/media';
import {AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {DarkStage} from '../components/Stage';
import {Card, Chip, Explainer, popSpring, SceneHeader, Window} from '../components/ui';
import {C, EASE_IN_OUT, fraunces, tween} from '../theme';

// From the real skills screen: 23 strengths with evidence, 22 gaps in relevant jobs, 2 recommended.
const STATS = [
	{n: 23, l: 'חוזקות עם עדות'},
	{n: 22, l: 'פערים במשרות הרלוונטיות'},
	{n: 2, l: 'מומלצים ללמידה'},
];
const HAVE = ['Python', 'C++'];
const GAP = ['React', 'TypeScript', 'Kubernetes', 'C', 'Objective-C'];

/** 55–65s — skill map: market demand vs. evidence, then the gaps become a learning order. */
export const Skills: React.FC = () => {
	const frame = useCurrentFrame();
	const {fps, durationInFrames} = useVideoConfig();
	const enter = popSpring(frame, fps, 0);
	const drift = frame / durationInFrames;
	const route = tween(frame, [190, 230], [0, 1], EASE_IN_OUT);

	return (
		<AbsoluteFill>
			<DarkStage glowX={35} glow={1} grid={0.6} />
			<AbsoluteFill style={{perspective: 2200}}>
				<div
					style={{
						position: 'absolute',
						left: 80,
						top: 240,
						transform: `translateY(${(1 - enter) * 120}px) rotateY(${20 - enter * 8 - drift * 4}deg) rotateX(${7 - enter * 3}deg) scale(${0.94 + drift * 0.05})`,
					}}
				>
					<Window width={1000} height={562}>
						<Video src={staticFile('captures/skills.webm')} trimBefore={3 * fps} muted style={{width: '100%'}} />
					</Window>
				</div>
			</AbsoluteFill>

			<SceneHeader step="06" eyebrow="מפת הכישורים" title="מדרישות השוק לפערים שלך" accent={['לפערים', 'שלך']} size={58} />

			{/* stats */}
			<div dir="rtl" style={{position: 'absolute', right: 110, top: 290, display: 'flex', gap: 14}}>
				{STATS.map((s, i) => {
					const t = popSpring(frame, fps, 26 + i * 8);
					return (
						<Card key={s.l} dark style={{width: 204, padding: '16px 20px', opacity: t, translate: `0 ${(1 - t) * 30}px`}}>
							<div style={{fontSize: 17, opacity: 0.6, lineHeight: 1.25, minHeight: 42}}>{s.l}</div>
							<div style={{fontFamily: fraunces, fontSize: 52, lineHeight: 1.1, color: i === 2 ? C.accent : '#F1F1EC'}}>
								{Math.round(s.n * tween(frame, [30 + i * 8, 80 + i * 8], [0, 1]))}
							</div>
						</Card>
					);
				})}
			</div>

			{/* evidence vs gap */}
			<div dir="rtl" style={{position: 'absolute', right: 110, top: 470, width: 640, display: 'flex', gap: 16}}>
				{[
					{title: 'יש עדות בפרופיל', list: HAVE, tone: 'outline' as const, at: 90},
					{title: 'פער מול המשרות', list: GAP, tone: 'dark' as const, at: 110},
				].map((col) => {
					const t = popSpring(frame, fps, col.at);
					return (
						<Card key={col.title} style={{flex: 1, padding: '18px 20px', opacity: t * (1 - route * 0.2)}}>
							<div style={{fontSize: 21, fontWeight: 700, color: C.primary}}>{col.title}</div>
							<div style={{display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12}}>
								{col.list.map((sk, j) => {
									const st = popSpring(frame, fps, col.at + 10 + j * 6);
									const hot = sk === 'React' || sk === 'TypeScript';
									return (
										<Chip key={sk} size={18} tone={hot && route > 0.2 ? 'accent' : col.tone} style={{opacity: st, scale: `${0.7 + st * 0.3}`}}>
											<span dir="ltr">{sk}</span>
										</Chip>
									);
								})}
							</div>
						</Card>
					);
				})}
			</div>

			{/* learning order */}
			<div style={{position: 'absolute', right: 110, top: 720, opacity: route, translate: `0 ${(1 - route) * 40}px`}}>
				<Card dark style={{width: 640, padding: '22px 28px'}}>
					<div dir="rtl" style={{fontSize: 19, opacity: 0.6}}>סדר הלמידה שנשמר</div>
					<div dir="rtl" style={{display: 'flex', alignItems: 'center', gap: 20, marginTop: 10}}>
						<span style={{padding: '4px 12px', borderRadius: 99, background: C.accent, color: C.primary, fontSize: 17, fontWeight: 700}}>השבוע</span>
						<span dir="ltr" style={{fontFamily: fraunces, fontSize: 44, color: C.accent}}>React</span>
						<span style={{fontSize: 34, opacity: 0.5}}>←</span>
						<span dir="ltr" style={{fontFamily: fraunces, fontSize: 40}}>TypeScript</span>
					</div>
					<div dir="rtl" style={{fontSize: 18, opacity: 0.6, marginTop: 8}}>כל אחד חסר ב-2 משרות רלוונטיות, למשל אצל NetApp.</div>
				</Card>
			</div>

			<Explainer tool="ביקוש" text="הביקוש קובע סדר למידה. היעדר ראיה אינו היעדר ידע." from={240} to={durationInFrames - 4} />
		</AbsoluteFill>
	);
};
