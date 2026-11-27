# Vantage Dating — React Native (Expo)

Native app that mirrors **all Capacitor mobile routes** from `datingApp-mobile/src/routes/mobileRoutes.jsx` and uses `/api/mobile/*`.

## Run

```bash
cd datingApp-rn
npm start
```

Set `EXPO_PUBLIC_API_URL` in `.env` (simulator: `http://localhost:5001`, device: LAN IP).

## Route parity (Capacitor → RN)

| Capacitor path | RN screen |
|---|---|
| `/` | Welcome |
| `/login` | Login |
| `/register` | Register |
| `/signup-email` | SignupEmail |
| `/auth/check-email` | CheckEmail |
| `/auth/login-callback` | LoginCallback |
| `/auth/google-callback` | GoogleCallback |
| `/stripe-return` | StripeReturn |
| `/help` `/terms` `/privacy` `/refund` `/safety` `/about` | Legal screens |
| `/contact` | → Help |
| `/complete-profile` | CompleteProfile |
| `/dashboard` | Discover (tab) |
| `/profile/:id` | Profile |
| `/profile/me` | MyProfile |
| `/inbox` | Inbox (tab) |
| `/vip` | Vip |
| `/compose-email` | ComposeEmail |
| *(chat thread)* | Chat |

Source of truth map: `src/navigation/routeMap.ts`

## Still deeper vs Capacitor UI

These routes exist and call the real APIs, but some Capacitor polish remains:

- Full registration wizard / photo manager
- Agora voice/video + Agora Chat SDK
- Gift catalog purchase UI / credit packs
- Stories / presents shop / rich VIP checkout

## Deep links

Scheme: `com.vantagedating.app`  
Also: `https://app.vantagedating.com/auth/...`
