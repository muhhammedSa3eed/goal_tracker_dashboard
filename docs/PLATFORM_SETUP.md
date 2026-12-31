# Connecting YouTube and Instagram

One-time setup, done by the owner. Put every value in `.env.local` yourself, never
in chat or in Git, then restart the app. Until a platform's keys are present, its
**Connect** button stays disabled.

## 1. App settings

```bash
# The exact address you open the app at. Both must match.
APP_BASE_URL="http://localhost:3000"
BETTER_AUTH_URL="http://localhost:3000"

# 32 random bytes; generate them with the command below.
TOKEN_ENCRYPTION_KEY=""
```

```powershell
node -p "require('crypto').randomBytes(32).toString('base64')"
```

Keep the encryption key. If it changes, stored connections can no longer be read
and each account must be connected again. Saved history is not affected.

## 2. YouTube

1. Open [Google Cloud Console](https://console.cloud.google.com/) **with the
   Google account that manages the channel** and create a project.
2. Enable **YouTube Data API v3** under APIs & Services → Library.
3. Configure the Google Auth Platform (OAuth consent) and choose the
   **Personal** user type if it is offered. It is meant for apps only you use: no
   verification, no warning screen, and no 7-day expiry. Only the account that
   created the project can sign in, and the choice is permanent.
   With **External** in *Testing* instead, add yourself as a test user and expect to
   connect again every 7 days.
4. Create an OAuth client of type **Web application** with this redirect URI:
   `http://localhost:3000/api/connect/youtube/callback`
5. Copy the client ID and secret into `YOUTUBE_CLIENT_ID` and
   `YOUTUBE_CLIENT_SECRET`.

## 3. Instagram

Needs a **professional** account (Business or Creator). A Facebook Page is not
required, and neither is App Review for your own account.

1. In [Meta for Developers](https://developers.facebook.com/apps/), create an app of
   type **Business** and add **Instagram → API setup with Instagram login**.
2. Add your Instagram account to the app in the App Dashboard.
3. Under business login settings, add this OAuth redirect URI:
   `https://localhost:3000/api/connect/instagram/callback`
4. Copy the **Instagram** app ID and secret (not the Meta app's) into
   `INSTAGRAM_APP_ID` and `INSTAGRAM_APP_SECRET`.

**Not confirmed:** Meta asks for `https` redirect addresses, and its documentation
does not say whether `localhost` is accepted. Saving the address in step 3 shows it.

- **If it is accepted**, run the app over https: set `APP_BASE_URL` and
  `BETTER_AUTH_URL` to `https://localhost:3000`, use the `https` address in the
  Google client too, and start with:

  ```powershell
  npx next dev --experimental-https
  ```

  Next.js creates a local certificate and may ask permission to install it.

- **If it is refused**, Instagram needs the app at a public `https` address.

## 4. Connect

Open the app at `APP_BASE_URL`, go to **Platforms**, add the account with its exact
handle, and choose **Connect**. Signing in to a different account is refused.

To keep counts updating by themselves, leave this running in a second terminal:

```powershell
npm run worker
```

## If something goes wrong

| Message | What to check |
| --- | --- |
| Setup needed | A key is missing, or `TOKEN_ENCRYPTION_KEY` is not 32 bytes in base64. |
| Open the app at the address in APP_BASE_URL | The browser address differs, for example `127.0.0.1` instead of `localhost`. |
| Keys missing or not accepted | Wrong client secret, or YouTube Data API v3 is not enabled. |
| `redirect_uri` error on the provider's page | The address registered there must match exactly, including `http`/`https`. |
| Access has ended | Choose **Connect again**. An Instagram connection not synced for 60 days expires. |
