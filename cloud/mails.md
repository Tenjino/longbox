# The account mails (Supabase > Authentication > Emails > Templates)

## Confirm sign up
Subject: Welcome to Boxdive: confirm your email

```html
<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;color:#16130f">
  <div style="background:#ffd21f;padding:22px;border:3px solid #16130f"><h1 style="margin:0;font-size:26px">Welcome to Boxdive</h1></div>
  <p style="font-size:17px;line-height:1.5">Tap the button to confirm that this is your email. Then open Boxdive again and sign in.</p>
  <p><a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#16130f;color:#ffffff;text-decoration:none;font-weight:bold;font-size:17px;padding:14px 24px">Confirm my email</a></p>
  <p style="font-size:14px;color:#555555;line-height:1.5">Did you not make a Boxdive account? Then you can ignore this mail, and nothing happens.</p>
</div>
```

## Reset password
Subject: Choose a new Boxdive password

```html
<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;color:#16130f">
  <div style="background:#ffd21f;padding:22px;border:3px solid #16130f"><h1 style="margin:0;font-size:26px">A new password</h1></div>
  <p style="font-size:17px;line-height:1.5">Tap the button and choose a new password for Boxdive. Your comics stay exactly as they are.</p>
  <p><a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#16130f;color:#ffffff;text-decoration:none;font-weight:bold;font-size:17px;padding:14px 24px">Choose a new password</a></p>
  <p style="font-size:14px;color:#555555;line-height:1.5">Did you not ask for this? Then you can ignore this mail. Your old password still works.</p>
</div>
```
