import React from 'react';
import {Audio} from '@remotion/media';
import {linearTiming, TransitionSeries} from '@remotion/transitions';
import {AbsoluteFill, Sequence, staticFile} from 'remotion';
import {zoomThrough} from './components/zoomThrough';
import {Closing} from './scenes/Closing';
import {Engine} from './scenes/Engine';
import {Matches} from './scenes/Matches';
import {Opening} from './scenes/Opening';
import {Plan} from './scenes/Plan';
import {Problem} from './scenes/Problem';
import {ProductReveal} from './scenes/ProductReveal';
import {Profile} from './scenes/Profile';
import {Report} from './scenes/Report';
import {Skills} from './scenes/Skills';
import {Workflows} from './scenes/Workflows';

const T = 18; // transition length
export const SCENES = [
	{name: 'Opening', d: 225, C: Opening},
	{name: 'Problem', d: 180, C: Problem},
	{name: 'ProductReveal', d: 200, C: ProductReveal},
	{name: 'Profile', d: 240, C: Profile},
	{name: 'Engine', d: 400, C: Engine},
	{name: 'Workflows', d: 280, C: Workflows},
	{name: 'Matches', d: 330, C: Matches},
	{name: 'Skills', d: 300, C: Skills},
	{name: 'Plan', d: 320, C: Plan},
	{name: 'Report', d: 180, C: Report},
	{name: 'Closing', d: 160, C: Closing},
];
export const FULL_FRAMES = SCENES.reduce((a, s) => a + s.d, 0) - T * (SCENES.length - 1);
export const sceneStart = (i: number) => SCENES.slice(0, i).reduce((a, s) => a + s.d - T, 0);


/** The full 88-second launch film. */
export const Full: React.FC = () => {
	return (
		<AbsoluteFill style={{background: '#081B1E'}}>
			<TransitionSeries>
				{SCENES.flatMap((s, i) => {
					const seq = (
						<TransitionSeries.Sequence key={s.name} name={s.name} durationInFrames={s.d}>
							<s.C />
						</TransitionSeries.Sequence>
					);
					return i === 0
						? [seq]
						: [<TransitionSeries.Transition key={`t${i}`} presentation={zoomThrough()} timing={linearTiming({durationInFrames: T})} />, seq];
				})}
			</TransitionSeries>

			<Audio name="Score" src={staticFile('music/full.wav')} volume={0.85} />
			<Sequence name="SFX needle" from={26} layout="none">
				<Audio src={staticFile('sfx/whoosh.wav')} volume={0.35} />
			</Sequence>
			{SCENES.slice(1).map((s, i) => (
				<Sequence key={s.name} name={`SFX → ${s.name}`} from={sceneStart(i + 1) - 3} layout="none">
					<Audio src={staticFile('sfx/whoosh.wav')} volume={0.32} />
				</Sequence>
			))}
			<Sequence name="SFX mail" from={sceneStart(9) + 22} layout="none">
				<Audio src={staticFile('sfx/ding.wav')} volume={0.12} />
			</Sequence>
			<Sequence name="SFX challenge done" from={sceneStart(8) + 150} layout="none">
				<Audio src={staticFile('sfx/switch.wav')} volume={0.15} />
			</Sequence>
			<Sequence name="SFX profile approved" from={sceneStart(3) + 200} layout="none">
				<Audio src={staticFile('sfx/switch.wav')} volume={0.15} />
			</Sequence>
		</AbsoluteFill>
	);
};
