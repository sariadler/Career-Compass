import { useEffect, useState } from "react";
import {
  AbsoluteFill,
  Img,
  OffthreadVideo,
  Sequence,
  continueRender,
  delayRender,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { clips } from "./clip-timings";
import { seconds } from "./timing";

const ink = "#0E2B2F";
const ivory = "#F1F1EC";
const paper = "#F8F7F3";
const mint = "#46B8A9";

const useHeebo = () => {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const handle = delayRender("Heebo");
    const face = new FontFace(
      "Heebo",
      `url(${staticFile("fonts/Heebo-Variable.ttf")})`,
      { weight: "100 900" },
    );
    face
      .load()
      .then((loaded) => {
        document.fonts.add(loaded);
        setReady(true);
      })
      .finally(() => continueRender(handle));
  }, []);
  return ready;
};

const Compass = ({ size = 84, color = paper }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
    <circle cx="20" cy="20" r="18.5" fill="none" stroke={color} strokeOpacity="0.28" strokeWidth="1" />
    <circle cx="20" cy="20" r="14" fill="none" stroke={color} strokeOpacity="0.5" strokeWidth="1" strokeDasharray="0.6 3.1" />
    <path d="M20 4.5 L23.2 20 L20 22.5 L16.8 20 Z" fill={mint} />
    <path d="M20 35.5 L16.8 20 L20 17.5 L23.2 20 Z" fill={color} fillOpacity="0.55" />
    <circle cx="20" cy="20" r="1.8" fill={color} />
  </svg>
);

const Caption = ({ text }: { text: string }) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, 10], [0, 1], { extrapolateRight: "clamp" });
  const shift = interpolate(frame, [0, 10], [12, 0], { extrapolateRight: "clamp" });
  return (
    <div
      style={{
        position: "absolute",
        right: 48,
        bottom: 36,
        maxWidth: 980,
        opacity,
        transform: `translateY(${shift}px)`,
        background: "rgba(14,43,47,0.94)",
        color: paper,
        borderRadius: 18,
        padding: "15px 22px",
        fontFamily: "Heebo, sans-serif",
        fontSize: 32,
        fontWeight: 600,
        lineHeight: 1.35,
        direction: "rtl",
        textAlign: "right",
        borderRight: `5px solid ${mint}`,
      }}
    >
      {text}
    </div>
  );
};

const Stage = ({ children, tone = ivory }: { children: React.ReactNode; tone?: string }) => (
  <AbsoluteFill style={{ background: tone, fontFamily: "Heebo, sans-serif" }}>{children}</AbsoluteFill>
);

const Still = ({
  src,
  focus = "center",
}: {
  src: string;
  focus?: string;
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const scale = interpolate(frame, [0, durationInFrames], [1.04, 1.12], {
    extrapolateRight: "clamp",
  });
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "#F4F5F7" }}>
      <Img
        src={staticFile(src)}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          objectPosition: focus,
          transform: `scale(${scale})`,
        }}
      />
    </AbsoluteFill>
  );
};

const Opening = () => {
  const frame = useCurrentFrame();
  const line = interpolate(frame, [8, 36], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const problem = interpolate(frame, [16, 42], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const answer = interpolate(frame, [150, 178], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const rise = interpolate(frame, [150, 184], [28, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <Stage tone={ink}>
      <AbsoluteFill style={{ padding: "120px 120px 0", direction: "rtl" }}>
        <div style={{ width: 180 * line, height: 4, background: mint, borderRadius: 4 }} />
        <div style={{ marginTop: 36, color: mint, fontSize: 22, letterSpacing: "0.18em", opacity: problem }}>
          THE SKILL ANALYZER
        </div>
        <h1
          style={{
            margin: "28px 0 0",
            maxWidth: 1500,
            color: paper,
            fontSize: 68,
            fontWeight: 700,
            lineHeight: 1.25,
            opacity: problem,
          }}
        >
          הדרישות מפוזרות בין עשרות משרות.
          <br />
          קשה לדעת מה כדאי ללמוד השבוע.
        </h1>
      </AbsoluteFill>
      <div
        style={{
          position: "absolute",
          left: 80,
          right: 80,
          bottom: 72,
          opacity: answer,
          transform: `translateY(${rise}px)`,
          background: paper,
          color: ink,
          borderRadius: 28,
          padding: "28px 36px",
          display: "flex",
          alignItems: "center",
          gap: 28,
          direction: "rtl",
        }}
      >
        <div style={{ color: ink }}>
          <Compass size={72} color={ink} />
        </div>
        <div>
          <div style={{ fontFamily: "Georgia, serif", fontSize: 40, letterSpacing: "-0.03em" }}>Career Compass</div>
          <div style={{ marginTop: 6, fontSize: 28, fontWeight: 500, lineHeight: 1.4 }}>
            אוסף משרות אמיתיות, משווה אותן לפרופיל, ומצביע על הצעד הבא.
          </div>
        </div>
      </div>
    </Stage>
  );
};

const Closing = () => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [6, 24], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <Stage tone={ink}>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity }}>
        <Compass size={120} />
        <div style={{ marginTop: 28, color: paper, fontFamily: "Georgia, serif", fontSize: 54 }}>Career Compass</div>
        <div style={{ marginTop: 18, color: paper, fontSize: 40, fontWeight: 600, direction: "rtl" }}>
          הקריירה שלך, בכיוון הנכון
        </div>
        <div style={{ marginTop: 36, color: mint, fontSize: 22, letterSpacing: "0.08em" }}>
          n8n · JSearch · Gemini · Supabase · Gmail
        </div>
      </AbsoluteFill>
    </Stage>
  );
};

