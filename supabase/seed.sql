-- Synthetic local-dev fixtures only. Never real email addresses, never real
-- passwords reused anywhere else. These two users exist so the "RLS both
-- owner and second test user" integration test (docs/07_SECURITY_TESTING.md
-- test matrix) can run against a real Postgres + GoTrue instance locally and
-- in CI. OWNER_USER_ID below must match the fixed uuid used in
-- tests/integration and in a local .env.local during development.

insert into auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  created_at,
  updated_at,
  raw_app_meta_data,
  raw_user_meta_data,
  is_sso_user,
  is_anonymous
)
values
  (
    '00000000-0000-0000-0000-000000000000',
    'ee216e1a-6068-4de9-8657-8145088de23e',
    'authenticated',
    'authenticated',
    'owner@life-os.local.test',
    extensions.crypt('local-dev-only-owner-pw', extensions.gen_salt('bf')),
    now(),
    now(),
    now(),
    '{"provider":"email","providers":["email"]}',
    '{}',
    false,
    false
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '8e9618a0-e106-4b26-b7e6-004bcc4bf0c4',
    'authenticated',
    'authenticated',
    'intruder@life-os.local.test',
    extensions.crypt('local-dev-only-intruder-pw', extensions.gen_salt('bf')),
    now(),
    now(),
    now(),
    '{"provider":"email","providers":["email"]}',
    '{}',
    false,
    false
  )
on conflict (id) do nothing;

insert into auth.identities (
  provider_id,
  user_id,
  identity_data,
  provider,
  last_sign_in_at,
  created_at,
  updated_at
)
values
  (
    'ee216e1a-6068-4de9-8657-8145088de23e',
    'ee216e1a-6068-4de9-8657-8145088de23e',
    '{"sub":"ee216e1a-6068-4de9-8657-8145088de23e","email":"owner@life-os.local.test"}',
    'email',
    now(),
    now(),
    now()
  ),
  (
    '8e9618a0-e106-4b26-b7e6-004bcc4bf0c4',
    '8e9618a0-e106-4b26-b7e6-004bcc4bf0c4',
    '{"sub":"8e9618a0-e106-4b26-b7e6-004bcc4bf0c4","email":"intruder@life-os.local.test"}',
    'email',
    now(),
    now(),
    now()
  )
on conflict (provider_id, provider) do nothing;

-- owner_profile rows are also auto-created by the on_auth_user_created
-- trigger; the insert above already fires it. Nothing else to seed in G1 —
-- no module has real fixture data yet (see docs/07_SECURITY_TESTING.md's
-- planned synthetic dataset, built out module-by-module from G2 onward).
