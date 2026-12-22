import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import * as OTPAuth from "otpauth";

/**
 * Exercises the G1 acceptance criteria from docs/08_ROADMAP.md against a
 * REAL local Supabase instance (Postgres + GoTrue + PostgREST), using the
 * synthetic fixtures from supabase/seed.sql:
 *   - "migrations from empty DB": requires `supabase start` to have already
 *     applied supabase/migrations/*.sql + seed.sql cleanly (if that failed,
 *     every test below fails at setup).
 *   - "RLS both owner and second test user": owner reads only their own
 *     row; a second authenticated user reads zero rows for the owner's
 *     data; an anonymous request also reads zero rows.
 *
 * Requires: `supabase start`, then SUPABASE_URL / SUPABASE_ANON_KEY env
 * vars pointing at it (see .github/workflows/ci.yml's `database` job, or
 * run locally after `supabase status -o env ...`).
 *
 * NOT YET RUN SUCCESSFULLY in this environment: `supabase start` could not
 * complete reliably in the sandbox used to write G1 (Docker Desktop under
 * Rosetta 2 translation — see docs/IMPLEMENTATION_STATUS.md). This test is
 * believed correct against the documented Supabase Auth MFA API but needs a
 * real run (CI or the owner's machine) before G1 is accepted.
 */

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;

const OWNER_EMAIL = "owner@life-os.local.test";
const OWNER_PASSWORD = "local-dev-only-owner-pw";
const INTRUDER_EMAIL = "intruder@life-os.local.test";
const INTRUDER_PASSWORD = "local-dev-only-intruder-pw";

async function enrollAndReachAal2(client: SupabaseClient) {
  const { data: enrollData, error: enrollError } = await client.auth.mfa.enroll({
    factorType: "totp",
  });
  if (enrollError) throw enrollError;

  const totp = new OTPAuth.TOTP({ secret: enrollData.totp.secret });
  const code = totp.generate();

  const { data: challengeData, error: challengeError } = await client.auth.mfa.challenge({
    factorId: enrollData.id,
  });
  if (challengeError) throw challengeError;

  const { error: verifyError } = await client.auth.mfa.verify({
    factorId: enrollData.id,
    challengeId: challengeData.id,
    code,
  });
  if (verifyError) throw verifyError;
}

describe.skipIf(!SUPABASE_URL || !SUPABASE_ANON_KEY)(
  "RLS: owner_profile is scoped to the owner at AAL2",
  () => {
    let ownerClient: SupabaseClient;
    let intruderClient: SupabaseClient;
    let anonClient: SupabaseClient;

    beforeAll(async () => {
      ownerClient = createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!);
      intruderClient = createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!);
      anonClient = createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!);

      const ownerSignIn = await ownerClient.auth.signInWithPassword({
        email: OWNER_EMAIL,
        password: OWNER_PASSWORD,
      });
      if (ownerSignIn.error) throw ownerSignIn.error;
      await enrollAndReachAal2(ownerClient);

      const intruderSignIn = await intruderClient.auth.signInWithPassword({
        email: INTRUDER_EMAIL,
        password: INTRUDER_PASSWORD,
      });
      if (intruderSignIn.error) throw intruderSignIn.error;
      await enrollAndReachAal2(intruderClient);
    });

    afterAll(async () => {
      await ownerClient?.auth.signOut();
      await intruderClient?.auth.signOut();
    });

    it("confirms both sessions actually reached aal2", async () => {
      const ownerAal = await ownerClient.auth.mfa.getAuthenticatorAssuranceLevel();
      expect(ownerAal.data?.currentLevel).toBe("aal2");

      const intruderAal = await intruderClient.auth.mfa.getAuthenticatorAssuranceLevel();
      expect(intruderAal.data?.currentLevel).toBe("aal2");
    });

    it("lets the owner read exactly their own owner_profile row", async () => {
      const { data, error } = await ownerClient.from("owner_profile").select("id");
      expect(error).toBeNull();
      expect(data).toHaveLength(1);
    });

    it("denies a second authenticated (aal2) user any rows from owner_profile", async () => {
      const { data, error } = await intruderClient.from("owner_profile").select("id");
      expect(error).toBeNull();
      expect(data).toHaveLength(0);
    });

    it("denies an unauthenticated request any rows from owner_profile", async () => {
      const { data, error } = await anonClient.from("owner_profile").select("id");
      expect(error).toBeNull();
      expect(data).toHaveLength(0);
    });

    it("lets only the owner update weather location preferences", async () => {
      const ownerUpdate = await ownerClient
        .from("owner_profile")
        .update({
          weather_location_source: "manual",
          weather_location_label: "Synthetic Test City",
          weather_latitude: 51.1,
          weather_longitude: 17.03,
          weather_timezone: "Europe/Warsaw",
          weather_country_code: "PL",
        })
        .select("weather_location_label");
      expect(ownerUpdate.error).toBeNull();
      expect(ownerUpdate.data).toEqual([
        { weather_location_label: "Synthetic Test City" },
      ]);

      const intruderUpdate = await intruderClient
        .from("owner_profile")
        .update({ weather_location_label: "Forbidden Change" })
        .select("weather_location_label");
      expect(intruderUpdate.error).toBeNull();
      expect(intruderUpdate.data).toHaveLength(0);
    });

    it("lets the owner create and read their own integration_connections row", async () => {
      const ownerUser = await ownerClient.auth.getUser();
      const ownerId = ownerUser.data.user?.id;
      expect(ownerId).toBeTruthy();

      const insert = await ownerClient
        .from("integration_connections")
        .insert({ owner_id: ownerId, provider: "open_meteo", status: "disabled" })
        .select();
      expect(insert.error).toBeNull();
      expect(insert.data).toHaveLength(1);

      const read = await ownerClient
        .from("integration_connections")
        .select("provider")
        .eq("provider", "open_meteo");
      expect(read.error).toBeNull();
      expect(read.data).toHaveLength(1);
    });

    it("denies the intruder any rows from the owner's integration_connections", async () => {
      const { data, error } = await intruderClient
        .from("integration_connections")
        .select("id");
      expect(error).toBeNull();
      expect(data).toHaveLength(0);
    });
  },
);