const Live = ({
  name,
  startFrom,
  zoom = 1,
}: {
  name: keyof typeof clips;
  startFrom: number;
  zoom?: number;
}) => (
  <AbsoluteFill style={{ background: ivory, overflow: "hidden" }}>
    <OffthreadVideo
      src={staticFile(`captures/${name}.webm`)}
      startFrom={startFrom}
      muted
      style={{
        width: "100%",
        height: "100%",
        objectFit: "cover",
        objectPosition: "center top",
        transform: `scale(${zoom})`,
        transformOrigin: "center top",
      }}
    />
  </AbsoluteFill>
);

const Titled = ({
  from,
  duration,
  title,
  children,
}: {
  from: number;
  duration: number;
  title?: string;
  children: React.ReactNode;
}) => (
  <Sequence from={from} durationInFrames={duration}>
    <AbsoluteFill>
      {children}
      {title ? <Caption text={title} /> : null}
    </AbsoluteFill>
  </Sequence>
);

export const Demo = () => {
  useHeebo();
  const home = clips.home.skipFrames;
  const onboard = clips.onboard.skipFrames;
  const matches = clips.matches.skipFrames;
  const skills = clips.skills.skipFrames;
  const plan = clips.plan.skipFrames;

  return (
    <AbsoluteFill style={{ background: ink }}>
      <Sequence durationInFrames={seconds(10)}>
        <Opening />
      </Sequence>

      <Titled from={seconds(10)} duration={seconds(6)} title="חמישה תהליכים פעילים, כל אחד עם תפקיד אחד">
        <Still src="stills/02-published-workflows.png" focus="center 58%" />
      </Titled>
      <Titled from={seconds(16)} duration={seconds(9)} title="שאילתה אחת ביום. סינון, ואז מניעת כפילויות">
        <Still src="stills/01-job-discovery-canvas.png" focus="18% 62%" />
      </Titled>
      <Titled from={seconds(25)} duration={seconds(8)} title="Gemini מחלץ דרישות. הציון מחושב בקוד ונשמר">
        <Still src="stills/01-job-discovery-canvas.png" focus="78% 48%" />
      </Titled>
      <Titled from={seconds(33)} duration={seconds(7)} title="בכל יום ראשון נבנה מסלול ממה שכבר שמור">
        <Still src="stills/05-weekly-plan-build.png" focus="center" />
      </Titled>

      <Titled from={seconds(40)} duration={seconds(15)} title="קובץ או קישור יוצרים טיוטה. הפרופיל המאושר נשאר עד אישור">
        <Live name="onboard" startFrom={onboard} />
      </Titled>

      <Titled from={seconds(55)} duration={seconds(8)} title="המצפן מצביע על סדר הלמידה שנשמר">
        <Live name="home" startFrom={home} zoom={1.6} />
      </Titled>
      <Titled from={seconds(63)} duration={seconds(6)} title="אפשר לעבור בין התחנות. זו לא מדידה חדשה">
        <Live name="home" startFrom={home + seconds(8)} zoom={1.6} />
      </Titled>
      <Titled from={seconds(69)} duration={seconds(8)} title="בוחרים משרה ורואים ממה מורכב הציון">
        <Live name="matches" startFrom={matches} />
      </Titled>
      <Titled from={seconds(77)} duration={seconds(13)} title="הציון נשען על עדות מהמודעה. זו לא הסתברות לקבלה">
        <Live name="matches" startFrom={matches + seconds(8)} />
      </Titled>

      <Titled from={seconds(90)} duration={seconds(8)} title="המפה נגזרת מהמשרות השמורות, לא מתמונת שוק">
        <Live name="skills" startFrom={skills} />
      </Titled>
      <Titled from={seconds(98)} duration={seconds(8)} title="חוזקות עם עדות, ופערים במשרות הרלוונטיות">
        <Live name="skills" startFrom={skills + seconds(8)} />
      </Titled>
      <Titled from={seconds(106)} duration={seconds(7)} title="תקציב של 8 שעות, ואתגר מעשי אחד">
        <Live name="plan" startFrom={plan} />
      </Titled>
      <Titled from={seconds(113)} duration={seconds(12)} title="React ראשון, עם קישור לתיעוד הרשמי">
        <Live name="plan" startFrom={plan + seconds(7)} />
      </Titled>

      <Titled from={seconds(125)} duration={seconds(12)} title="ההיסטוריה שומרת תרגול בנפרד מציון ההתאמה">
        <Live name="plan" startFrom={plan + seconds(19)} />
      </Titled>
      <Titled from={seconds(137)} duration={seconds(13)} title="ניסוח לקורות החיים רק מעדות, ורק אחרי אישור">
        <Live name="plan" startFrom={plan + seconds(31)} />
      </Titled>

      <Titled from={seconds(150)} duration={seconds(7)} title="דוח אחד בשבוע. אותו שבוע לא נשלח פעמיים">
        <Still src="stills/04-weekly-report-and-send.png" focus="70% center" />
      </Titled>
      <Sequence from={seconds(157)} durationInFrames={seconds(8)}>
        <Closing />
      </Sequence>
    </AbsoluteFill>
  );
};
