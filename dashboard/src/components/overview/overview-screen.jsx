import { useState } from "react";
import { useCompass } from "@/components/compass-provider";
import { ProfileOnboarding } from "@/components/profile/profile-onboarding";
import { ProfileReview } from "@/components/profile/profile-review";
import { ProfileSummary } from "@/components/profile/profile-summary";
import { Collapsible } from "@/components/shared/primitives";
import { CompassHero } from "./compass-hero";
import { JobsOverview, NextOpportunity, WeeklyChallengeCard } from "./overview-cards";
function ProfileSection() {
  const { data, profileMode, draft, draftOrigin } = useCompass();
  const [flash, setFlash] = useState(null);
  if (profileMode === "review" && draft) {
    return <ProfileReview key={draftOrigin + draft.body.projects.length} initial={draft} fromAnalysis={draftOrigin === "analysis"} onSaved={setFlash} />;
  }
  if (profileMode === "onboarding" || !data.profile) return <ProfileOnboarding />;
  return <ProfileSummary profile={data.profile} flash={flash} />;
}
function OverviewScreen() {
  const { data, profileMode } = useCompass();
  return <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 md:gap-8 md:px-8 md:py-10">
      <header className="rise-in flex flex-col gap-2">
        <p className="text-sm font-medium text-brand">הצעד הבא</p>
        <h1 className="text-balance text-3xl font-bold text-primary md:text-5xl">הקריירה שלך, בכיוון הנכון</h1>
        <p className="max-w-2xl text-pretty leading-relaxed text-muted-foreground">
          {data.profile ? "\u05D4\u05DE\u05E6\u05E4\u05DF \u05DE\u05DB\u05D9\u05E8 \u05D0\u05EA \u05D4\u05E4\u05E8\u05D5\u05E4\u05D9\u05DC \u05E9\u05DC\u05DA, \u05D5\u05DE\u05E6\u05D1\u05D9\u05E2 \u05E2\u05DC \u05D4\u05E6\u05E2\u05D3 \u05D4\u05D1\u05D0 \u05DE\u05EA\u05D5\u05DA \u05D4\u05DE\u05E9\u05E8\u05D5\u05EA \u05E9\u05E0\u05E9\u05DE\u05E8\u05D5." : "\u05D4\u05DE\u05E9\u05E8\u05D5\u05EA \u05E9\u05E0\u05D0\u05E1\u05E4\u05D5 \u05DB\u05D1\u05E8 \u05DE\u05E6\u05D1\u05D9\u05E2\u05D5\u05EA \u05E2\u05DC \u05D4\u05E6\u05E2\u05D3 \u05D4\u05D1\u05D0. \u05E4\u05E8\u05D5\u05E4\u05D9\u05DC \u05D0\u05D9\u05E9\u05D9 \u05D9\u05D7\u05D3\u05D3 \u05D0\u05EA \u05D4\u05DB\u05D9\u05D5\u05D5\u05DF."}
        </p>
      </header>

      {data.profile && profileMode === "summary" ? <div className="rise-in [animation-delay:80ms]">
        <CompassHero />
      </div> : null}

      <div className="rise-in [animation-delay:120ms]">
        <ProfileSection />
      </div>

      {!(data.profile && profileMode === "summary") ? <div className="rise-in [animation-delay:160ms]">
        <CompassHero />
      </div> : null}

      <div className="rise-in grid gap-6 [animation-delay:240ms] md:grid-cols-2">
        <NextOpportunity />
        <WeeklyChallengeCard />
      </div>

      <div className="rise-in [animation-delay:320ms]">
        <JobsOverview />
      </div>

      <Collapsible title="איך המערכת מחשבת את ההמלצות">
        <ul className="flex list-disc flex-col gap-2 ps-5">
          {data.methodology_notes_he.map((n) => <li key={n}>{n}</li>)}
          <li>ציון ההתאמה וציון הלמידה הם סדר עדיפות אישי, לא סיכוי להתקבל לעבודה.</li>
          {!data.weekly_plan && <li>תוכנית בדיקה ריקה לא מוצגת כמסלול.</li>}
        </ul>
      </Collapsible>
    </div>;
}
export {
  OverviewScreen
};
