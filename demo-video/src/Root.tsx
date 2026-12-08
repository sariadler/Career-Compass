import { Composition } from "remotion";
import { Demo } from "./Demo";
import { DURATION, FPS, HEIGHT, WIDTH } from "./timing";

export const RemotionRoot = () => {
  return (
    <Composition
      id="Demo"
      component={Demo}
      durationInFrames={DURATION}
      fps={FPS}
      width={WIDTH}
      height={HEIGHT}
    />
  );
};
