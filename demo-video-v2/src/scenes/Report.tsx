import React from 'react';
import {AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {CompassMark} from '../components/Compass';
import {DarkStage} from '../components/Stage';
import {Chip, popSpring, SceneHeader} from '../components/ui';
import {C, fraunces, heebo, tween} from '../theme';

// Top verified scores currently stored (submission/הסבר-Career-Compass.md).
const TOP: [string, string, number][] = [
	['Cellebrite', 'Associate Software Engineer', 70],
	['NetApp', 'Junior UI Engineer', 68],
	['Mobileye', 'C++ Software Engineer', 63],
];

/** 76–82s — the automatic weekly report, sent once by Gmail from the Weekly Learning workflow. */
export const Report: React.FC = () => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const mail = popSpring(frame, fps, 14);
	const flow = tween(frame, [0, 30], [0, 0.5]);

	return (
		<AbsoluteFill>
			<DarkStage glowX={45} glow={1.1} grid={0.6} />
			{/* real Weekly Learning workflow in the background */}
			<AbsoluteFill style={{perspective: 2000}}>
				<div style={{position: 'absolute', left: 60, top: 300, opacity: flow, transform: `rotateY(24deg) rotateX(8deg) translateZ(-300px) translateX(${-frame * 0.6}px)`}}>
					<Img src={staticFile('shots/04-weekly-report-and-send.png')} style={{width: 1300, borderRadius: 20, filter: 'saturate(0.6)'}} />
				</div>
			</AbsoluteFill>

			<SceneHeader step="08" eyebrow="הדוח השבועי" title="כל יום ראשון, במייל" accent={['במייל']} size={58} />

			<div dir="rtl" style={{position: 'absolute', right: 110, top: 270, display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'flex-end'}}>
				{['Weekly Learning · יום ראשון 09:00', 'Gmail · שולח פעם אחת', 'שליחה כפולה של אותו שבוע נחסמת'].map((t, i) => {
					const s = popSpring(frame, fps, 40 + i * 10);
					return (
						<Chip key={t} tone="dark" size={22} style={{opacity: s, translate: `${(1 - s) * 40}px 0`}}>
							{t}
						</Chip>
					);
				})}
			</div>

			{/* email */}
			<AbsoluteFill style={{perspective: 2000}}>
				<div
					style={{
						position: 'absolute',
						left: 560,
						top: 220,
						width: 640,
						opacity: mail,
						transform: `translateY(${(1 - mail) * 200}px) rotateX(${(1 - mail) * 30 + 4}deg) rotateY(-6deg)`,
						borderRadius: 26,
						overflow: 'hidden',
						background: '#F8F7F3',
						boxShadow: '0 60px 120px -30px rgba(0,0,0,0.7)',
						fontFamily: heebo,
					}}
				>
					<div dir="rtl" style={{display: 'flex', alignItems: 'center', gap: 14, padding: '18px 26px', background: '#fff', borderBottom: `1px solid ${C.border}`}}>
						<div style={{width: 46, height: 46, borderRadius: 12, background: C.primary, display: 'grid', placeItems: 'center'}}>
							<CompassMark size={34} />
						</div>
						<div>
							<div style={{fontSize: 20, fontWeight: 700, color: C.primary}}>מצפן קריירה · הדוח השבועי</div>
							<div style={{fontSize: 16, color: C.muted}}>נשלח אוטומטית · פעם אחת בשבוע</div>
						</div>
					</div>
					<div dir="rtl" style={{padding: '22px 28px'}}>
						<div style={{fontSize: 30, fontWeight: 800, color: C.primary}}>הדוח השבועי</div>
						<div style={{fontSize: 20, fontWeight: 700, color: C.brand, marginTop: 14}}>שלוש ההתאמות הגבוהות</div>
						{TOP.map(([co, title, sc], i) => {
							const t = tween(frame, [50 + i * 8, 66 + i * 8], [0, 1]);
							return (
								<div key={co} style={{display: 'flex', alignItems: 'center', gap: 14, padding: '10px 0', borderBottom: `1px solid ${C.border}`, opacity: t}}>
									<span style={{fontFamily: fraunces, fontSize: 30, color: C.brand, width: 52}}>{sc}</span>
									<div dir="ltr" style={{textAlign: 'right', flex: 1}}>
										<div style={{fontSize: 19, fontWeight: 700, color: C.primary}}>{title}</div>
										<div style={{fontSize: 16, color: C.muted, fontFamily: fraunces}}>{co}</div>
									</div>
								</div>
							);
						})}
						<div style={{display: 'flex', gap: 10, marginTop: 16, opacity: tween(frame, [80, 95], [0, 1])}}>
							<div style={{flex: 1, padding: '12px 16px', borderRadius: 14, background: '#fff', border: `1px solid ${C.border}`}}>
								<div style={{fontSize: 15, color: C.muted}}>הלמידה של השבוע</div>
								<div dir="ltr" style={{fontFamily: fraunces, fontSize: 24, color: C.primary, textAlign: 'right'}}>React → TypeScript</div>
							</div>
							<div style={{flex: 1, padding: '12px 16px', borderRadius: 14, background: '#fff', border: `1px solid ${C.border}`}}>
								<div style={{fontSize: 15, color: C.muted}}>המשימה המעשית</div>
								<div style={{fontSize: 19, color: C.primary, fontWeight: 700}}>תוצר אחד שאפשר לסיים</div>
							</div>
						</div>
					</div>
				</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
