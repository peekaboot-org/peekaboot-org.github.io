Put this where only that server reads it, such as a profile file for that server, or set the
environment variable `PEEKABOOT_ENABLED=true`. In `application.yml` it would also turn Peekaboot
on in your tests and on every other deployment.

```yaml
peekaboot:
  enabled: true
```

Set the environment variable `PEEKABOOT_SECURITY_PASSWORD` from a secret. Spring Boot [binds
it](https://docs.spring.io/spring-boot/reference/features/external-config.html#features.external-config.typesafe-configuration-properties.relaxed-binding.environment-variables)
to `peekaboot.security.password`. If it is unset or blank, the application does not start and names
the property.

If your application's own Spring Security reads the `Authorization` header, read [Security,
Peekaboot's guard]({{ '/docs/security/' | relative_url }}#peekaboots-guard) first.
