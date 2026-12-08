# Sign-in setup (PRD-59)

Owner steps to turn on Google and email-code sign-in. Do them once for
**beta** and once for **production**; each is its own Supabase project
and its own site. Nothing here goes into the repo: client secrets live
in the Supabase dashboard only.

Sites:
- Beta: `https://endeary-beta.<your-account>.workers.dev`
- Production: `https://endeary.com`

## A. Supabase: URLs and linking

Supabase dashboard -> project -> Authentication:

1. **URL Configuration**
   - Site URL: the site above.
   - Redirect URLs: add `<site>/app` exactly, no wildcards (Supabase
     accepts globs; don't use them). For local tests you may add
     `http://localhost:4173/app` on beta only; remove it afterwards.
2. **Sign In / Providers -> General -> Allow manual linking: on.**
   Without it, "Continue with Google" on an anonymous account fails.
3. Anonymous sign-ins stay **on**.

## B. Google Cloud OAuth client

Google Cloud console: one project, one web client per environment.
Audience, branding and test users are per project, so both sites
share them.

1. **Google Auth Platform -> Branding:** app name `Endeary`, support
   email, no logo (a logo triggers brand verification), home page
   `https://endeary.com`, privacy `/privacy`, terms `/terms`.
   Authorised domains: `endeary.com` and both Supabase project domains
   (`<ref>.supabase.co`).
2. **Audience:** External. Stay in **Testing** (only listed test
   Google accounts, max 100) until the full privacy text is live and
   sign-in is released to production; then **Publish**. Only basic
   scopes, so no security review. Publishing opens Google sign-in on
   beta too (beta is reachable by its address anyway).
3. **Data access / scopes:** `openid`, `email`, `profile` only.
4. **Clients -> Create client -> Web application.**
   - Authorised JavaScript origins: `<site>`.
   - Authorised redirect URI: the callback shown in Supabase
     (Providers -> Google), of the form
     `https://<project-ref>.supabase.co/auth/v1/callback`.
5. Copy client ID and secret straight into Supabase -> Providers ->
   Google -> enable, paste, save. Do not save them anywhere else.

## C. Email code

The app signs in with a typed 6-digit code, not a link (D-59.7), so
the mail must show the code.

Supabase -> Authentication -> Emails -> Templates. Some projects
(newer ones) only allow editing templates once custom SMTP is set
(step 3); their default mail holds a link, not a code, so email sign-in
there waits for SMTP.

1. **Magic link** (used for email sign-in) and **Change email address**
   (used when an anonymous account adds its email). Put the code in
   the body, for example:
   - Subject: `Your Endeary code`
   - Body: `Your sign-in code is {{ .Token }}. It works for one hour.
     If you didn't ask for it, ignore this email.`
   No link needed; drop `{{ .ConfirmationURL }}`.
2. Authentication -> Sign In / Providers -> Email: keep "Enable email
   provider" on. Email OTP length 6. "Secure email change" can stay on
   (anonymous accounts have no old address to confirm).
3. **Sending limits:** the built-in mailer sends only a few mails an
   hour, and on newer projects only to team members. Before real users
   (beta testers included), set a custom SMTP sender on both projects
   (Authentication -> Emails -> SMTP Settings, D-59.6). Pick an EU
   provider with a free tier and revocable SMTP keys (for example
   Brevo or Mailjet; check current limits). Verify `endeary.com` with
   its DKIM/SPF/DMARC records at the DNS host; sender
   `noreply@endeary.com`, name "Endeary". Never use a mailbox password.
4. **Abuse guard, with custom SMTP:** anonymous users are free to make
   and any of them can ask for a code to any address, so a raised mail
   limit could be used to spam strangers. When custom SMTP goes on,
   also turn on CAPTCHA (Authentication -> Attack Protection,
   Cloudflare Turnstile) and keep Rate Limits -> emails per hour low.
   The app needs a small change to pass the CAPTCHA token first
   (IDEAS item).
5. The app expects 6-digit codes; keep Email OTP length at 6.

## D. Check

1. On the site, open Settings -> Account -> Continue with Google. The
   Google screen shows the app name; after consent you return to the
   app with "Account saved".
2. In another browser: welcome screen -> "I already have an account"
   -> Google: same pair and balance. Notes show as locked for now.
3. Email: Settings -> Account -> Use email -> code arrives -> Save
   account. Sign in elsewhere with the same address.

## To check once on a real project

- Google-link on an anonymous account whose Google address already
  belongs to another user's email-code account: does Supabase refuse
  (`identity_already_exists`) or link anyway and leave two users with
  the same email? If it links, pairs end up split; report it.

## Troubleshooting

- "Sign-in didn't finish": the redirect URL is not in Supabase's list,
  or the Google client's redirect URI does not match the Supabase
  callback exactly.
- "That Google account already has its own account here": that Google
  account was already used on another device. Choose "Sign in to it
  instead" (the device's anonymous pair is left behind).
- Google says "access blocked: app not verified" on beta: add the
  account under Audience -> Test users.
