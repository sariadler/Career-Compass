import React from 'react';
import {AbsoluteFill, random, useCurrentFrame} from 'remotion';
import {DarkStage} from '../components/Stage';
import {KineticLine} from '../components/ui';
import {C, fraunces, heebo, tween} from '../theme';

// Real jobs stored by the system (submission/הסבר-Career-Compass.md).
const JOBS: [string, string][] = [
	['Cellebrite', 'Associate Software Engineer'],
	['NetApp', 'Junior UI Engineer'],
	['Mobileye', 'C++ Software Engineer'],
	['Motorola Solutions', 'SW Developer'],
	['Adte', 'Junior Full-Stack Developer'],
	['Applied Materials', 'Full-Stack Developer'],
	['Varonis', 'Software Engineer - O365'],
	['Bay AI', 'Backend Developer'],
	['Siemens EDA', 'C++ Software Engineer with Qt'],
	['AllCloud', 'Backend Developer'],
	['Deloitte', 'Backend Developer'],
	['HiBob', 'Backend Engineer'],
	['Amazon', 'Software Development Engineer 2027'],
	['Cisco', 'Junior Software Engineer'],
	['ZEDGE', 'Junior Full Stack Engineer'],
];
// Requirements that appear in the stored jobs (dashboard skills screen).
const TAGS = ['React', 'C++', 'Python', 'TypeScript', 'Kubernetes', 'AWS', 'Go', 'Redis', 'CI/CD', 'NestJS', 'Linux', 'Git', 'Kotlin', 'Android', 'ClickHouse', 'Objective-C'];

type Item = {kind: 'job' | 'tag'; i: number; x: number; y: number; z0: number; speed: number; rot: number};
const ITEMS: Item[] = [
	...JOBS.flatMap((_, i) => [0, 1].map((k) => ({kind: 'job' as const, i, k}))).map(({i, k}, n) => ({
		kind: 'job' as const,
		i,
		x: (random(`jx${n}`) - 0.5) * 2600,
		y: (random(`jy${n}`) - 0.5) * 1300,
		z0: -3400 + random(`jz${n}`) * 3200 + k * 0,
		speed: 9 + random(`js${n}`) * 6,
		rot: (random(`jr${n}`) - 0.5) * 16,
	})),
	...TAGS.concat(TAGS).map((_, n) => ({
		kind: 'tag' as const,
		i: n % TAGS.length,
		x: (random(`tx${n}`) - 0.5) * 2400,
		y: (random(`ty${n}`) - 0.5) * 1200,
		z0: -3400 + random(`tz${n}`) * 3200,
		speed: 10 + random(`ts${n}`) * 8,
		rot: (random(`tr${n}`) - 0.5) * 20,
	})),
];

/** 07–13s — the flood: dozens of postings and requirements rushing at the viewer. */
export const Problem: React.FC = () => {
	const frame = useCurrentFrame();
	const scrim = tween(frame, [60, 100], [0, 0.55]);
	return (
		<AbsoluteFill>
			<DarkStage glow={0.7} grid={0.5} />
			<AbsoluteFill style={{perspective: 1100}}>
				<div style={{position: 'absolute', left: 960, top: 540, transformStyle: 'preserve-3d'}}>
					{ITEMS.map((it, n) => {
						const z = it.z0 + frame * it.speed;
						const o = Math.min(1, (z + 3400) / 900) * (z > 250 ? Math.max(0, 1 - (z - 250) / 250) : 1);
						if (o <= 0) return null;
						const depthBlur = z < -1600 ? Math.min(6, (-1600 - z) / 250) : 0;
						const common: React.CSSProperties = {
							position: 'absolute',
							transform: `translate3d(${it.x}px, ${it.y}px, ${z}px) translate(-50%, -50%) rotate(${it.rot}deg)`,
							opacity: o,
							filter: depthBlur ? `blur(${depthBlur}px)` : undefined,
							whiteSpace: 'nowrap',
						};
						if (it.kind === 'tag') {
							const hot = it.i < 4;
							return (
								<div
									key={n}
									dir="ltr"
									style={{
										...common,
										padding: '10px 24px',
										borderRadius: 999,
										fontFamily: fraunces,
										fontSize: 34,
										background: hot ? C.accent : 'rgba(14,43,47,0.9)',
										color: hot ? C.primary : '#F1F1EC',
										border: `1px solid ${hot ? C.accent : 'rgba(241,241,236,0.25)'}`,
									}}
								>
									{TAGS[it.i]}
								</div>
							);
						}
						const [co, title] = JOBS[it.i];
						return (
							<div
								key={n}
								dir="ltr"
								style={{
									...common,
									width: 420,
									padding: '22px 26px',
									borderRadius: 22,
									background: '#fff',
									boxShadow: '0 30px 60px -20px rgba(0,0,0,0.5)',
									fontFamily: heebo,
								}}
							>
								<div style={{fontFamily: fraunces, fontSize: 20, color: C.muted}}>{co}</div>
								<div style={{fontSize: 26, fontWeight: 700, color: C.primary, overflow: 'hidden', textOverflow: 'ellipsis'}}>{title}</div>
								<div style={{display: 'flex', gap: 8, marginTop: 12}}>
									{[0, 1, 2].map((k) => (
										<div key={k} style={{height: 10, width: 60 + ((it.i * 13 + k * 29) % 50), borderRadius: 9, background: k === 0 ? C.accentSoft : C.secondary}} />
									))}
								</div>
							</div>
						);
					})}
				</div>
			</AbsoluteFill>
			<AbsoluteFill style={{background: `radial-gradient(ellipse 50% 40% at 50% 50%, rgba(8,27,30,${scrim + 0.2}), rgba(8,27,30,${scrim * 0.4}) 100%)`}} />
			<AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', gap: 20}}>
				<KineticLine text="עשרות משרות. דרישות שונות." start={10} stagger={4} size={92} weight={800} style={{textShadow: '0 10px 40px rgba(0,0,0,0.6)'}} />
				<KineticLine
					text="מה באמת כדאי ללמוד עכשיו?"
					start={62}
					stagger={5}
					size={70}
					weight={500}
					color="rgba(241,241,236,0.85)"
					accentWords={['ללמוד', 'עכשיו?']}
					style={{textShadow: '0 10px 40px rgba(0,0,0,0.6)'}}
				/>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
