- **Username:** `peekaboot.security.username`, else your build's artifact id plus `-admin`,
  else `spring.application.name` plus `-admin`, else `peekaboot-admin`. A derived name is
  lowercased and other characters become `-`, so `Orders Service!` gives
  `orders-service--admin`.
- **Password**, the first that applies:
  1. `peekaboot.security.password` or the environment variable `PEEKABOOT_SECURITY_PASSWORD`.
     A deployment does not start without it. See [Troubleshooting]({{ '/docs/troubleshooting/' | relative_url }}#guard-needs-a-password).
  2. On a local run or a test, the hash stored in `security.properties`.
  3. On a local run or a test, a 26-character password generated on first start and printed in the startup log's
     `Peekaboot Security` block. See [when it is kept]({{ '/docs/security/' | relative_url }}#generated-password).
