# Email templates

Paste these into Supabase so the emails look like Doable instead of Supabase.

Supabase dashboard → Authentication → Emails (Templates tab):

| Template | Subject | Body |
| --- | --- | --- |
| Confirm signup | `Confirm your email for Doable` | `confirm-signup.html` |
| Reset password | `Reset your Doable password` | `reset-password.html` |

The sender name and address are set separately, under SMTP Settings.

Pip's picture in the emails comes from the live site (`pwa-192x192.png`). If the site moves, update that address.
