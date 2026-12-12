If your application's own Spring Security reads the `Authorization` header, as HTTP Basic and
bearer tokens do, the guard and that security lock each other out. Switch one of them off.
