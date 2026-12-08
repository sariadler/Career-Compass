import React from 'react';
import {AbsoluteFill, random, useCurrentFrame} from 'remotion';
import {C} from '../theme';

/** Dark cinematic stage: deep primary gradient, perspective grid floor, drifting dust, vignette. */
export const DarkStage: React.FC<{
	glowX?: number;
	glowY?: number;
	glow?: number;
	grid?: number;
	dust?: number;
}> = ({glowX = 50, glowY = 45, glow = 1, grid = 1, dust = 1}) => {
	const frame = useCurrentFrame();
	return (
		<AbsoluteFill style={{background: C.primaryDeep, overflow: 'hidden'}}>
			<AbsoluteFill
				style={{
					background: `radial-gradient(ellipse 60% 55% at ${glowX}% ${glowY}%, rgba(70,184,169,${0.16 * glow}) 0%, rgba(14,43,47,${0.9}) 45%, ${C.primaryDeep} 100%)`,
				}}
			/>
			{/* perspective grid floor */}
			<AbsoluteFill style={{perspective: 900, opacity: 0.5 * grid}}>
				<div
					style={{
						position: 'absolute',
						left: '-50%',
						width: '200%',
						top: '58%',
						height: '120%',
						transform: 'rotateX(72deg)',
						transformOrigin: '50% 0%',
						backgroundImage:
							'linear-gradient(rgba(241,241,236,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(241,241,236,0.07) 1px, transparent 1px)',
						backgroundSize: '80px 80px',
						backgroundPosition: `0px ${(frame * 1.2) % 80}px`,
						maskImage: 'linear-gradient(to bottom, rgba(0,0,0,1), rgba(0,0,0,0) 70%)',
					}}
				/>
			</AbsoluteFill>
			{/* dust */}
			<AbsoluteFill style={{opacity: dust}}>
				{Array.from({length: 46}, (_, i) => {
					const x = random(`x${i}`) * 1920;
					const y0 = random(`y${i}`) * 1080;
					const s = 1 + random(`s${i}`) * 2.6;
					const sp = 0.15 + random(`v${i}`) * 0.45;
					const y = (((y0 - frame * sp) % 1100) + 1100) % 1100;
					const tw = 0.25 + 0.35 * Math.sin(frame / 20 + i);
					return (
						<div
							key={i}
							style={{
								position: 'absolute',
								left: x + Math.sin(frame / 60 + i) * 12,
								top: y,
								width: s,
								height: s,
								borderRadius: 99,
								background: i % 5 === 0 ? C.accent : '#F1F1EC',
								opacity: tw * 0.6,
							}}
						/>
					);
				})}
			</AbsoluteFill>
			<AbsoluteFill
				style={{background: 'radial-gradient(ellipse 80% 80% at 50% 50%, transparent 55%, rgba(0,0,0,0.55) 100%)'}}
			/>
		</AbsoluteFill>
	);
};

/** Light, paper-like stage matching the dashboard background. */
export const LightStage: React.FC = () => {
	const frame = useCurrentFrame();
	return (
		<AbsoluteFill style={{background: C.background, overflow: 'hidden'}}>
			<AbsoluteFill
				style={{
					background: `radial-gradient(ellipse 55% 50% at ${50 + Math.sin(frame / 90) * 6}% 40%, rgba(70,184,169,0.13), transparent 70%)`,
				}}
			/>
			<AbsoluteFill
				style={{
					backgroundImage: 'radial-gradient(rgba(14,43,47,0.09) 1.2px, transparent 1.2px)',
					backgroundSize: '34px 34px',
					maskImage: 'radial-gradient(ellipse 70% 70% at 50% 50%, black, transparent)',
				}}
			/>
		</AbsoluteFill>
	);
};
