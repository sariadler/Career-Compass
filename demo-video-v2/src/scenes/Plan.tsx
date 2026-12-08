import React from 'react';
import {Video} from '@remotion/media';
import {AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {DarkStage} from '../components/Stage';
import {Card, Chip, popSpring, SceneHeader, Window} from '../components/ui';
import {C, fraunces, tween} from '../theme';

const STATUS = ['טרם התחלתי', 'בתהליך', 'הושלם'];

/** 65–76s — weekly plan: hour budget, practical challenge, progress tracking, resume suggestion. */
export const Plan: React.FC = () => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const enter = popSpring(frame, fps, 0);
	const drift = frame / 350;
	const budget = popSpring(frame, fps, 30);
	const fill = tween(frame, [45, 105], [0, 1]);
	const chal = popSpring(frame, fps, 95);
	const done = tween(frame, [150, 158], [0, 1]);
	const prog = popSpring(frame, fps, 165);
	const statusIdx = frame < 195 ? 0 : frame < 225 ? 1 : 2;
	const cv = popSpring(frame, fps, 245);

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
						<Video src={staticFile('captures/plan.webm')} trimBefore={2 * fps} playbackRate={1.6} muted style={{width: '100%'}} />
					</Window>
				</div>
			</AbsoluteFill>

			<SceneHeader step="07" eyebrow="המסלול השבועי" title="תוכנית שמתאימה לזמן שלך" accent={['לזמן', 'שלך']} size={58} />

			<div style={{position: 'absolute', right: 110, top: 280, width: 640, display: 'flex', flexDirection: 'column', gap: 14}}>
				{/* budget */}
				<Card dark style={{padding: '20px 26px', opacity: budget, translate: `${(1 - budget) * 60}px 0`}}>
					<div dir="rtl" style={{display: 'flex', alignItems: 'baseline', justifyContent: 'space-between'}}>
						<span style={{fontSize: 22, fontWeight: 700}}>תקציב שעות לשבוע</span>
						<span>
							<span style={{fontFamily: fraunces, fontSize: 46, color: C.accent}}>{Math.round(8 * fill)}</span>
							<span style={{fontSize: 20, opacity: 0.6}}> שעות</span>
						</span>
					</div>
					<div dir="rtl" style={{display: 'flex', gap: 6, marginTop: 10}}>
						{[
							['React', 4],
							['TypeScript', 4],
						].map(([sk, h], i) => (
							<div key={sk as string} style={{flex: 1}}>
								<div style={{height: 14, borderRadius: 9, background: 'rgba(241,241,236,0.1)', overflow: 'hidden'}}>
									<div style={{height: '100%', width: `${Math.min(1, Math.max(0, fill * 2 - i)) * 100}%`, background: i === 0 ? C.accent : '#8fd3c9'}} />
								</div>
								<div style={{fontSize: 17, opacity: 0.7, marginTop: 6}}>
									<span dir="ltr" style={{fontFamily: fraunces}}>{sk}</span> · {h} שעות
								</div>
							</div>
						))}
					</div>
				</Card>

				{/* challenge */}
				<Card style={{padding: '20px 26px', opacity: chal, translate: `${(1 - chal) * 60}px 0`}}>
					<div dir="rtl" style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
						<span style={{fontSize: 22, fontWeight: 800, color: C.primary}}>אתגר השבוע</span>
						<Chip size={17} tone={done > 0.5 ? 'accent' : 'soft'} style={{scale: `${1 + Math.sin(done * Math.PI) * 0.12}`}}>
							{done > 0.5 ? '✓ האתגר הושלם' : 'עכשיו'}
						</Chip>
					</div>
					<div dir="rtl" style={{fontSize: 21, color: C.foreground, marginTop: 8, lineHeight: 1.4}}>
						להוסיף שימוש אחד ב-<span dir="ltr" style={{fontFamily: fraunces}}>React</span> בפרויקט קיים, ולהריץ את השינוי פעם אחת בלי שגיאה.
					</div>
				</Card>

				{/* progress */}
				<Card style={{padding: '18px 26px', opacity: prog, translate: `${(1 - prog) * 60}px 0`}}>
					<div dir="rtl" style={{display: 'flex', alignItems: 'center', gap: 12}}>
						<span style={{fontSize: 20, fontWeight: 700, color: C.primary}}>מעקב התקדמות</span>
						<span dir="ltr" style={{fontFamily: fraunces, fontSize: 22, color: C.brand}}>TypeScript</span>
						<div style={{marginInlineStart: 'auto', display: 'flex', gap: 6}}>
							{STATUS.map((s, i) => (
								<div
									key={s}
									style={{
										padding: '6px 14px',
										borderRadius: 99,
										fontSize: 16,
										background: i === statusIdx ? C.primary : C.secondary,
										color: i === statusIdx ? '#F1F1EC' : C.muted,
									}}
								>
									{s}
								</div>
							))}
						</div>
					</div>
				</Card>

				{/* resume suggestion */}
				<Card style={{padding: '18px 26px', opacity: cv, translate: `${(1 - cv) * 60}px 0`, background: C.accentSoft, borderColor: '#BFE3DD'}}>
					<div dir="rtl" style={{display: 'flex', alignItems: 'center', gap: 10}}>
						<span dir="ltr" style={{fontFamily: fraunces, color: C.brand, fontSize: 20}}>Gemini</span>
						<span style={{fontSize: 21, fontWeight: 800, color: C.primary}}>הצעה לשורה בקורות החיים</span>
					</div>
					<div dir="rtl" style={{fontSize: 19, color: C.foreground, marginTop: 6, lineHeight: 1.4}}>
						נכתבת רק מתוך מה שתיעדת. מספר או טענה שלא כתבת — נדחים. נכנס לפרופיל רק באישור.
					</div>
				</Card>
			</div>
		</AbsoluteFill>
	);
};
