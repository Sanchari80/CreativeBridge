# AppLink CaaS setup

The promotion checkout calls the Vercel serverless endpoint at `/api/caas`; the API key stays on the server and is never bundled into browser code. A successful OTP verification authorizes the charge. AppLink also sends a charging notification to `/api/caas/chargingNotification`.

The promotion plans are ৳2 and ৳5, within AppLink's published CaaS range of ৳2–৳10 per charge.

## Required AppLink values

- The AppLink portal screenshot shows Creative Bridge's provisioned `applicationId` as `APP_019167`; the Vercel API uses this ID by default. `APP_999999` in the documentation is only an example.
- In the Vercel project's Environment Variables, set only `APPLINK_PASSWORD` to the rotated API key. Keep it secret: do not use a `VITE_` prefix or commit it.
- If AppLink enforces source-IP allowlisting, ask them to allow the Vercel Function's outbound requests. The Render ranges `74.220.50.0/24` and `74.220.58.0/24` apply only when the request actually comes from a Render server.

After deploying the Vercel project, configure the AppLink Charging Notification URL as `https://<your-vercel-domain>/api/caas/chargingNotification`. Do not use `127.0.0.1` or `localhost`; AppLink's servers cannot reach a developer computer. The endpoint validates and acknowledges AppLink's documented notification fields; the browser payment flow uses the OTP verification response as its payment result.

After adding or changing the variables, redeploy the Vercel project. The frontend and CaaS endpoints use the same Vercel origin; no Render URL is needed.

The API key previously pasted into a chat should be rotated with AppLink if it is active.
