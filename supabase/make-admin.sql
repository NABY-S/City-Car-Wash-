-- Run AFTER creating your user (Authentication > Users > Add user). Change the email first.
update public.staff set role = 'admin', active = true where email = 'you@example.com';
