import React from 'react';
import {AbsoluteFill} from 'remotion';
import type {TransitionPresentation, TransitionPresentationComponentProps} from '@remotion/transitions';

type Props = {strength?: number};

/** Camera "flies through" the outgoing scene while the next one settles in from depth. */
const ZoomThroughPresentation: React.FC<TransitionPresentationComponentProps<Props>> = ({
	children,
	presentationDirection,
	presentationProgress: p,
	passedProps,
}) => {
	const k = passedProps.strength ?? 1;
	const e = p * p * (3 - 2 * p);
	if (presentationDirection === 'exiting') {
		return (
			<AbsoluteFill style={{scale: `${1 + e * 0.5 * k}`, opacity: 1 - e, filter: `blur(${e * 14}px)`}}>{children}</AbsoluteFill>
		);
	}
	return (
		<AbsoluteFill style={{scale: `${0.88 + e * 0.12}`, opacity: e, filter: `blur(${(1 - e) * 12}px)`}}>{children}</AbsoluteFill>
	);
};

export const zoomThrough = (props: Props = {}): TransitionPresentation<Props> => ({
	component: ZoomThroughPresentation,
	props,
});
