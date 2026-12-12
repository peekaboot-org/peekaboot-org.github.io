On a deployment, startup stops until `peekaboot.security.password` is set, for example from a
secret or `PEEKABOOT_SECURITY_PASSWORD`. Peekaboot generates no password there. A password stored
by an earlier run does not count, and neither does a blank value. Or set `peekaboot.security.enabled=false` and protect
`/peekaboot/**` with your own security.

While the guard is on, a password that contains `${` is refused on every launch, such as a
placeholder whose variable is not set. Set the variable the placeholder names.
