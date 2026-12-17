CREATE TABLE IF NOT EXISTS accounts (
 id uuid PRIMARY KEY,
 username varchar(32) UNIQUE NOT NULL,
 password_hash text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 revision integer NOT NULL DEFAULT 0,
 preferences jsonb NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
 digest text PRIMARY KEY,
 account_id uuid NOT NULL REFERENCES accounts ON DELETE CASCADE,
 expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_owner ON sessions(account_id);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
CREATE TABLE IF NOT EXISTS projects (
 account_id uuid NOT NULL REFERENCES accounts ON DELETE CASCADE,
 position integer NOT NULL CHECK(position>=0),
 name text NOT NULL,
 body text NOT NULL,
 done boolean NOT NULL,
 description text NOT NULL,
 link text NOT NULL,
 PRIMARY KEY(account_id,position)
);
CREATE TABLE IF NOT EXISTS tasks (
 account_id uuid NOT NULL REFERENCES accounts ON DELETE CASCADE,
 position integer NOT NULL CHECK(position>=0),
 name text NOT NULL,
 body text NOT NULL,
 done boolean NOT NULL,
 description text NOT NULL,
 link text NOT NULL,
 PRIMARY KEY(account_id,position)
);
CREATE TABLE IF NOT EXISTS notes (
 account_id uuid NOT NULL REFERENCES accounts ON DELETE CASCADE,
 position integer NOT NULL CHECK(position>=0),
 name text NOT NULL,
 body text NOT NULL,
 done boolean NOT NULL,
 description text NOT NULL,
 link text NOT NULL,
 PRIMARY KEY(account_id,position)
);
CREATE TABLE IF NOT EXISTS snippets (
 account_id uuid NOT NULL REFERENCES accounts ON DELETE CASCADE,
 position integer NOT NULL CHECK(position>=0),
 name text NOT NULL,
 body text NOT NULL,
 done boolean NOT NULL,
 description text NOT NULL,
 link text NOT NULL,
 PRIMARY KEY(account_id,position)
);
