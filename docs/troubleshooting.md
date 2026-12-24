---
title: Troubleshooting
lead: Symptoms, their causes and the fix.
permalink: /docs/troubleshooting/
---

## `/peekaboot` returns 404 {#peekaboot-returns-404}

| Cause | Fix |
|---|---|
| Peekaboot is off. It is off by default for a deployment or a test. | Set `peekaboot.enabled=true` in `application.yml`, an environment variable or a system property. See [Configuration, when Peekaboot is on]({{ '/docs/configuration/' | relative_url }}#when-peekaboot-is-on). |
| The application runs in a container but was not started from VS Code in a Dev Container or a Codespace. That counts as a deployment. | Set `peekaboot.enabled=true`, `peekaboot.security.password` and the feature switches you want, such as `peekaboot.dev-toolbar.enabled`. See [Configuration, containers]({{ '/docs/configuration/' | relative_url }}#container-markers). |
| The application sets `server.servlet.context-path`. | Open the dashboard under that path, for example `/my-app/peekaboot`. The `/peekaboot` part cannot be changed. |
| The application sets `spring.mvc.servlet.path`. | Open the dashboard under that path, for example `/app/peekaboot/`. |
| The application is reactive (WebFlux) or not a web application. | None. Peekaboot's dashboard needs a servlet web application. |

The startup summary's `Peekaboot Dashboard` line shows the URL.

## Peekaboot is off in `@SpringBootTest` {#disabled-in-springboottest}

**Cause:** a test never counts as a local run, so Peekaboot stays off in CI. See [Configuration,
what counts as a local run]({{ '/docs/configuration/' | relative_url }}#local-run).

**Fix:** switch it on for the test that needs it.

```java
@SpringBootTest(properties = "peekaboot.enabled=true")
```

## The Traces tab is empty {#traces-tab-empty}

Check `tracingSpansPossible` in `GET /peekaboot/api/features`. With it `false` the tab names
`org.springframework.boot:spring-boot-starter-opentelemetry` as the dependency to add.

| `tracingSpansPossible` | Cause | Fix |
|---|---|---|
| `false` | No OpenTelemetry SDK on the classpath. | Keep `spring-boot-starter-opentelemetry`, which the Peekaboot starter brings in. See [Production use]({{ '/docs/in-production/' | relative_url }}#class-path). |
| `true` | Your configuration sets `management.tracing.sampling.probability` to `0`, which beats Peekaboot's `1.0`. | Check the effective value on the Environment tab and remove or raise your setting. |

A Traces tab that is missing altogether means `peekaboot.tracing.enabled=false`.

## Traces from before a restart are gone {#traces-gone-after-restart}

| Cause | Fix |
|---|---|
| Storage is off. It is off for anything but a local run, or `peekaboot.storage.enabled=false` turns it off. | Set `peekaboot.storage.enabled=true`, or run from the IDE, with `mvn spring-boot:run` or with `gradle bootRun`. |
| `peekaboot.storage.traces.enabled=false`. | Remove it. |
| The log said `another running instance writes to <dir>`. | See [History is not saved although storage is on](#second-instance). |
| The log said `Peekaboot traces: the files in <dir> come from another Peekaboot version or start with a damaged header; starting without them`. | None. Peekaboot deleted them, and this run writes new ones. |
| The log said `Peekaboot traces: cannot write to <dir> (...); traces from here on will not survive a restart`. | Make the directory writable, or point `peekaboot.storage.dir` at one that is. |
| The log said `Peekaboot traces: the journal in <dir> stopped (...); traces from here on will not survive a restart`. | Give the JVM more heap or lower `peekaboot.tracing.max-traces`. The traces stay complete in memory. |
| The log said `Peekaboot traces: the journal could not keep up and dropped N inputs; they will not survive a restart`, `Peekaboot traces: dropped N inputs that arrived while the stored traces were being restored`, `Peekaboot traces: could not apply N inputs that arrived while the stored traces were being restored (...)` or `Peekaboot traces: could not store span ... of trace ... (...); later failures are not logged`. | None. Some traces or spans are missing after the restart. |
| The log said `Peekaboot traces: skipped N unreadable lines in <dir>; restored the rest` or `Peekaboot traces: skipped N unreadable lines and M the store refused (...) in <dir>; restored the rest`. | None. Some traces are missing after the restart. |
| The log said `Peekaboot traces: cannot read <dir> (...); restored what was read before it`. | Check that the application can read the files in `<dir>`. |
| The storage directory differs between the two runs. | Set `peekaboot.storage.dir`, or generate `build-info.properties` in every build. See [Configuration, storage]({{ '/docs/configuration/' | relative_url }}#peekabootstorage). |

A trace that reads INTERRUPTED after a restart was still running when the application stopped.

## History is not saved although storage is on {#second-instance}

**Cause:** the startup log has `another running instance writes to <dir>`. That instance holds
the storage directory, so this one keeps its history in memory only.

**Fix:** stop the other instance and restart this one, or set `peekaboot.storage.dir` to give
this one its own directory.

See [Configuration, storage]({{ '/docs/configuration/' | relative_url }}#peekabootstorage).

## The error digest is empty after a restart or misses a failure {#error-digest-gone}

The [error digest]({{ '/docs/api/' | relative_url }}#error-digest) survives a restart on the
same switches as the traces above.

| Cause | Fix |
|---|---|
| The log said `another running instance writes to <dir>`. | See [History is not saved although storage is on](#second-instance). |
| The log said `Peekaboot errors: <dir>/errors.jsonl comes from another Peekaboot version or starts with a damaged header; starting without it`, `Peekaboot errors: skipped N unreadable lines in <dir>/errors.jsonl; restored the rest` or `Peekaboot errors: cannot record trace <traceId> in the error digest (...); the digest misses it`. | None. Some entries are missing after the restart. |
| The log said `Peekaboot errors: cannot read <dir>/errors.jsonl (...); starting without it`. | Check that the application can read the file. |
| The log said `Peekaboot errors: cannot write <dir>/errors.jsonl (...); the error digest from here on will not survive a restart`. | Make the directory writable, or point `peekaboot.storage.dir` at one that is. |

## Traces arrive late in tests {#traces-late-or-empty-in-tests}

**Cause:** spans arrive after a short delay. A test that reads `/peekaboot/api/traces/**` right
after its request sees none.

**Fix:** shorten the [export
delay]({{ '/docs/configuration/' | relative_url }}#what-peekaboot-sets-in-your-application) in
the test profile, or poll until `summary.complete` is `true`.

```yaml
management:
  opentelemetry:
    tracing:
      export:
        schedule-delay: 50ms
```

## A test sees an extra Logback root appender {#extra-root-appender}

**Cause:** the Logback root logger is shared by the whole JVM. In a test run, a cached Spring test
context leaves its `peekaboot` appender on the root logger, and later contexts in the same JVM see
it. The number of appenders named `peekaboot` depends on test order.

**Fix:** a test that asserts on the root logger's appenders filters out every appender named
`peekaboot` first.

```java
import ch.qos.logback.classic.Logger;
import java.util.ArrayList;
import java.util.List;
import org.slf4j.LoggerFactory;

Logger root = (Logger) LoggerFactory.getLogger(org.slf4j.Logger.ROOT_LOGGER_NAME);
List<String> appenders = new ArrayList<>();
root.iteratorForAppenders().forEachRemaining(appender -> appenders.add(appender.getName()));
appenders.removeIf("peekaboot"::equals);
```

## A trace shows a TRUNCATED badge or fewer queries than expected {#traces-tab-truncated}

**Cause:** the trace hit `peekaboot.tracing.max-spans-per-trace` (default `500`). The oldest
spans were dropped, and their queries with them.

**Fix:** raise `peekaboot.tracing.max-spans-per-trace`. See [Configuration, query-heavy
application]({{ '/docs/configuration/' | relative_url }}#query-heavy-application).

## A trace has no logs {#trace-has-no-logs}

| Cause | Fix |
|---|---|
| Tracing is off. | Remove `peekaboot.tracing.enabled: false`. |
| The application does not log through Logback. | None. Log capture works with Logback only. |
| The log line was written on a thread without the trace context. | Find it with `GET /peekaboot/api/logs?q=<text>`. For `@Async` and other executor work, see [the next entry](#async-work-missing). |

See [Traces, what gets recorded]({{ '/docs/traces/' | relative_url }}#what-gets-captured).

## `@Async` work is missing or shows up as separate traces {#async-work-missing}

{% include facts/propagate-context.md %}

Also check that `peekaboot.tracing.async.enabled` and `peekaboot.tracing.enabled` are not set to
`false`. See [Traces, background
work]({{ '/docs/traces/' | relative_url }}#background-work).

## Startup fails with "Failed to bind properties" {#old-tracing-switch}

The report reads `Failed to bind properties under 'peekaboot.tracing.async'`, or the same under
`peekaboot.tracing.event-listeners`.

**Cause:** a setting still uses the old switch, `peekaboot.tracing.async=false` or
`peekaboot.tracing.event-listeners=false`, in a properties file, as a system property or in its
environment variable form. Each is a group now, so a plain value stops startup.

**Fix:** use `peekaboot.tracing.async.enabled` or `peekaboot.tracing.event-listeners.enabled`
instead. See [Configuration, tracing]({{ '/docs/configuration/' | relative_url }}#peekaboottracing).

## The toolbar does not appear {#toolbar-never-appears}

| Cause | Fix |
|---|---|
| `peekaboot.dev-toolbar.enabled` is off. It is on only for a local run, and `peekaboot.enabled=true` does not switch it on. | Set `peekaboot.dev-toolbar.enabled: true` where you want the toolbar. |
| The response is not HTML with a `</body>` tag. JSON responses and redirects never get a bar. | Open the request's trace on the Traces tab. Calls made from Swagger UI show in its bar. |
| The HTML response is larger than 2 MiB, or the request sends `X-Requested-With`. | Open the request's trace on the Traces tab. See [Dev toolbar, pages that get the bar]({{ '/docs/dev-toolbar/' | relative_url }}#where-the-bar-appears). |
| On a local run, the page was opened from another machine, or through a public tunnel such as ngrok or a reverse proxy. | See [The dashboard returns 403 on a local run](#dashboard-403). |

## The toolbar says "could not start" {#toolbar-could-not-start}

The bar reads:

```
Peekaboot toolbar could not start — sign in, or check that its script is allowed to load
```

**Cause:** the toolbar script was blocked. Either security in front of `/peekaboot/**` requires
a login, or a `Content-Security-Policy` with a nonce-only `script-src` refuses the script.

**Fix:** sign in to the dashboard, or allow `/peekaboot/ui/toolbar/toolbar.js` in your
`script-src`. See [Security, the dev toolbar asks the reader to sign
in]({{ '/docs/security/' | relative_url }}#toolbar-requires-sign-in).

## The Meters tab is missing {#meters-tab-missing}

**Cause:** there is no `MeterRegistry` bean. `GET /peekaboot/api/features` then reports
`metrics: false`.

**Fix:** find what excludes Spring Boot Actuator's metrics auto-configuration and remove it.
See [The dashboard, which tabs
appear]({{ '/docs/dashboard/' | relative_url }}#conditionally-shown-tabs).

## The SQL Studio tab is missing {#sql-studio-missing}

| Cause | Fix |
|---|---|
| The launch is a deployment or a test, or `peekaboot.sql-studio.enabled=false` is set. | Read [Security, SQL Studio]({{ '/docs/security/' | relative_url }}#sql-studio), then set `peekaboot.sql-studio.enabled=true`. |
| The application has no `DataSource` bean. | None. SQL Studio needs one. |

## SQL Studio refuses to run a statement {#sql-studio-refused}

| Message | Cause | Fix |
|---|---|---|
| `SQL Studio answers only requests from its own page.` | A proxy in front of the application changes the `Host` header and serves the dashboard over plain HTTP. | Let the proxy pass `Host` on, or serve the dashboard over HTTPS. |
| `The application answered HTTP 403 before the request reached SQL Studio. Its CSRF protection is the likely cause. Try again, or reload this page.` | Your application's own security refused the request. | Reload the page, so that SQL Studio reads a new CSRF token. If the message comes back, let a signed-in user send a `POST` to `/peekaboot/**`. |
| `This statement was already received. It runs only once. It may still be running.` | The browser sent the same statement a second time, for example after the connection broke. | With **Commit changes** ticked, check the data before you run it again. Without it, run it again. |

## The Insights tab is missing or a panel says "No data" {#insights-tab-missing-or-no-data}

| Symptom | Cause | Fix |
|---|---|---|
| Insights tab missing | `peekaboot.insights.enabled=false`, or there is no `MeterRegistry`. | Remove the setting, or see [the Meters tab is missing](#meters-tab-missing). |
| Your panels are replaced by the default ones | Your `peekaboot-insights.yml` is invalid. The startup log has an `ERROR` containing `is invalid; discarding it entirely`. | Fix the file as the log message says. |
| A panel says "No data" | The panel's meters are not registered. | Look the meter up on the Meters tab. A meter that is not there cannot be charted. |

See [Insights, when the tab
appears]({{ '/docs/insights/' | relative_url }}#when-the-tab-appears).

## Liquibase dates are hours off on MySQL {#liquibase-dates-off-on-mysql}

**Cause:** MySQL stores `DATEEXECUTED` without a zone, so every date on the Liquibase tab is
off by the difference between the server's and the JVM's time zone.

**Fix:** have MySQL Connector/J read `DATETIME` as a timestamp in the server's zone, on that
DataSource:

```yaml
spring:
  datasource:
    hikari:
      data-source-properties:
        connectionTimeZone: SERVER
        treatMysqlDatetimeAsTimestamp: true
```

## Values show as `******` {#values-show-as-asterisks}

**Cause:** Peekaboot masks values whose key or content looks like a secret. The rules can miss
a secret or mask a harmless value. See [Security, what gets masked, and
how]({{ '/docs/security/' | relative_url }}#what-gets-masked-and-how).

**Fix:** set `peekaboot.unmasking.enabled: true`. Then use the "Show secrets" toggle on the
Environment and Config tabs, or add `?unmask=true` to `GET /peekaboot/api/actuator/all/insights`.
You need both. See [Security, two opt-ins before a real value is
shown]({{ '/docs/security/' | relative_url }}#masking-opt-ins).

## The dashboard returns 401 {#dashboard-401}

**Cause:** Peekaboot's HTTP Basic guard is on, as it is on a deployment and on a local run with
`peekaboot.security.enabled=true`. It asks for credentials on every `/peekaboot/**` request,
including one your own Spring Security chain signed in. A VPN, a proxy or a gateway in front does
not satisfy it.

**Fix:** one of these.

- Use the username and the password you set in `peekaboot.security.password`. A deployment
  has no generated password. On a local run or a test, use the generated one from the
  `Peekaboot Security` block in the startup log. If it is gone, see
  [The generated password is gone or changes](#password-changes-on-restart).
- Set `peekaboot.security.enabled=false` where your own security protects the dashboard. If that
  security reads the `Authorization` header, see [the lockout]({{ '/docs/security/' | relative_url }}#guard-lockout).

See [Security, securing the dashboard]({{ '/docs/security/' | relative_url }}#securing-the-dashboard).

## The dashboard returns 403 on a local run {#dashboard-403}

**Cause:** on a local run Peekaboot answers only the machine the application runs on. A request
from another machine gets a `403`, and so does one a public tunnel such as ngrok or a reverse
proxy relays. So does
one through a published container port or a Codespaces `*.app.github.dev` address, see
[Configuration, containers]({{ '/docs/configuration/' | relative_url }}#container-markers).

**Fix:** one of these.

- Open an SSH tunnel to the machine's own `localhost`, then use
  `http://localhost:8080/peekaboot/` on yours:

  ```bash
  ssh -L 8080:localhost:8080 <host>
  ```

- Set `peekaboot.security.enabled=true`. Other machines then sign in with the credentials in the
  startup log, see [A generated password]({{ '/docs/security/' | relative_url }}#generated-password).
  Where your application's own security reads the `Authorization` header, [the guard locks it
  out]({{ '/docs/security/' | relative_url }}#guard-lockout), so use the tunnel.

See [Security, who can reach Peekaboot]({{ '/docs/security/' | relative_url }}#who-can-reach-peekaboot).

## Signed-out visitors see a sign-in notice or a login dialog on application pages {#credential-dialog-on-toolbar-pages}

**Cause:** the toolbar and Peekaboot's guard are both on, which is a deployment with the toolbar
on, or a local run with `peekaboot.security.enabled=true`. A visitor who has
not signed in to Peekaboot sees the toolbar's "could not start" notice at the bottom of your
application's pages. Over HTTPS or on `localhost`, no credential dialog opens on those pages. The
dialog opens only at `/peekaboot/`, where the notice's link leads. Over plain HTTP to another
host, the browser asks for credentials on every one of those pages.

**Fix:** on a deployment, remove `peekaboot.dev-toolbar.enabled: true`. It is off there by default.
If you keep the toolbar on, serve the application over HTTPS. See [Configuration, when Peekaboot is on]({{ '/docs/configuration/' | relative_url }}#when-peekaboot-is-on).

## Startup refuses without a guard password {#guard-needs-a-password}

**Cause:** Peekaboot's guard is on and has no usable password.

**Fix:**

{% include facts/guard-needs-a-password.md %}

See [Security, Peekaboot's guard]({{ '/docs/security/' | relative_url }}#peekaboots-guard).

## The generated password is gone or changes {#password-changes-on-restart}

**Cause:** Peekaboot did not keep it.

{% include facts/generated-password.md %}

A log line `another running instance writes to <dir>` also stops it being saved. See
[History is not saved although storage is on](#second-instance).

**Fix:** one of these.

- Set `peekaboot.security.password`. It replaces the generated one and never changes.
- Set `peekaboot.storage.enabled=true`.
- Set `peekaboot.security.credentials-file` to a path.

See [Configuration, `peekaboot.security`]({{ '/docs/configuration/' | relative_url }}#peekabootsecurity).

## Peekaboot's error page does not appear {#error-page-not-shown}

**Cause:** one of these.

- `peekaboot.error-page.enabled` is off. It is on only for a local run.
- The application has its own error page, or sets `spring.web.error.whitelabel.enabled=false`.
  See [Error page]({{ '/docs/error-page/' | relative_url }}#own-error-page).
- {% include facts/error-page-accept.md %}

**Fix:** set `peekaboot.error-page.enabled: true` on a deployment. To show Peekaboot's page
in place of your own, set `peekaboot.error-page.override: true`, typically in your local
profile. See [Error page]({{ '/docs/error-page/' | relative_url }}#override).

## Peekaboot's error page replaces your own {#error-page-replaces-own}

**Cause:** `peekaboot.error-page.override: true` is set. Without it, Peekaboot's page never
replaces an error page the application has.

**Fix:** remove `override`, or set it only in your local profile. To switch the page off
entirely, set `peekaboot.error-page.enabled: false`.

## Stack frames are hidden {#stack-frames-hidden}

**Cause:** stack-trace folding is on, which is the default. Framework frames collapse
behind a toggle on the error page and in the Logs tab.

**Fix:** click the toggle to expand them. To stop folding, set
`peekaboot.stack-trace.fold: false`. To change which frames fold, set
`peekaboot.stack-trace.exclude`. See [Configuration,
`peekaboot.stack-trace`]({{ '/docs/configuration/' | relative_url }}#peekabootstacktrace).
