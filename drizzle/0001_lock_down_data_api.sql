-- The site talks to Postgres directly, as the owner of these tables. On hosts such as Supabase the same
-- tables are also reachable over a public web API, so row level security is turned on with no policies:
-- the owner is unaffected and everyone else sees nothing.
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
END $$;
