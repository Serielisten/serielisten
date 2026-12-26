-- Kjøres etter at begge brukerne er laget under Authentication -> Users.
-- Bytt ut NAVN og E-POST her i Supabase (ikke lagre dem i dette prosjektet).
insert into public.members (user_id, profile, name, horror)
select id, 'a', 'NAVN 1', false from auth.users where email = 'E-POST 1';
insert into public.members (user_id, profile, name, horror)
select id, 'b', 'NAVN 2', true from auth.users where email = 'E-POST 2';
