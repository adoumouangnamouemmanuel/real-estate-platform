GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO lumavok_app;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO lumavok_app;
REVOKE ALL ON _prisma_migrations FROM lumavok_app;
REVOKE UPDATE, DELETE, TRUNCATE ON audit_event FROM lumavok_app;
