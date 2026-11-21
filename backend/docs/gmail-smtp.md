# Email with Gmail

How CYC sends email, how to set it up with a Gmail account, and what to do
when an email doesn't arrive.

## Quick start

1. Make a Gmail account for CYC, turn on 2-Step Verification and create an
   **App Password** ([step 1](#1-prepare-the-gmail-account)).
2. Put the Gmail settings in `backend/.env` ([step 2](#2-settings)).
3. Send yourself a test email:
   `python -m app.emails.cli test you@example.com` ([step 3](#3-send-a-test-email)).
4. Run the **notification worker** next to the API. It sends every email;
   without it, none go out ([step 4](#4-run-the-worker)).

## How it works

```
 API request ──► email saved in outbound_emails (status: pending)
                         │
 notification worker ────┘ every 15 s: sends due emails through Gmail
                              ├─ sent    → status: sent
                              └─ failed  → retried after 2, 4, 8, 16, 32 min,
                                           then status: failed
```

- The API never talks to Gmail itself, so a slow or failing Gmail can't slow
  down sign-up or any other screen.
- **No worker, no email**, including sign-up codes and password reset
  codes. Emails wait in the table and go out as soon as the worker starts.
- A code can take up to `NOTIFICATION_WORKER_INTERVAL_SECONDS` (15 by
  default) to arrive. Set it to 5 if that feels slow.
- With PostgreSQL each email is locked while it is sent, so two workers never
  send the same one.
- Every email has a branded HTML version and a plain-text version.

## The emails

| Email | When it's sent | Sent to |
|---|---|---|
| Confirmation code | Someone signs up with email, signs in before confirming, or taps "Send again" | The new member |
| Welcome | Email confirmed, or a new account made with Google | The new member |
| Password reset code | "Forgot password?" | The account's email (only if it exists) |
| Password changed | Password changed, reset or added | The member |
| Account locked | 5 wrong passwords or two-step codes in a row | The member |
| Google sign-in added | Google is linked to an existing account | The member |
| Two-step sign-in on / off | Two-step sign-in turned on or off | The member |
| Account suspended / active again | An admin suspends or reinstates the account | The member |
| Account deleted | The member deletes their account | Their old email |
| New role | Someone is made Chapter Coordinator, Admin or Moderator | The staff member |
| Welcome to your chapter | The member joins a chapter | The member |
| You're going | The member registers for an event (not when waitlisted) | The member |
| Certificate | The member finishes a course | The member |
| Notifications | Announcements, events and other updates the member chose to get by email in their notification settings | The member |

To see them all, run:

```
python -m app.emails.cli preview
```

It writes every email to an `email-previews` folder. Open
`email-previews/index.html` in a browser. Wording lives in
`app/emails/templates.py`.

## 1. Prepare the Gmail account

Use an account just for sending, e.g. `cyc.noreply@gmail.com`, not anyone's
personal inbox. Replies to CYC emails go to this account, so someone should
check it now and then.

1. Sign in to the account and turn on **2-Step Verification**:
   <https://myaccount.google.com/signinoptions/twosv>
2. Create an **App Password**: <https://myaccount.google.com/apppasswords>
   → name it "CYC API" → **Create** → copy the 16 letters (spaces don't
   matter). Google shows it only once.

Your normal Gmail password won't work; only an App Password does. If the
App Passwords page says the setting isn't available, see
[troubleshooting](#troubleshooting).

**Using your own domain** (e.g. `noreply@cyc.org`): use a Google Workspace
account on that domain instead. The steps are the same, and in the Google
Admin console also turn on DKIM (Apps → Google Workspace → Gmail →
Authenticate email) and add the SPF and DMARC records it lists to your
domain's DNS. That keeps CYC emails out of spam.

## 2. Settings

In `backend/.env` (and in the hosting dashboard for production):

```
EMAIL_BACKEND=smtp
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURITY=starttls
SMTP_USERNAME=cyc.noreply@gmail.com
SMTP_PASSWORD=abcdefghijklmnop
EMAIL_FROM="Christ Youth Club <cyc.noreply@gmail.com>"
PUBLIC_APP_URL=https://cyc.org
NOTIFICATION_WORKER_INTERVAL_SECONDS=15
```

| Setting | What it is |
|---|---|
| `EMAIL_BACKEND` | `smtp` to send for real. `fake` (the default) sends nothing; see [development](#during-development). `none` turns email off. |
| `SMTP_PORT` / `SMTP_SECURITY` | `587` with `starttls`, or `465` with `ssl`. |
| `SMTP_USERNAME` | The full Gmail address. |
| `SMTP_PASSWORD` | The App Password. |
| `EMAIL_FROM` | Name and address members see. The address **must be the same** as `SMTP_USERNAME`, or Gmail replaces it. |
| `PUBLIC_APP_URL` | Your website or app link, used in buttons (e.g. "Check certificate"). |

With `EMAIL_BACKEND=smtp` the API and worker won't start unless the host,
username and password are set and `EMAIL_FROM` is a real address.

Keep the App Password secret: never commit `.env`. To change it, create a
new App Password, update the setting, restart, then delete the old one on
the App Passwords page.

## 3. Send a test email

From the `backend` folder, with the virtual environment active:

```
python -m app.emails.cli test you@example.com
```

It sends one email straight away and, if Gmail refuses, says why and what to
change. Check the inbox, and the spam folder the first time (mark it "Not
spam").

## 4. Run the worker

Locally, in a second terminal with the same `.env` as the API:

```
cd backend
.\.venv\Scripts\Activate.ps1
python -m app.workers.notifications
```

Leave it running. It also sends push notifications and event reminders.

### On Render

1. **New → Background Worker**, from the same repository.
2. Root directory `backend`, build command `pip install -r requirements.txt`,
   start command `python -m app.workers.notifications`.
3. Give it the **same environment variables** as the API (an Environment
   Group shared by both is easiest), including `DATABASE_URL` and all
   `SMTP_*` settings.

Render blocks the email ports (465 and 587) on **free** instances, so the
worker must be on a paid instance type. Background workers are always paid
on Render, so this is only a problem if you try to send from a free web
service (for example, running the test command in its shell times out).

## During development

Leave `EMAIL_BACKEND=fake`. Nothing is sent, but every email is still saved,
so you can read the codes:

```
python -m app.emails.cli outbox
```

It lists the latest emails with their subject (codes are in the subject,
e.g. "482913 is your CYC confirmation code"), status and any error.

## Troubleshooting

Run `python -m app.emails.cli outbox` first: it shows each email's status
and last error.

| What you see | Why | Fix |
|---|---|---|
| Status stays `pending` | The worker isn't running, or uses a different database | Start the worker with the same `DATABASE_URL` as the API |
| `SMTPAuthenticationError` (535, "Username and Password not accepted") | Normal password used, App Password typed wrong or deleted, or the Google password changed (which removes App Passwords) | Create a new App Password and update `SMTP_PASSWORD` |
| App Passwords page says the setting isn't available | 2-Step Verification is off, the account uses Advanced Protection, or a Workspace admin turned App Passwords off | Turn on 2-Step Verification, or ask the Workspace admin |
| `TimeoutError` or "Network is unreachable" | The host blocks outgoing email ports (Render free instances do) | Run the worker on a paid instance |
| `SMTPServerDisconnected` or `SMTPNotSupportedError` | Port and security don't match | 587 with `starttls`, or 465 with `ssl` |
| Members see a different "From" address | `EMAIL_FROM` isn't the Gmail address | Use the same address as `SMTP_USERNAME` |
| Emails land in spam | New sending account, or a custom domain without DKIM/SPF | Mark as "Not spam" a few times; for your own domain set up DKIM, SPF and DMARC |
| Status `failed` with "Daily user sending limit exceeded" (550 5.4.5) | Over Gmail's daily limit | Sending resumes within 24 hours; move to a sending service (below) |
| Status `failed` with "email is not configured" | `EMAIL_BACKEND=none` | Set `EMAIL_BACKEND=smtp` |

## Limits and growing

A personal Gmail account sends about **500 emails a day**, Google Workspace
about **2,000**. That covers sign-ups, codes and alerts for a growing
community, but not event reminders to thousands of members.

When you get close, switch to a sending service such as Amazon SES (cheap,
and you're already on AWS), Brevo or Postmark. They offer SMTP too, so only
the `SMTP_*` settings and `EMAIL_FROM` change; nothing in the code does.
