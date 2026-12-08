import React from 'react';
import {Video} from '@remotion/media';
import {AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {DarkStage} from '../components/Stage';
import {Card, Explainer, popSpring, SceneHeader, ScoreRing, Window} from '../components/ui';
import {C, fraunces, heebo, tween} from '../theme';

const ROWS = [
	{label: 'כישורים', got: 40, max: 70},
	{label: 'ניסיון', got: 20, max: 20},
	{label: 'השכלה', got: 10, max: 10},
];

/** 43–55s — the real matches screen; why a job fits, line by line. */
export const Matches: React.FC = () => {
	const frame = useCurrentFrame();
	const {fps, durationInFrames} = useVideoConfig();
	const enter = popSpring(frame, fps, 0);
	const drift = frame / durationInFrames;
	const card = popSpring(frame, fps, 70);
	const quote = popSpring(frame, fps, 190);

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
					<Window width={1040} height={585}>
						<Video src={staticFile('captures/matches.webm')} trimBefore={3 * fps} muted style={{width: '100%'}} />
					</Window>
				</div>
			</AbsoluteFill>

			<SceneHeader step="05" eyebrow="משרות וציוני התאמה" title="למה המשרה הזו מתאימה לך?" accent={['מתאימה']} size={58} />

			<div style={{position: 'absolute', right: 110, top: 300, opacity: card, translate: `${(1 - card) * 60}px 0`}}>
				<Card dark style={{width: 640, padding: '30px 34px'}}>
					<div dir="rtl" style={{display: 'flex', alignItems: 'center', gap: 26}}>
						<div style={{flex: 1}}>
							<div dir="ltr" style={{fontFamily: fraunces, fontSize: 22, opacity: 0.65, textAlign: 'right'}}>Cellebrite</div>
							<div dir="ltr" style={{fontSize: 30, fontWeight: 700, textAlign: 'right'}}>Associate Software Engineer</div>
							<div style={{fontSize: 19, opacity: 0.6, marginTop: 4}}>איך נבנה הציון</div>
						</div>
						<ScoreRing value={70} progress={tween(frame, [90, 200], [0, 1])} size={130} dark />
					</div>
					<div style={{display: 'flex', flexDirection: 'column', gap: 18, marginTop: 24}}>
						{ROWS.map((r, i) => {
							const t = tween(frame, [96 + i * 22, 140 + i * 22], [0, 1]);
							return (
								<div key={r.label} dir="rtl">
									<div style={{display: 'flex', justifyContent: 'space-between', fontSize: 24}}>
										<span style={{fontWeight: 700}}>{r.label}</span>
										<span dir="ltr" style={{fontFamily: fraunces}}>
											{Math.round(r.got * t)} <span style={{opacity: 0.5}}>/ {r.max}</span>
										</span>
									</div>
									<div style={{height: 10, borderRadius: 9, background: 'rgba(241,241,236,0.12)', marginTop: 8, overflow: 'hidden'}}>
										<div style={{height: '100%', width: `${(r.got / r.max) * 100 * t}%`, background: C.accent, borderRadius: 9, marginInlineStart: 0}} />
									</div>
								</div>
							);
						})}
					</div>
					<div dir="rtl" style={{fontSize: 18, opacity: 0.55, marginTop: 18}}>לא נבדק: מיקום, שפה ותפקיד יעד.</div>
				</Card>
			</div>

			<div style={{position: 'absolute', right: 110, top: 770, opacity: quote, translate: `0 ${(1 - quote) * 30}px`}}>
				<Card style={{width: 640, padding: '20px 30px', borderInlineStart: `5px solid ${C.accent}`}}>
					<div dir="ltr" style={{fontFamily: fraunces, fontStyle: 'italic', fontSize: 25, color: C.primary}}>“Suitable for entry-level candidates and recent graduates.”</div>
					<div dir="rtl" style={{fontFamily: heebo, fontSize: 19, color: C.brand, fontWeight: 700, marginTop: 6}}>✓ ציטוט מתוך המודעה המקורית, שנבדק מול התיאור</div>
				</Card>
			</div>

			<Explainer tool="70/100" text="ציון התאמה בין הפרופיל לדרישות. לא סיכוי להתקבל." from={250} to={durationInFrames - 4} />
		</AbsoluteFill>
	);
};
