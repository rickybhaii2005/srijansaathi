alter table public.profiles
  add column bio text,
  add column location text,
  add column website text;

alter table public.profiles
  add constraint profiles_bio_length_check
    check (bio is null or char_length(bio) <= 500),
  add constraint profiles_location_length_check
    check (location is null or char_length(location) <= 100),
  add constraint profiles_website_http_check
    check (website is null or website ~* '^https?://');
