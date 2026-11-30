-- Application tables are accessed through Express, not directly through PostgREST.
-- On Supabase, deny the browser Data API roles even if default grants change.
-- Standalone PostgreSQL installations without these roles keep their existing access model.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
DO $$
DECLARE table_name text; api_role text; schema_name text := current_schema();
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN
    FOREACH table_name IN ARRAY ARRAY['_prisma_migrations','user','property_developer','property','city','district','feature','property_feature','property_media','property_favorite','property_developer_rating','notification','property_analytics','report','appointment','appointment_history','refresh_token','password_reset','upload','mail_outbox','audit_event','rate_limit'] LOOP
      EXECUTE format('ALTER TABLE %I.%I ENABLE ROW LEVEL SECURITY',schema_name,table_name);
      FOREACH api_role IN ARRAY ARRAY['anon','authenticated'] LOOP
        EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE %I.%I FROM %I',schema_name,table_name,api_role);
      END LOOP;
    END LOOP;
  END IF;
END $$;
COMMIT;
