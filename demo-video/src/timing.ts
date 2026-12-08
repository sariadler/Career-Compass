export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;

export const seconds = (value: number) => Math.round(value * FPS);

export const chapters = [
  { id: "open", frames: seconds(10) },
  { id: "automation", frames: seconds(30) },
  { id: "person", frames: seconds(15) },
  { id: "dashboard", frames: seconds(35) },
  { id: "learning", frames: seconds(35) },
  { id: "growth", frames: seconds(25) },
  { id: "close", frames: seconds(15) },
] as const;

export const DURATION = chapters.reduce((sum, chapter) => sum + chapter.frames, 0);
