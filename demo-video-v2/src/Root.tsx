import React from 'react';
import {Composition} from 'remotion';
import {Full, FULL_FRAMES, SCENES} from './Full';
import {Teaser, TEASER_FRAMES} from './Teaser';

export const RemotionRoot: React.FC = () => {
	return (
		<>
			<Composition id="CareerCompassLaunch" component={Full} durationInFrames={FULL_FRAMES} fps={30} width={1920} height={1080} />
			<Composition id="Teaser" component={Teaser} durationInFrames={TEASER_FRAMES} fps={30} width={1920} height={1080} />
			{SCENES.map((s) => (
				<Composition key={s.name} id={`Scene-${s.name}`} component={s.C} durationInFrames={s.d} fps={30} width={1920} height={1080} />
			))}
		</>
	);
};
