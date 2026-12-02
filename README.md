# Vantage Dating — React Native (Expo)

Native app that mirrors **all Capacitor mobile routes** from `datingApp-mobile/src/routes/mobileRoutes.jsx` and uses `/api/mobile/*`.

## Run

```bash
cd datingApp-rn
npm start
```

Set `EXPO_PUBLIC_API_URL` in `.env` to `-datingApp-backend-mobile` (simulator: `http://localhost:5002`, device: LAN IP).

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

## Registration (parity with Cap/web)

`RegistrationWizard` mirrors Capacitor steps:

0. Account (email + password)  
1. About you (name, gender, seeking, birthday, hometown)  
2. Bio  
3. Ideal partner  
4. Interests  
5. Photos (1 profile + 2 gallery)

Used by **Register** and **Complete profile**.

## Still deeper vs Capacitor UI

These routes exist and call the real APIs, but some Capacitor polish remains:

- Agora voice/video + Agora Chat SDK
- Rich VIP checkout / credit packs polish
- Stories

## Deep links

Scheme: `com.vantagedating.app`  
Also: `https://app.vantagedating.com/auth/...`
