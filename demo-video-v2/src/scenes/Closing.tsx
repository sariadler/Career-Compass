import React from 'react';
import {AbsoluteFill, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {Compass} from '../components/Compass';
import {DarkStage} from '../components/Stage';
import {KineticLine} from '../components/ui';
import {C, fraunces, heebo, tween} from '../theme';

const TOOLS = ['JSearch', 'n8n', 'Gemini', 'Supabase', 'React', 'Gmail'];

/** 82–88s — branded ending. */
export const Closing: React.FC = () => {
	const frame = useCurrentFrame();
	const {fps, durationInFrames} = useVideoConfig();
	const settle = spring({frame: frame - 4, fps, config: {damping: 12, stiffness: 60}});
	const draw = tween(frame, [0, 40], [0.2, 1]);
	const word = tween(frame, [18, 50], [0, 1]);
	const out = tween(frame, [durationInFrames - 14, durationInFrames], [1, 0]);

	return (
		<AbsoluteFill style={{opacity: out}}>
			<DarkStage glow={1.3} glowY={40} grid={0.7} />
			<AbsoluteFill style={{alignItems: 'center'}}>
				<div style={{marginTop: 110, scale: `${0.9 + settle * 0.1}`}}>
					<Compass size={250} draw={draw} needle={-200 + 200 * settle} needleIn={1} glow={settle} />
				</div>
				<div
					dir="ltr"
					style={{
						marginTop: 34,
						fontFamily: fraunces,
						fontWeight: 500,
						fontSize: 124,
						lineHeight: 1,
						color: '#F1F1EC',
						opacity: word,
						letterSpacing: `${(1 - word) * 0.2 - 0.015}em`,
						filter: `blur(${(1 - word) * 14}px)`,
					}}
				>
					Career Compass
				</div>
				<div dir="ltr" style={{marginTop: 22, fontFamily: heebo, fontSize: 24, fontWeight: 500, letterSpacing: '0.42em', color: C.accent, opacity: word}}>
					AI CAREER NAVIGATOR
				</div>
				<KineticLine text="הקריירה שלך, בכיוון הנכון" start={40} stagger={5} size={60} weight={500} accentWords={['בכיוון', 'הנכון']} style={{marginTop: 34}} />
				<div dir="ltr" style={{display: 'flex', gap: 14, marginTop: 50}}>
					{TOOLS.map((t, i) => (
						<div
							key={t}
							style={{
								padding: '8px 20px',
								borderRadius: 99,
								border: '1px solid rgba(241,241,236,0.2)',
								fontFamily: fraunces,
								fontSize: 22,
								color: 'rgba(241,241,236,0.75)',
								opacity: tween(frame, [70 + i * 4, 84 + i * 4], [0, 1]),
							}}
						>
							{t}
						</div>
					))}
				</div>
				<div dir="ltr" style={{marginTop: 26, fontFamily: heebo, fontSize: 20, letterSpacing: '0.2em', color: 'rgba(241,241,236,0.45)', opacity: tween(frame, [96, 112], [0, 1])}}>
					PLACE-IL · AI PLAYGROUND
				</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
