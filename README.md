# City Car Wash website and admin dashboard

`index.html` is the public website. `admin/index.html` is the staff dashboard.
No build step: upload this folder to Vercel, Netlify or any web host.
The dashboard is not linked from the public website; staff can access it directly at
`https://YOUR-DOMAIN/admin/index.html` and should bookmark that address. It remains on the same host and requires staff authentication.

Demo mode is disabled. To use sample data in one browser, leave the Supabase settings empty and set `DEMO` to `true` in `admin/config.js`.

## Connect Supabase
1. Create a project at supabase.com.
2. SQL Editor > New query: paste all of `supabase/schema.sql` and Run.
   If you already set up the database, run the updated schema again to enable the public price list and vehicle management.
3. Authentication > Sign In / Providers: turn OFF "Allow new users to sign up".
4. Authentication > Users > Add user: your email and a password (tick auto-confirm).
5. SQL Editor: run `supabase/make-admin.sql` after changing the email in it to yours.
6. Project Settings > API: copy the Project URL and the anon/publishable key into `admin/config.js`.
   Set `DEMO` to `false` for live use. This configuration is also loaded by the public website. Never use the service_role / secret key there.
   If the previous configuration still appears after an update, hard-refresh the page.
7. Authentication > URL Configuration: set the Site URL to your website and add
   `https://YOUR-DOMAIN/admin/index.html` (and `/admin/`) to Redirect URLs, for password reset.

## Staff
- **Admin**: add, edit, delete, change prices, activate staff.
- **Attendant**: add and edit only.
Add an attendant in Authentication > Users, then switch them on in the dashboard's Team page.

## Changing things
- Prices: admins can edit all listed prices and add, rename, archive or restore vehicles on the dashboard's Price list page. Blank prices are not offered. Changes appear on the website when it loads or is revisited and apply to new dashboard records; existing amounts do not change. Renaming a vehicle also renames it in existing records. Archiving keeps existing records.
- The public price list requires the updated Supabase schema and configuration above. If the connection fails, visitors are asked to call rather than being shown potentially outdated prices.
- In demo mode, price changes are visible only in the same browser and are not published to other visitors. Connect Supabase before relying on the dashboard for the live website.
- The steam detailing slides, the "Open every day" background and six service pictures are free Pexels photos
  loaded from images.pexels.com. To change one, edit its `src` in `index.html`.
- Other photos: replace files in `assets/img/` (keep the same names, or update `index.html`).
