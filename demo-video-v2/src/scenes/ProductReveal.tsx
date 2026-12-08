import React from 'react';
import {AbsoluteFill, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {CompassMark} from '../components/Compass';
import {DarkStage} from '../components/Stage';
import {BrowserFrame, Card, Chip, KineticLine, ScoreRing} from '../components/ui';
import {C, EASE_IN_OUT, fraunces, heebo, tween} from '../theme';

const pop = (frame: number, fps: number, at: number) =>
	spring({frame: frame - at, fps, config: {damping: 15, stiffness: 120, mass: 0.8}});

/** Product reveal — the real overview screen floating in 3D, with live UI pieces lifting off it. */
export const ProductReveal: React.FC = () => {
	const frame = useCurrentFrame();
	const {fps, durationInFrames} = useVideoConfig();

	const enter = spring({frame: frame - 4, fps, config: {damping: 20, stiffness: 50, mass: 1.2}});
	const push = tween(frame, [durationInFrames - 60, durationInFrames], [0, 1], EASE_IN_OUT);
	const drift = frame / durationInFrames;

	const rotY = 30 - enter * 12 - drift * 6 + push * 14;
	const rotX = 16 - enter * 8 - push * 8;
	const stageScale = 0.86 + enter * 0.14 + push * 0.22;
	const stageX = -40 * (1 - enter) + push * 60;

	const s1 = pop(frame, fps, 54);
	const s2 = pop(frame, fps, 74);
	const s3 = pop(frame, fps, 96);
	const s4 = pop(frame, fps, 108);
	const ring = tween(frame, [62, 110], [0, 1]);

	const textOut = tween(frame, [durationInFrames - 50, durationInFrames - 30], [1, 0]);

	return (
		<AbsoluteFill>
			<DarkStage glowX={36} glowY={50} glow={1.2} grid={0.7} />

			{/* 3D product stage */}
			<AbsoluteFill style={{perspective: 2200}}>
				<div
					style={{
						position: 'absolute',
						left: 150,
						top: 280,
						width: 1020,
						height: 445,
						transformStyle: 'preserve-3d',
						transform: `translateX(${stageX}px) translateY(${(1 - enter) * 160}px) rotateX(${rotX}deg) rotateY(${rotY}deg) scale(${stageScale})`,
						opacity: tween(frame, [0, 18], [0, 1]),
					}}
				>
					<BrowserFrame src="shots/01-overview.png" width={1020} ratio={1903 / 830} />

					{/* reflection glow under the panel */}
					<div
						style={{
							position: 'absolute',
							left: 80,
							right: 80,
							top: 445,
							height: 120,
							background: 'radial-gradient(ellipse at 50% 0%, rgba(70,184,169,0.25), transparent 70%)',
							transform: 'translateZ(-40px)',
						}}
					/>

					{/* score card */}
					<div style={{position: 'absolute', left: -40, top: 270, transform: `translateZ(${140 + s1 * 40}px)`, opacity: s1, scale: `${0.7 + 0.3 * s1}`}}>
						<Card style={{padding: '26px 34px', display: 'flex', alignItems: 'center', gap: 28, width: 620}}>
							<ScoreRing value={70} progress={ring} size={132} />
							<div dir="rtl" style={{flex: 1, display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-start'}}>
								<div style={{fontFamily: fraunces, fontSize: 22, color: C.muted}}>Cellebrite</div>
								<div dir="ltr" style={{fontSize: 28, fontWeight: 700, color: C.primary, whiteSpace: 'nowrap'}}>Associate Software Engineer</div>
								<Chip size={18} tone="outline" style={{marginTop: 6}}>
									<span style={{width: 8, height: 8, borderRadius: 9, background: C.accent}} />
									רלוונטית
								</Chip>
							</div>
						</Card>
					</div>

					{/* stats card */}
					<div style={{position: 'absolute', right: -60, top: -80, transform: `translateZ(${200 + s2 * 40}px)`, opacity: s2, scale: `${0.7 + 0.3 * s2}`}}>
						<Card dark style={{padding: '22px 10px', display: 'flex', direction: 'rtl'}}>
							{[
								['18', 'משרות שנאספו'],
								['5', 'רלוונטיות'],
								['2', 'כישורים ללמידה'],
							].map(([n, l], i) => (
								<div key={l} style={{padding: '0 28px', borderLeft: i < 2 ? '1px solid rgba(241,241,236,0.12)' : undefined}}>
									<div style={{fontSize: 17, opacity: 0.6}}>{l}</div>
									<div style={{fontFamily: fraunces, fontSize: 54, lineHeight: 1.1}}>
										{Math.round(Number(n) * tween(frame, [74 + i * 6, 110 + i * 6], [0, 1]))}
									</div>
								</div>
							))}
						</Card>
					</div>

					{/* skill chips */}
					<div style={{position: 'absolute', left: 260, top: 215, transform: `translateZ(${260 + s3 * 50}px)`, opacity: s3, scale: `${0.6 + 0.4 * s3}`}}>
						<Chip tone="accent" size={30} style={{boxShadow: '0 20px 40px -10px rgba(70,184,169,0.6)'}}>
							<span dir="ltr" style={{fontFamily: fraunces}}>React</span>
						</Chip>
					</div>
					<div style={{position: 'absolute', left: 40, top: 250, transform: `translateZ(${220 + s4 * 40}px)`, opacity: s4, scale: `${0.6 + 0.4 * s4}`}}>
						<Chip tone="dark" size={26} style={{boxShadow: '0 20px 40px -10px rgba(0,0,0,0.6)'}}>
							<span dir="ltr" style={{fontFamily: fraunces}}>TypeScript</span>
						</Chip>
					</div>
				</div>
			</AbsoluteFill>

			{/* copy */}
			<div
				style={{
					position: 'absolute',
					right: 110,
					top: 290,
					width: 640,
					display: 'flex',
					flexDirection: 'column',
					alignItems: 'flex-end',
					gap: 6,
					opacity: textOut,
					translate: `${(1 - textOut) * -40}px 0`,
				}}
			>
				<div
					dir="ltr"
					style={{
						display: 'flex',
						alignItems: 'center',
						gap: 12,
						opacity: tween(frame, [6, 24], [0, 1]),
						fontFamily: fraunces,
						fontSize: 30,
						color: '#F1F1EC',
						marginBottom: 22,
					}}
				>
					<CompassMark size={40} needle={(1 - tween(frame, [6, 40], [0, 1])) * -120} />
					Career Compass
				</div>
				<KineticLine text="משרות אמיתיות." start={14} size={80} weight={800} style={{whiteSpace: 'nowrap'}} />
				<KineticLine text="פערים ברורים." start={28} size={80} weight={800} style={{whiteSpace: 'nowrap'}} />
				<KineticLine text="מסלול אישי." start={42} size={80} weight={800} style={{whiteSpace: 'nowrap'}} color={C.accent} />
				<div
					dir="rtl"
					style={{
						marginTop: 26,
						fontFamily: heebo,
						fontSize: 32,
						lineHeight: 1.45,
						color: 'rgba(241,241,236,0.72)',
						textAlign: 'right',
						opacity: tween(frame, [70, 95], [0, 1]),
						translate: `0 ${tween(frame, [70, 95], [20, 0])}px`,
					}}
				>
					מצפן קריירה אישי שקורא את השוק,
					<br />
					מבין את הפרופיל שלך,
					<br />
					ומצביע על הצעד הבא.
				</div>
			</div>
		</AbsoluteFill>
	);
};
