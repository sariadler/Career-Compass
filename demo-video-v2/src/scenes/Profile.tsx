import React from 'react';
import {Video} from '@remotion/media';
import {AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {DarkStage} from '../components/Stage';
import {Card, Chip, Explainer, popSpring, SceneHeader, Window} from '../components/ui';
import {C, fraunces, heebo, tween} from '../theme';

const SOURCES = [
	{label: 'קורות חיים', sub: 'PDF / DOCX'},
	{label: 'פרויקטים', sub: 'GitHub'},
	{label: 'כישורים ותפקידי יעד', sub: 'Profile'},
];

/** 13–21s — the personal profile, built from CV, projects and skills; saved only after approval. */
export const Profile: React.FC = () => {
	const frame = useCurrentFrame();
	const {fps, durationInFrames} = useVideoConfig();
	const enter = popSpring(frame, fps, 0);
	const drift = frame / durationInFrames;
	const merge = tween(frame, [120, 160], [0, 1]);
	const card = popSpring(frame, fps, 140);
	const approve = popSpring(frame, fps, 200);

	return (
		<AbsoluteFill>
			<DarkStage glowX={30} glow={1} grid={0.6} />
			<AbsoluteFill style={{perspective: 2200}}>
				<div
					style={{
						position: 'absolute',
						left: 90,
						top: 250,
						transformStyle: 'preserve-3d',
						transform: `translateY(${(1 - enter) * 120}px) rotateY(${22 - enter * 8 - drift * 5}deg) rotateX(${8 - enter * 4}deg) scale(${0.92 + drift * 0.05})`,
					}}
				>
					<Window width={980} height={551}>
						<Video src={staticFile('captures/onboard.webm')} trimBefore={4 * fps} muted style={{width: '100%'}} />
					</Window>
				</div>
			</AbsoluteFill>

			<SceneHeader step="02" eyebrow="הפתרון" title="הכול מתחיל בפרופיל שלך" accent={['בפרופיל', 'שלך']} size={60} />

			{/* sources */}
			<div style={{position: 'absolute', right: 110, top: 300, display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'flex-end'}}>
				{SOURCES.map((s, i) => {
					const t = popSpring(frame, fps, 30 + i * 14);
					return (
						<div
							key={s.label}
							dir="rtl"
							style={{
								opacity: t * (1 - merge * 0.85),
								translate: `${merge * -120}px ${(1 - t) * 30 + merge * (190 - i * 64)}px`,
								scale: `${1 - merge * 0.25}`,
								display: 'flex',
								alignItems: 'center',
								gap: 16,
								padding: '16px 26px',
								borderRadius: 18,
								background: 'rgba(241,241,236,0.06)',
								border: '1px solid rgba(241,241,236,0.16)',
								fontFamily: heebo,
								color: '#F1F1EC',
								width: 560,
							}}
						>
							<span style={{width: 12, height: 12, borderRadius: 99, background: C.accent}} />
							<span style={{fontSize: 34, fontWeight: 700}}>{s.label}</span>
							<span dir="ltr" style={{marginInlineStart: 'auto', fontFamily: fraunces, fontSize: 22, opacity: 0.55}}>{s.sub}</span>
						</div>
					);
				})}
			</div>

			{/* approved profile card */}
			<div style={{position: 'absolute', right: 110, top: 470, opacity: card, scale: `${0.85 + card * 0.15}`, transformOrigin: 'right top'}}>
				<Card style={{width: 600, padding: '28px 32px'}}>
					<div dir="rtl" style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
						<div style={{fontSize: 30, fontWeight: 800, color: C.primary}}>הפרופיל המקצועי</div>
						<Chip size={18} tone={approve > 0.5 ? 'accent' : 'soft'} style={{scale: `${0.9 + approve * 0.1}`}}>
							{approve > 0.5 ? '✓ אושר · גרסה 5' : 'טיוטה לבדיקה'}
						</Chip>
					</div>
					<div dir="rtl" style={{fontSize: 18, color: C.muted, marginTop: 18}}>תפקידי יעד</div>
					<div dir="rtl" style={{display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8}}>
						{['Junior Software Developer', 'Backend Developer', 'AI Developer', 'Python Developer'].map((r, i) => (
							<Chip key={r} size={17} tone="dark" style={{opacity: tween(frame, [150 + i * 5, 162 + i * 5], [0, 1])}}>
								<span dir="ltr">{r}</span>
							</Chip>
						))}
					</div>
					<div dir="rtl" style={{fontSize: 18, color: C.muted, marginTop: 18}}>כישורים עם עדות</div>
					<div dir="rtl" style={{display: 'flex', gap: 8, marginTop: 8, alignItems: 'center'}}>
						{['Python', 'C++'].map((r, i) => (
							<Chip key={r} size={18} tone="outline" style={{opacity: tween(frame, [172 + i * 6, 184 + i * 6], [0, 1])}}>
								<span dir="ltr">{r} ✓</span>
							</Chip>
						))}
						<span style={{fontSize: 17, color: C.muted, opacity: tween(frame, [186, 198], [0, 1])}}>
							Python: עדות מפרויקט <span dir="ltr">Cloud News Aggregator</span>
						</span>
					</div>
				</Card>
			</div>

			<Explainer tool="Gemini" text="מחלץ עובדות מקורות החיים לטופס קבוע. נשמר רק אחרי האישור שלך." from={170} to={durationInFrames - 4} />
		</AbsoluteFill>
	);
};
