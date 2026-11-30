# Payments (Paystack) and chat

## Payments

Members pay **monthly dues** and give to **the orphanage** or **the club**
from the app's Donate tab. Payments go through [Paystack](https://paystack.com)
(card, bank transfer, USSD). Recurring gifts aren't supported yet, so the app
only offers one-off gifts.

### Set up

1. Create a Paystack account and finish its business verification.
2. In Paystack → **Settings → API Keys & Webhooks**:
   - copy the **secret key** (`sk_test_…` while testing, `sk_live_…` for real money);
   - set **Webhook URL** to `https://<your-api>/api/v1/webhooks/paystack`.
3. In `backend/.env`:

   ```env
   PAYSTACK_SECRET_KEY=sk_test_xxx
   PAYMENT_CALLBACK_URL=https://<your-api>/api/v1/payments/complete
   DUES_MONTHLY_NAIRA=2000
   DONATION_MIN_NAIRA=100
   ```

4. Run the migration: `alembic upgrade head` (adds the `payments` table).
5. Restart the API.

With no key, the app shows "Online giving isn't switched on yet" and the
payment endpoints answer `payments_off`.

### How it works

1. The app calls `POST /api/v1/payments` with the purpose and either `months`
   (dues) or `amount_naira` (gifts). The API starts a Paystack transaction and
   returns its checkout link.
2. The app opens the checkout in a browser sheet. After paying, Paystack sends
   the member to `PAYMENT_CALLBACK_URL`, which hands them back to the app
   (`cyc://payment-complete?reference=…`).
3. The app calls `POST /api/v1/payments/{reference}/verify`. The API asks
   Paystack, checks the amount and currency, marks the payment paid, moves
   the member's "dues paid through" month on and sends a receipt email.
4. The webhook does the same in the background, so a payment still counts if
   the member closes the app before step 3. Webhooks are checked with the
   HMAC-SHA512 signature Paystack sends (`x-paystack-signature`).

Dues are paid for whole months in a row, starting from the first unpaid month.

Admins see every payment, with totals by purpose, on the dashboard's
**Payments** page (`GET /api/v1/payments`).

### Test it

Use a `sk_test_` key and Paystack's test card `4084 0840 8408 4081`, any
future expiry, CVV `408`, PIN `0000`, OTP `123456`.

## Chat

- **Group chats:** one per country (members whose chapter is in that country)
  and one **CYC International** group for everyone. They're created the first
  time someone opens their chat list.
- **Direct messages** between two members. Start one from a member's profile
  or the pencil button on the Community tab.
- Messages can be text, a photo, a video or a voice note (uploaded to S3 with
  `POST /chats/{id}/attachments/upload-intent`, then sent with the
  `attachment_key`). Files need S3 set up (see `aws-s3-cloudfront.md`).
- Reactions: 👍 ❤️ 🙏 🙌 😂 🔥. Long-press a message to react or delete it.
- People can delete their own messages; app admins and moderators can delete
  any message. Deleted messages show as "Message removed" and are recorded in
  the audit log.
- The app checks for new messages every few seconds while a chat is open
  (there's no live socket yet), and shows unread counts on the Community tab.
- A direct message sends a push/email notification (at most one every 10
  minutes per chat), under the "Messages and replies" notification setting.

The phone asks for the **microphone** only when someone records a voice note.
