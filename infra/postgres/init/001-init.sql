-- Init script to create financeuser and finance_os database on first init
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'financeuser') THEN
    CREATE ROLE financeuser WITH LOGIN PASSWORD 'financepass';
  END IF;
  IF NOT EXISTS (SELECT FROM pg_database WHERE datname = 'finance_os') THEN
    -- Create database owned by financeuser
    PERFORM pg_sleep(0); -- no-op placeholder
    CREATE DATABASE finance_os OWNER financeuser;
  END IF;
END
$$;

-- Note: This script intentionally does not create application tables; migrations handle schema.
