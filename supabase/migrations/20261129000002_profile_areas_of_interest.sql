alter table public.profiles
  add column areas_of_interest text[] not null default '{}';

alter table public.profiles
  add constraint profiles_areas_of_interest_valid
  check (
    cardinality(areas_of_interest) <= 9
    and areas_of_interest <@ array[
      'Ethical Hacking & Penetration Testing',
      'Networking & Network Security',
      'Programming & Development',
      'AI & Machine Learning',
      'Digital Forensics',
      'Cyber Defence & SOC',
      'CTF & Bug Bounty',
      'Cloud Computing & Security',
      'Other / Still Exploring'
    ]::text[]
  );
