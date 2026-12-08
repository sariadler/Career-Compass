import {loadFont as loadHeebo} from '@remotion/google-fonts/Heebo';
import {loadFont as loadFraunces} from '@remotion/google-fonts/Fraunces';
import {Easing, interpolate} from 'remotion';

// Fonts used by the real dashboard (dashboard/index.html): Heebo + Fraunces.
export const heebo = loadHeebo('normal', {
	weights: ['300', '400', '500', '700', '800'],
	subsets: ['hebrew', 'latin'],
}).fontFamily;

export const fraunces = loadFraunces('normal', {
	weights: ['400', '500', '600'],
	subsets: ['latin'],
}).fontFamily;

// Palette from dashboard/src/styles.css
export const C = {
	primary: '#0E2B2F',
	primaryDeep: '#081B1E',
	accent: '#46B8A9',
	background: '#F1F1EC',
	card: '#FFFFFF',
	foreground: '#182124',
	brand: '#0F5E56',
	accentSoft: '#E3F2EF',
	border: '#DCDDD5',
	muted: '#435255',
	secondary: '#E6E7E0',
	warning: '#923D49',
} as const;

export const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);
export const EASE_IN_OUT = Easing.bezier(0.65, 0, 0.35, 1);
export const EASE_IN = Easing.bezier(0.7, 0, 0.84, 0);

/** Clamped interpolate with a cinematic ease-out by default. */
export const tween = (
	frame: number,
	range: [number, number],
	out: [number, number],
	easing: (t: number) => number = EASE_OUT,
) =>
	interpolate(frame, range, out, {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
		easing,
	});
