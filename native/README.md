# Smudge באפליקציות של אפל ושל Google

התיקייה הזאת עוטפת את האתר (התיקייה שמעליה) באפליקציה ל-App Store ול-Google Play, בעזרת [Capacitor](https://capacitorjs.com).
אין עותק נפרד של האפליקציה: כל שינוי באתר נכנס לאפליקציות בבנייה הבאה.

- מזהה האפליקציה בשתי החנויות: `com.pagebypage.smudge` (אפשר לשנות עד ההעלאה הראשונה, אחר כך הוא קבוע).
- הקבצים נכנסים לתוך האפליקציה, כך שהיא עובדת בלי רשת ולא פונה לאתר.
- "לשמור את העמוד כתמונה" פותח באפליקציה את חלון השיתוף של המכשיר (שמירה לגלריה, לקבצים וכו׳).
- `assets/`: המקור של האייקון ומסך הפתיחה. אחרי שינוי: `npm run icons`.

## בנייה בענן (בלי Mac)

הבנייה רצה ב-GitHub Actions (`.github/workflows/store-apps.yml`), בחינם כל עוד המאגר ציבורי.
בלי סודות היא רק בודקת ששתי האפליקציות נבנות ומשאירה קובץ APK לניסיון על טלפון אנדרואיד (Actions ← הריצה ← Artifacts).

### Google Play: מפתח העלאה

פעם אחת, במחשב שיש בו Java (למשל עם Android Studio):

```
keytool -genkeypair -v -keystore smudge-upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
```

לשמור את הקובץ והסיסמה במקום בטוח, מחוץ למאגר. ב-GitHub: Settings ← Secrets and variables ← Actions, להוסיף:

| שם | ערך |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | תוכן הקובץ ב-base64 (ב-Windows: `certutil -encodenull smudge-upload.jks out.txt`, בלי שורות BEGIN/END) |
| `ANDROID_KEYSTORE_PASSWORD` | הסיסמה של הקובץ |
| `ANDROID_KEY_ALIAS` | `upload` |
| `ANDROID_KEY_PASSWORD` | הסיסמה של המפתח |

מאז, כל ריצה משאירה גם `smudge-google-play-bundle` (קובץ ‎.aab) להעלאה ל-Play Console.

### App Store: שליחה ל-TestFlight

אחרי שחשבון Apple Developer פעיל, וב-App Store Connect נוצרה אפליקציה עם המזהה `com.pagebypage.smudge`:
App Store Connect ← Users and Access ← Integrations ← App Store Connect API ← מפתח חדש עם הרשאת App Manager. להוסיף כסודות:

| שם | ערך |
|---|---|
| `APPSTORE_API_KEY_ID` | Key ID |
| `APPSTORE_API_ISSUER_ID` | Issuer ID |
| `APPSTORE_API_KEY_P8` | כל התוכן של קובץ ה-‎.p8 |
| `APPLE_TEAM_ID` | Team ID (developer.apple.com ← Membership) |

מאז, כל ריצה בונה וחותמת את האפליקציה ושולחת אותה ל-TestFlight. ההגשה לבדיקה של אפל נעשית ב-App Store Connect.

## מקומית

צריך Node 24. האייפון נבנה רק ב-Mac עם Xcode; האנדרואיד בכל מחשב עם Android Studio.

```
cd native
npm ci
npm run sync          # מעתיק את האתר ל-www ומעדכן את שני הפרויקטים
npx cap open android  # או: npx cap open ios
```
