import React from 'react';
import {Audio} from '@remotion/media';
import {linearTiming, TransitionSeries} from '@remotion/transitions';
import {AbsoluteFill, Sequence, staticFile, useVideoConfig} from 'remotion';
import {zoomThrough} from './components/zoomThrough';
import {Opening} from './scenes/Opening';
import {ProductReveal} from './scenes/ProductReveal';

export const TEASER_FRAMES = 225 + 240 - 20;

/** 15-second test cut: cinematic opening + product reveal. */
export const Teaser: React.FC = () => {
	const {fps} = useVideoConfig();
	return (
		<AbsoluteFill style={{background: '#081B1E'}}>
			<TransitionSeries>
				<TransitionSeries.Sequence name="Opening" durationInFrames={225}>
					<Opening />
				</TransitionSeries.Sequence>
				<TransitionSeries.Transition presentation={zoomThrough()} timing={linearTiming({durationInFrames: 20})} />
				<TransitionSeries.Sequence name="Product reveal" durationInFrames={240}>
					<ProductReveal />
				</TransitionSeries.Sequence>
			</TransitionSeries>

			<Audio name="Score" src={staticFile('music/teaser.wav')} volume={0.9} />
			<Sequence name="SFX needle" from={Math.round(0.85 * fps)} layout="none">
				<Audio src={staticFile('sfx/whoosh.wav')} volume={0.35} />
			</Sequence>
			<Sequence name="SFX transition" from={203} layout="none">
				<Audio src={staticFile('sfx/whoosh.wav')} volume={0.45} />
			</Sequence>
			<Sequence name="SFX card" from={205 + 54} layout="none">
				<Audio src={staticFile('sfx/switch.wav')} volume={0.12} />
			</Sequence>
			<Sequence name="SFX stats" from={205 + 74} layout="none">
				<Audio src={staticFile('sfx/switch.wav')} volume={0.1} />
			</Sequence>
		</AbsoluteFill>
	);
};
