CREATE TABLE teams (
 id TEXT PRIMARY KEY,
 version TEXT NOT NULL,
 proof TEXT NOT NULL,
 config TEXT NOT NULL,
 created TEXT NOT NULL,
 updated TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX teams_version ON teams(version, id);
--> statement-breakpoint
CREATE TABLE quotas (bucket TEXT PRIMARY KEY, minute INTEGER NOT NULL, uses INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX quotas_minute ON quotas(minute);
