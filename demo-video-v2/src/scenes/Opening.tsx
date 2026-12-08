import React from 'react';
import {AbsoluteFill, Easing, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {Compass} from '../components/Compass';
import {DarkStage} from '../components/Stage';
import {KineticLine} from '../components/ui';
import {C, EASE_IN_OUT, fraunces, heebo, tween} from '../theme';

/** 00–07s — cinematic compass, logo reveal, tagline. */
export const Opening: React.FC = () => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();

	const draw = tween(frame, [6, 70], [0, 1], Easing.bezier(0.45, 0, 0.2, 1));
	const settle = spring({frame: frame - 26, fps, config: {damping: 11, stiffness: 46, mass: 1.1}});
	const needle = -330 + 330 * settle + Math.sin(frame / 22) * 1.2 * settle;
	const needleIn = tween(frame, [22, 36], [0, 1]);

	// camera: tilted push-in, then lock-up move
	const lock = tween(frame, [112, 150], [0, 1], EASE_IN_OUT);
	const tiltX = tween(frame, [0, 110], [42, 0]) ;
	const tiltZ = tween(frame, [0, 110], [-14, 0]);
	const camScale = tween(frame, [0, 110], [0.78, 1]) * (1 - lock * 0.64);
	const camY = -lock * 236;

	const beaconT = tween(frame, [88, 135], [0, 1]);
	const glow = tween(frame, [70, 100], [0, 1]) * (1 - lock * 0.5);

	const wordT = tween(frame, [128, 168], [0, 1]);
	const subT = tween(frame, [146, 176], [0, 1]);
	const sweep = tween(frame, [160, 200], [-30, 130], EASE_IN_OUT);

	return (
		<AbsoluteFill>
			<DarkStage glow={0.6 + glow * 0.6} glowY={lock ? 45 - lock * 15 : 45} />

			<AbsoluteFill style={{perspective: 1800, alignItems: 'center', justifyContent: 'center'}}>
				<div
					style={{
						position: 'relative',
						transform: `translateY(${camY}px) rotateX(${tiltX}deg) rotateZ(${tiltZ}deg) scale(${camScale})`,
					}}
				>
					{/* beacon pulse when the needle settles */}
					<div
						style={{
							position: 'absolute',
							inset: 0,
							borderRadius: 999,
							border: `2px solid ${C.accent}`,
							scale: `${1 + beaconT * 0.45}`,
							opacity: beaconT > 0 ? (1 - beaconT) * 0.6 : 0,
						}}
					/>
					<div
						style={{
							position: 'absolute',
							inset: 0,
							borderRadius: 999,
							border: `1px solid ${C.accent}`,
							scale: `${1 + Math.max(0, beaconT - 0.2) * 0.8}`,
							opacity: beaconT > 0.2 ? (1 - beaconT) * 0.4 : 0,
						}}
					/>
					<Compass size={640} draw={draw} needle={needle} needleIn={needleIn} glow={glow} />
				</div>
			</AbsoluteFill>

			{/* wordmark */}
			<AbsoluteFill style={{alignItems: 'center', justifyContent: 'center'}}>
				<div style={{position: 'absolute', top: 470, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
					<div
						dir="ltr"
						style={{
							position: 'relative',
							fontFamily: fraunces,
							fontWeight: 500,
							fontSize: 140,
							color: '#F1F1EC',
							letterSpacing: `${(1 - wordT) * 0.28 - 0.015}em`,
							opacity: wordT,
							filter: `blur(${(1 - wordT) * 18}px)`,
							lineHeight: 1,
							WebkitMaskImage: `linear-gradient(100deg, rgba(0,0,0,1) ${sweep - 20}%, rgba(0,0,0,0.55) ${sweep}%, rgba(0,0,0,1) ${sweep + 20}%)`,
						}}
					>
						Career Compass
					</div>
					<div
						dir="ltr"
						style={{
							marginTop: 26,
							fontFamily: heebo,
							fontSize: 24,
							fontWeight: 500,
							letterSpacing: `${0.6 - subT * 0.18}em`,
							color: C.accent,
							opacity: subT * 0.9,
							textTransform: 'uppercase',
						}}
					>
						AI Career Navigator
					</div>
					<div style={{height: 1, width: 520 * subT, background: 'linear-gradient(90deg, transparent, rgba(241,241,236,0.35), transparent)', marginTop: 34}} />
					<KineticLine
						text="הקריירה שלך, בכיוון הנכון"
						start={166}
						stagger={5}
						size={62}
						weight={500}
						accentWords={['בכיוון', 'הנכון']}
						style={{marginTop: 30}}
					/>
				</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
