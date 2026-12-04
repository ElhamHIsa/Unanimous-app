# Connect with `psql`

Open terminal. If `psql --version` says the command was not found, install the PostgreSQL **client**:

```sh
sudo apt install postgresql-client
```

```sh
PGSSLROOTCERT=system PGSSLMODE=verify-full psql "YOUR_EXTERNAL_DATABASE_URL"
```