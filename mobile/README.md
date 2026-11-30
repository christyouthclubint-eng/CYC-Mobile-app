# CYC mobile app

Expo (SDK 58) app for CYC members: home, events, chapter, group chats and
direct messages, departments, sermons with a player, courses with lessons
and quizzes, certificates, dues and giving (Paystack), search, notifications
and profile. It talks to the FastAPI backend in
`../backend` (see `../backend/docs/mobile-api.md`).

## Run it

1. Start the backend (from `../backend`): `uvicorn app.main:app --host 0.0.0.0 --port 8000`.
   `--host 0.0.0.0` lets your phone reach it over Wi-Fi.
2. Tell the app where the API is. Copy `.env.example` to `.env` and set
   `EXPO_PUBLIC_API_URL` to your computer's local IP, for example
   `http://192.168.1.20:8000`. (On Windows, `ipconfig` shows it as "IPv4 Address".)
3. Install and start:

   ```bash
   npm install
   npx expo start
   ```

   Scan the QR code with Expo Go on your phone, or press `w` for the web preview.

## Checks

```bash
npx tsc --noEmit   # types
npx expo lint      # lint
```

## Where things are

| Path | What |
|---|---|
| `App.tsx`, `index.ts` | Entry point and providers |
| `src/navigation` | React Navigation: the stack, the tab bar, deep links (`RootNavigator.tsx`, `types.ts`) |
| `src/screens` | Every screen: sign-in and onboarding, Home, Learn, Community, Events, Donate, Profile, chats, chapter, courses, sermons, certificates, settings, About CYC |
| `src/components` | Shared UI (`ui.tsx`, `forms.tsx`, `tiles.tsx`, `states.tsx`), dialogs, mini player |
| `src/data/models.ts` | Turns API data into what the cards show (sermons, courses, events) |
| `src/theme` | Colours, fonts, light and dark mode |
| `src/lib` | API client and sign-in (`api.ts`, `auth.tsx`), chat, payments helpers, audio player, downloads, push, location |

## Notes

- **Light and dark mode** follow the phone's setting.
- **Push notifications** need an EAS project: run `npx eas-cli init` once, then
  build with EAS. Push doesn't work in Expo Go on Android. On the server set
  `PUSH_PROVIDER=expo` and run the notifications worker.
- **Live meetings** need a video provider on the server (`VIDEO_PROVIDER`).
  Until one is set, Join meeting explains that video isn't on yet.
- **Chats** (country group, CYC International, direct messages) check for new
  messages every few seconds while open. Photos, videos and voice notes need
  S3 on the server. The app asks for the microphone only when recording a
  voice note. See `../backend/docs/payments-and-chat.md`.
- **Donate** pays dues and gifts through Paystack. Set `PAYSTACK_SECRET_KEY`
  and `PAYMENT_CALLBACK_URL` on the server; until then the tab says online
  giving isn't on. The app's `cyc://payment-complete` link brings members
  back after paying.
- **Departments:** joining is instant, one department at a time.
- **Sermons** play from the uploaded file or the external link. Downloads are
  stored on the phone (Profile → Downloads).
- **Design:** the react-native-ui screens (Bricolage Grotesque + Plus Jakarta
  Sans, Ionicons). Colours are in `src/theme/palette.ts`, shared parts in
  `src/components/ui.tsx`.
- **Continue as guest** lets people browse chapters, events, sermons and
  courses without an account. Anything that needs an account (registering,
  joining, saving, posting) asks them to create one.
- **Interest groups** (Music, Drama, Technology…) are a preview stored on the
  phone only (`src/lib/groups.ts`). They need a backend before launch.
- **About CYC and the anthem** use placeholder text in `src/lib/content.ts`.
  Replace the [bracketed] text with CYC's real content.
- **Privacy** explains what other members see. Choosing who can see your
  profile needs backend support.
- **Language** is English only for now.
- **Certificates** have a number and QR code; anyone can check one at
  Verify a certificate (no sign-in) or `GET /api/v1/certificates/verify/{number}`.
