# הפקת סרטון ההדגמה (גרסה 1)

> הסרטון שהוגש מופק עכשיו מ-`demo-video-v2`. התיקייה הזו נשמרת כגרסה הקודמת. ההקלטות שלה הן המקור לצילומי הממשק בגרסה 2, ואינן נשמרות ב-Git.

התיקייה הזו הפיקה את הגרסה הקודמת של `submission/Career-Compass-Demo.mp4`. היא לא חלק מהדשבורד.

ההקלטה נעשית מול הדשבורד המקומי ב-`http://127.0.0.1:5173`. הסקריפט לא שולח מייל, לא מפעיל איסוף משרות, ולא שומר פרופיל או תיעוד למידה. בקשות כתיבה ל-`/api/learning`, `/api/profile` ו-`/api/report` נחסמות בדפדפן ההקלטה.

```powershell
npm install
npx playwright install chromium
npm run record
npm run render
```

תסריט הקריינות נמצא ב-`submission/Career-Compass-Demo-narration.md`.
