- **Username:** `peekaboot.security.username`, else your build's artifact id plus `-admin`,
  else `spring.application.name` plus `-admin`, else `peekaboot-admin`. A derived name is
  lowercased and other characters become `-`, so `Orders Service!` gives
  `orders-service--admin`.
- **Password**, the first that applies:
  1. `peekaboot.security.password` or the environment variable `PEEKABOOT_SECURITY_PASSWORD`.
     A deployment does not start without it.
  2. On a local run or a test, the hash stored in `security.properties`.
  3. On a local run or a test, a 26-character password generated on first start and printed once, in the startup log's
     `Peekaboot Security` block. Its hash is stored in `security.properties` in the
     [storage directory]({{ '/docs/configuration/' | relative_url }}#peekabootstorage) while
     storage is on, or at `peekaboot.security.credentials-file`. Without either, each start
     generates a new password.
