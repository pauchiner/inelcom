-- Run as a database administrator after the application migrations.
-- Replace the role/password through your secret-management workflow.
CREATE ROLE mcp_reader LOGIN PASSWORD 'replace-me';

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM mcp_reader;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM mcp_reader;
GRANT USAGE ON SCHEMA public TO mcp_reader;

-- The MCP Worker needs only current authorization state and a minimal profile.
GRANT SELECT (id, name, email, email_verified) ON "user" TO mcp_reader;
GRANT SELECT (user_id, status) ON portal_membership TO mcp_reader;
GRANT SELECT (user_id, allowed, generation) ON mcp_permission TO mcp_reader;
GRANT SELECT (id, user_id, client_id, generation, revoked_at) ON mcp_grant TO mcp_reader;
GRANT SELECT (client_id, disabled) ON oauth_client TO mcp_reader;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE ALL ON TABLES FROM mcp_reader;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM mcp_reader;
