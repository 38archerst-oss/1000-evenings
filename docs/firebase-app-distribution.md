# Getting test builds onto phones: Firebase App Distribution

Every push that changes the app makes GitHub build a new APK (`.github/workflows/android-staging.yml`). Once the steps below are done, GitHub also sends it to Firebase App Distribution, and everyone in the **testers** group gets an email and can install it from the **App Tester** app. No more moving files by hand.

The app itself doesn't include any Firebase code; Firebase only delivers the APK. Firebase keeps tester email addresses and the uploaded builds.

Until the two GitHub secrets in step 5 exist, the Firebase step is skipped and the build still works as before (APK under the run's Artifacts).

## 1. Create the Firebase project (about 3 minutes)

1. Go to **console.firebase.google.com** and sign in with your Google account.
2. **Create a project**. Name it `1000 Evenings Staging`. Turn **Google Analytics off** (not needed). Create.

## 2. Add the Android app

1. On the project's home page, click the **Android** icon (Add app).
2. **Android package name:** `app.thousandevenings.staging` (exactly this).
3. **App nickname:** `1000 Evenings Staging`. Leave the signing certificate empty.
4. Click **Register app**. You can **skip** downloading `google-services.json` and skip the SDK steps (Next, Next, Continue to console).
5. Open **Project settings** (gear icon) → **General** → under **Your apps**, copy the **App ID**. It looks like `1:123456789012:android:abc123def456`. You'll need it in step 5.

## 3. Turn on App Distribution and add yourself as a tester

1. In the left menu: **Run** (or **Release & Monitor**) → **App Distribution** → **Get started**.
2. Open the **Testers & Groups** tab → **Add group** → name it `testers`. Check its **alias** shows `testers` (that's what the build uses).
3. Add your own email address to the group. Add your dad's later, after the consent talk.

## 4. Make a key that lets GitHub upload builds

1. In **Project settings** → **Service accounts**, click **Manage service account permissions** (opens Google Cloud).
2. **Create service account**. Name: `github-app-distribution`. Create and continue.
3. **Role:** search for and choose **Firebase App Distribution Admin**. Continue, Done.
4. Click the new service account → **Keys** → **Add key** → **Create new key** → **JSON** → Create. A `.json` file downloads.

Treat this file like a password: it can upload builds to your Firebase project. Don't send it in chat, email or Discord.

## 5. Give the two values to GitHub

1. On github.com, open the repository → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**.
2. Name `FIREBASE_APP_ID`, value: the App ID from step 2. Add secret.
3. **New repository secret** again. Name `FIREBASE_SERVICE_ACCOUNT`, value: open the `.json` file in a text editor and paste **everything** in it. Add secret.
4. Delete the `.json` file from your computer (and empty the bin). GitHub keeps the only copy it needs.

## 6. Send the first build

1. On GitHub: **Actions** → **Android staging APK** → **Run workflow** → Run. (Any push that changes the app also does it.)
2. When the run is green, the last step, **Send to testers (Firebase App Distribution)**, should say it uploaded the release.

## 7. On your phone (once)

1. Open the email **"You've been invited to test 1000 Evenings Staging"** on the phone and tap **Get started** / **Accept invitation**.
2. Follow the link to install the **App Tester** app (Firebase's). Android will ask to allow installs from it: allow.
3. In App Tester, open 1000 Evenings Staging → **Download** → **Install**. It installs over your current version (same signing key), keeping your sign-in.

After that, each new build shows up in App Tester (and by email) as **Build 12: what changed**. Tap Download, then Install.

## If something goes wrong

- **The Firebase step failed with "permission denied":** the service account is missing the **Firebase App Distribution Admin** role (step 4.3).
- **"Group not found":** the group's alias isn't exactly `testers` (step 3.2).
- **Install fails with "app not installed" / package conflict:** a build signed with a different key is on the phone. That shouldn't happen (all staging builds use the same key); if it does, uninstall the app and install again from App Tester.
- **No email:** check spam, or open App Tester directly; testers can also be re-invited from the Testers & Groups tab.
