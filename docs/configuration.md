---
title: Configuration
lead: The settings you're likely to change, which launches turn Peekaboot on, and every peekaboot.* property with its default and what Peekaboot sets in your application.
permalink: /docs/configuration/
redirect_from:
  - /docs/how-activation-works/
  - /docs/auto-configured-defaults/
---

Looking for a property? The tables start at [Properties](#properties).

## Settings you're likely to change {#settings-youre-likely-to-change}

These eight cover most setups. Every property is under [Properties](#properties).

| Setting | Default | Change it when |
|---|---|---|
| [`peekaboot.enabled`](#peekaboot) | detected | `true` to run it on a deployment or in a test. `false` to keep it off a launch that counts as a [local run](#local-run). |
| [`peekaboot.security.password`](#peekabootsecurity) | unset | Set it from a secret on a deployment, as in [Quick start, on a server]({{ '/docs/quick-start/' | relative_url }}#on-a-server). |
| [`peekaboot.security.enabled`](#peekabootsecurity) | detected | `true` on a local run lets other machines in after signing in. `false` on a deployment when your own security protects `/peekaboot/**`. |
| [`peekaboot.dev-toolbar.enabled`](#peekaboot) | detected | `false` keeps the dashboard without the toolbar on your pages. |
| [`peekaboot.storage.traces.enabled`](#peekabootstorage) | `true` | `false` keeps traces in memory only. On disk their SQL has its literals as `?`, and bind values, logs and stack traces are unmasked. |
| [`peekaboot.error-page.override`](#peekabooterrorpage) | `false` | `true` shows Peekaboot's error page in place of your own, typically in a local profile. |
| [`peekaboot.unmasking.enabled`](#peekaboot) | `false` | `true` lets you reveal masked values. It needs a second opt-in, see [Security]({{ '/docs/security/' | relative_url }}#masking-opt-ins). |
| [`peekaboot.tracing.slow-trace-threshold`](#peekaboottracing) | `1s` | Your requests are slower or faster than that by design. It decides the Slow bucket and the SLOW badge. |

## When Peekaboot is on {#when-peekaboot-is-on}

Seven properties default according to how the application was launched.

| Property | Local run | Deployment | Test | Turns on |
|---|---|---|---|---|
| `peekaboot.enabled` | `true` | `false` | `false` | The dashboard, its API, and Peekaboot's defaults. |
| `peekaboot.dev-toolbar.enabled` | `true` | `false` | `false` | The toolbar on your HTML pages. |
| `peekaboot.storage.enabled` | `true` | `false` | `false` | Writing the charts, the run history and the traces to disk. |
| `peekaboot.error-page.enabled` | `true` | `false` | `false` | The error page in place of Boot's whitelabel page. |
| `peekaboot.sql-studio.enabled` | `true` | `false` | `false` | The dashboard's SQL Studio tab, which runs SQL on your data sources. |
| `peekaboot.security.enabled` | `false` | `true` | `false` | Peekaboot's HTTP Basic guard on `/peekaboot/**`. |
| `peekaboot.tracing.bind-parameters.enabled` | `true` | `false` | `true` | SQL bind values on query spans. |

Any value you set wins, in either direction: `application.yml`, an environment variable or a
system property. Each property is resolved on its own. Setting `peekaboot.enabled=true` on a
shared server gives you the dashboard, but no toolbar, no SQL Studio and no files in that host's home
directory.
The guard there needs a password, see [Quick start, on a
server]({{ '/docs/quick-start/' | relative_url }}#on-a-server).

### What counts as a local run {#local-run}

- **Local run:** an IDE run, `mvn spring-boot:run` or `gradle bootRun` on your own machine,
  including DevTools restarts.
- **Test:** a JUnit or Cucumber run, or the AOT processing step of a build.
- **Deployment:** every other launch, such as `java -jar`, a war or a native image, and anything
  in a container, except a run from VS Code in a Dev Container or a GitHub Codespace, see
  [below](#container-markers).

### Containers, devcontainers and Codespaces {#container-markers}

A container counts as a deployment, so Peekaboot is off there. An application you start from VS
Code inside a Dev Container, or in a GitHub Codespace, is a local run instead, as long as it runs
from your build output. It gets the [local run defaults](#when-peekaboot-is-on) and answers only
requests from the container itself. Desktop VS Code's port forwarding reaches it as `localhost`,
so the dashboard opens as usual.

A request through a published port (`-p` or `appPort`) or a Codespaces `*.app.github.dev` address
is refused. To open Peekaboot that way, set `peekaboot.security.enabled=true` and sign in, see
[Security, who can reach Peekaboot]({{ '/docs/security/' | relative_url }}#who-can-reach-peekaboot)
and [A generated password]({{ '/docs/security/' | relative_url }}#generated-password).

#### Recommended for development containers {#recommended-for-development-containers}

An application in a container is a local run only where the environment variable
`REMOTE_CONTAINERS=true` or `CODESPACES=true` is set and it runs from your build output. VS Code's
Dev Containers and Codespaces set them, so there you set nothing.

A launch that sets neither is a deployment. Examples are an application started by the container's
entrypoint, `docker compose up` or a `docker exec` shell, and one in a Dev Container opened from
Cursor, a JetBrains IDE or the devcontainer CLI. Turn the local features on in a profile file that
only that container reads, so `application.yml` stays the same everywhere:

```yaml
peekaboot:
  enabled: true
  dev-toolbar:
    enabled: true
  storage:
    enabled: true
  error-page:
    enabled: true
  sql-studio:
    enabled: true
  tracing:
    bind-parameters:
      enabled: true
```

Set the environment variable `PEEKABOOT_SECURITY_PASSWORD` in the container as well. Peekaboot's
guard stays on and asks for that password, and the error page shows the status and path only.
If your application's own Spring Security reads the `Authorization` header, read [Security,
Peekaboot's guard]({{ '/docs/security/' | relative_url }}#peekaboots-guard) first.

#### Recommended for production containers {#recommended-for-production-containers}

Leave Peekaboot off, which is the default. To turn it on, use the recipe below and leave bind
values off. Read [Production use]({{ '/docs/in-production/' | relative_url }}#before-you-turn-it-on)
first.

{% include facts/server-recipe.md %}

### Turning it on in tests {#turning-it-on-in-tests}

Tests start with Peekaboot off, so CI never picks up the dashboard or its defaults. A test that
needs Peekaboot turns it on:

```java
@SpringBootTest(properties = "peekaboot.enabled=true")
```

<div class="pk-callout pk-callout--warning" markdown="1">
On a local run the dashboard and API have no authentication and answer [only the machine the
application runs on]({{ '/docs/security/' | relative_url }}#who-can-reach-peekaboot). On a
deployment with `peekaboot.enabled=true`, Peekaboot's guard asks for credentials on every `/peekaboot/**`
request ([Quick start, on a
server]({{ '/docs/quick-start/' | relative_url }}#on-a-server)). Switch the guard off to use your
own security. Before setting
`peekaboot.enabled=true` anywhere other people can reach,
read [Production use]({{ '/docs/in-production/' | relative_url }}) and
[Security]({{ '/docs/security/' | relative_url }}).
</div>

### What each feature needs {#per-feature-switches}

Every feature also needs `peekaboot.enabled=true`.

| Feature | Switch | Also needs |
|---|---|---|
| Dashboard and API | `peekaboot.enabled` | A servlet web application with Spring MVC, and Actuator (the starter brings it). |
| Dev toolbar | `peekaboot.dev-toolbar.enabled` (detected) | A servlet web application. Request details and logs need tracing on. |
| Tracing | `peekaboot.tracing.enabled` (`true`) | A servlet web application. Request-detail and log capture come with it. |
| Insights | `peekaboot.insights.enabled` (`true`) | A servlet web application with Spring MVC and a Micrometer `MeterRegistry` bean. |
| Error page | `peekaboot.error-page.enabled` (detected) | A servlet web application with Spring MVC. |
| SQL Studio | `peekaboot.sql-studio.enabled` (detected) | A servlet web application with Spring MVC and a `DataSource` bean. |
| Peekaboot's guard | `peekaboot.security.enabled` (detected) | A servlet web application. |
| Summaries and run history | `peekaboot.lifecycle.enabled` (`true`) | Nothing. The Lifecycle tab and `/peekaboot/api/lifecycle/**` need a servlet web application. |
| Persisted history and traces | `peekaboot.storage.enabled` (detected) | A writable directory. A failed write logs a warning and Peekaboot carries on in memory. |
| [Spring Boot defaults](#what-peekaboot-sets-in-your-application) | `peekaboot.enabled` | A servlet web application. |

On WebFlux or a non-web application there is nothing at `/peekaboot/**`, no trace store, no
insights and none of the Spring Boot defaults. The startup summary and run history still work.
`spring.main.web-application-type` decides this. See [Quick start]({{ '/docs/quick-start/' | relative_url }}).

### Switch values {#switch-values}

These switches turn on only with `true`, in any case:

`peekaboot.enabled`, `peekaboot.dev-toolbar.enabled`, `peekaboot.storage.enabled`,
`peekaboot.storage.traces.enabled`, `peekaboot.error-page.enabled`,
`peekaboot.sql-studio.enabled`, `peekaboot.security.enabled`, `peekaboot.lifecycle.enabled`,
`peekaboot.tracing.enabled`, `peekaboot.tracing.async.enabled`, `peekaboot.tracing.event-listeners.enabled`,
`peekaboot.tracing.bind-parameters.enabled`,
`peekaboot.insights.enabled`.

`false`, `no`, `off` and `0` turn them off. Any other value stops startup with a report naming
the property and its value. A blank value, as compose leaves for an unset variable, counts as
unset.

`peekaboot.error-page.override` takes only `true` or `false`, in any case. Any other value stops
startup with the same report.

## Properties {#properties}

### General {#peekaboot}

| Property | Default | Effect |
|---|---|---|
| `peekaboot.enabled` | detected | Master switch for the dashboard, its API and Peekaboot's Spring Boot defaults. |
| `peekaboot.dev-toolbar.enabled` | detected | The dev toolbar on your HTML pages. |
| `peekaboot.unmasking.enabled` | `false` | Allows `unmask=true` on `/peekaboot/api/actuator/all/insights` to reveal the values that response masks. |

`unmasking.enabled` changes nothing on its own, see [Security, two opt-ins before a real value
is shown]({{ '/docs/security/' | relative_url }}#masking-opt-ins).

### Masking {#peekabootmasking}

| Property | Default | Effect |
|---|---|---|
| `peekaboot.masking.request-headers` | client-address headers | These request headers show as `******` wherever Peekaboot shows a request. A list you set replaces the default, and an empty value masks none. Headers masked for their name, such as `Authorization` or `Cookie`, stay masked whatever it says. |

The names are matched in any case. The default holds `X-Forwarded-For`, `X-Real-IP`, `Forwarded`,
`CF-Connecting-IP`, `CF-Connecting-IPv6`, `Cf-Pseudo-IPv4`, `True-Client-IP`, `X-Client-IP`,
`X-Cluster-Client-IP`, `Fastly-Client-IP`, `Fly-Client-IP`, `X-Original-Forwarded-For` and
`X-Envoy-External-Address`.

### Storage {#peekabootstorage}

| Property | Default | Effect |
|---|---|---|
| `peekaboot.storage.enabled` | detected | Whether anything is written. Off, every store lives in memory and never opens a file. |
| `peekaboot.storage.dir` | `${user.home}/.peekaboot/<groupId>.<artifactId>` | Where the files live. An explicit value is used as is, with no per-application subdirectory. |
| `peekaboot.storage.traces.enabled` | `true` | Whether traces, their logs and the error digest survive a restart while storage is on. `false` keeps them in memory only. |
| `peekaboot.storage.traces.flush-interval` | `1s` | How often trace data is written out. A crash usually loses the last interval. |
| `peekaboot.storage.traces.max-journal-size` | `64MB` | The size past which the trace journal is compacted. Text outside ASCII takes more room on disk, up to three times this size. |
| `peekaboot.storage.insights.interval` | `1m` | How often new insights history is written to disk. A crash loses at most this much. No effect while storage is off. |
| `peekaboot.storage.insights.max-age` | the coarsest level's span (30 days) | The oldest snapshot that is still loaded at startup. |

Zero or a negative `flush-interval`, `max-journal-size`, `insights.interval` or `insights.max-age`
stops startup. So does an `insights.interval` that is not a whole number of milliseconds, such as `500us`.

The default directory sits outside your project, so it survives `mvn clean`.
`<groupId>.<artifactId>` comes from `build-info.properties`, which the Spring Boot Maven plugin's
`build-info` goal or `springBoot { buildInfo() }` in Gradle generates. Without it the directory is
named after `spring.application.name`.

A second instance on a directory a running instance holds keeps everything in memory. See
[History is not saved although storage is
on]({{ '/docs/troubleshooting/' | relative_url }}#second-instance).

{% include facts/storage-files.md %}

On a POSIX file system Peekaboot creates the directory `rwx------` and every file `rw-------`.
An existing directory keeps its permissions. On Windows the platform defaults apply.

No file can fail your application. A file Peekaboot cannot use is dropped and the store starts
empty. A failed write logs one warning and Peekaboot carries on in memory.

### Peekaboot's guard {#peekabootsecurity}

| Property | Default | Effect |
|---|---|---|
| `peekaboot.security.enabled` | detected | Whether Peekaboot's HTTP Basic guard protects `/peekaboot/**`. |
| `peekaboot.security.username` | derived | The username the guard accepts. |
| `peekaboot.security.password` | unset | A fixed password. Nothing is generated or written to disk. A deployment needs one, see [Troubleshooting]({{ '/docs/troubleshooting/' | relative_url }}#guard-needs-a-password). |
| `peekaboot.security.credentials-file` | `security.properties` in the storage directory | Where the generated password's hash is stored, on a local run or a test. A path you set is written even while storage is off. Readable by its owner only. |

<span id="peekabootremoteaccess"></span>The username and password rules are under
[Security, Peekaboot's guard]({{ '/docs/security/' | relative_url }}#peekaboots-guard). How to keep
a generated password across restarts is under
[Security, a generated password]({{ '/docs/security/' | relative_url }}#generated-password).

### Error page {#peekabooterrorpage}

| Property | Default | Effect |
|---|---|---|
| `peekaboot.error-page.enabled` | detected | Renders Peekaboot's error page in place of Spring Boot's whitelabel page. |
| `peekaboot.error-page.override` | `false` | Renders Peekaboot's page even where the application has its own error page. |

See [Error page]({{ '/docs/error-page/' | relative_url }}) for what the page shows, when it
backs off and what `override` changes.

### Stack-trace folding {#peekabootstacktrace}

| Property | Default | Effect |
|---|---|---|
| `peekaboot.stack-trace.fold` | `true` | Collapses framework frames behind a disclosure on the error page and in the Logs tab. Off, every frame is shown. |
| `peekaboot.stack-trace.exclude` | unset | Patterns for the frames that fold. A non-empty list replaces the built-in list. |

A frame folds when its line contains a pattern as a substring. Your application's own frames
never fold. The built-in list is `java.lang.reflect.Method`, `jdk.internal.reflect`,
`sun.reflect`, `org.apache.catalina`, `org.apache.coyote`, `org.apache.tomcat`,
`org.springframework`, `org.thymeleaf`, `org.attoparser`, `jakarta.servlet`, `net.sf.cglib`,
`ByCGLIB`, `org.zalando.logbook`, `net.ttddyy.dsproxy`, `com.mysql` and `org.peekaboot`. Use
`fold: false` to stop folding, since `exclude: []` counts as unset.

### Lifecycle {#peekabootlifecycle}

| Property | Default | Effect |
|---|---|---|
| `peekaboot.lifecycle.enabled` | `true` | The startup and shutdown summaries and the run history behind the Lifecycle tab and `/peekaboot/api/lifecycle/**`. |

The startup summary shows the application name, build info, server, dashboard and datasource.
The shutdown summary shows the uptime and the start and stop times.

#### The URLs in the summary {#the-urls-in-the-summary}

```
 Service URL: http://localhost:8080
 Swagger UI: http://localhost:8080/swagger-ui.html
 Peekaboot Dashboard: http://localhost:8080/peekaboot/
```

Swagger UI appears with springdoc. The dashboard line appears only where the dashboard is
served.

### Health {#peekaboothealth}

| Property | Default | Effect |
|---|---|---|
| `peekaboot.health.fail-on-problems` | `false` | Also answer `503` from `/peekaboot/api/health` while a problem of severity error is current. |
| `peekaboot.health.timeout` | `10s` | How long `/peekaboot/api/health` waits for the health checks. A check still running then reads `DOWN`, so the call answers `503`. Must be positive; startup fails otherwise. |

See [API, health]({{ '/docs/api/' | relative_url }}#health).

### SQL Studio {#peekabootsqlstudio}

| Property | Default | Effect |
|---|---|---|
| `peekaboot.sql-studio.enabled` | detected | Whether the dashboard has its [SQL Studio]({{ '/docs/sql-studio/' | relative_url }}) tab. On for a local run, off for a deployment and a test. Whoever can open the dashboard can then run SQL on your databases, see [Security]({{ '/docs/security/' | relative_url }}#sql-studio). |
| `peekaboot.sql-studio.timeout` | `30s` | How long a statement may run before it is cancelled, rounded up to whole seconds. Must be positive; startup fails otherwise. |

### Tracing {#peekaboottracing}

| Property | Default | Effect |
|---|---|---|
| `peekaboot.tracing.enabled` | `true` | Whether the in-memory trace store exists, and with it the capture of each request's headers, parameters, resolved controller and log lines. Request and response bodies are not captured. |
| `peekaboot.tracing.async.enabled` | `true` | Records a span for each task run on one of Spring's task executors. The span fails when the task throws. Needs `spring.task.execution.propagate-context`, see [Traces, background work]({{ '/docs/traces/' | relative_url }}#background-work). |
| `peekaboot.tracing.event-listeners.enabled` | `true` | Records a span for each call of an `@EventListener` method. An `@Async` listener also needs `spring.task.execution.propagate-context`. See [Traces, event listeners]({{ '/docs/traces/' | relative_url }}#event-listeners). |
| `peekaboot.tracing.bind-parameters.enabled` | detected | Records the values of a statement's bind parameters. On for a local run and a test, off for a deployment. See [Security, what the dashboard and API show]({{ '/docs/security/' | relative_url }}#what-the-dashboard-and-api-expose) for what that means for exports. |
| `peekaboot.tracing.max-traces` | `1000` | Traces kept in the All bucket, oldest evicted first. |
| `peekaboot.tracing.max-spans-per-trace` | `500` | Spans kept per trace, oldest dropped past it. The trace counts them in `droppedSpans` and shows a `TRUNCATED` badge. |
| `peekaboot.tracing.max-error-traces` | `100` | Traces kept in the Errors bucket. |
| `peekaboot.tracing.max-slow-traces` | `100` | Traces kept in the Slow bucket. |
| `peekaboot.tracing.slow-trace-threshold` | `1s` | Duration, background async work excluded, at or above which a trace enters the Slow bucket and shows a SLOW badge. |
| `peekaboot.tracing.max-logs-per-trace` | `500` | Log entries kept per trace. |
| `peekaboot.tracing.max-untraced-logs` | `1000` | Log lines written outside any trace that are kept for the [log search]({{ '/docs/api/' | relative_url }}#log-search), oldest dropped first. |

`max-traces` and `max-spans-per-trace` must be at least `1`. For the other limits `0` keeps none.
A value below the minimum stops startup. `slow-trace-threshold` follows the rule for the
[issue thresholds](#issue-thresholds).

See [Traces, buckets, limits and memory]({{ '/docs/traces/' | relative_url }}#the-three-buckets)
for the worst case.

#### Issue thresholds {#issue-thresholds}

These decide the issues on a trace's spans. They do not change what is captured. See
[Issues]({{ '/docs/traces/' | relative_url }}#issues).

| Property | Default | Effect |
|---|---|---|
| `peekaboot.tracing.slow-span-threshold` | `100ms` | A span whose self time is at or above this gets SLOW. |
| `peekaboot.tracing.very-slow-span-threshold` | `500ms` | At or above this a span's self time gets VERY_SLOW instead of SLOW. |
| `peekaboot.tracing.slow-query-threshold` | `50ms` | A database query at or above this gets SLOW_QUERY and a SLOW label in the Queries tab. |
| `peekaboot.tracing.held-connection-threshold` | `100ms` | A JDBC connection that sits unused this long at a stretch while held gets CONNECTION_HELD. |
| `peekaboot.tracing.repeated-query-threshold` | `5` | A span that runs the same statement, literals ignored, this many times or more gets REPEATED_QUERY. At least `2`; a lower value stops startup. |

A bare number is milliseconds. Each threshold must be at least 1ms, and `very-slow-span-threshold`
at least `slow-span-threshold`; anything else stops startup.

### Insights {#peekabootinsights}

Which metrics the collector samples comes from a YAML file, see
[Insights]({{ '/docs/insights/' | relative_url }}#configuring-panels). Whether the history
survives a restart is set under [Storage](#peekabootstorage).

| Property | Default | Effect |
|---|---|---|
| `peekaboot.insights.enabled` | `true` | The collector, the `/peekaboot/api/insights/**` endpoints and the Insights tab. |
| `peekaboot.insights.host-details.enabled` | `true` | With `false`, the Overview, the startup banner and `/peekaboot/api/actuator/all/insights` leave out the OS version and architecture, the CPU model and topology, the network addresses with their hostnames, the process user, uid, gid, pid and parent processes, and the disk path and sizes. The `diskSpace` health component keeps its status without details. The Meters and Insights tabs, `/peekaboot/api/metrics` and `/peekaboot/api/insights` leave out the `disk.*` meters. The Environment tab masks `HOSTNAME`, `HOST`, `USER`, `USERNAME`, `LOGNAME`, `HOME`, `PWD`, `OLDPWD`, `COMPUTERNAME`, `USERPROFILE`, `USERDOMAIN`, `user.name`, `user.home`, `user.dir`, `os.version`, `os.arch` and `PID` like a secret, which `?unmask=true` reveals where `peekaboot.unmasking.enabled` allows it. |
| `peekaboot.insights.levels[n].interval` | `10s`, `1m`, `1h` | The sampling tick (level 0) and each coarser aggregation window. At most 16 levels. |
| `peekaboot.insights.levels[n].size` | `90`, `1440`, `720` | Entries kept per series at that level, at most 1,000,000. `interval` &times; `size` is how far back the charts reach. |
| `peekaboot.insights.config-location` | unset, so `peekaboot-insights.yml` on the classpath root | A Spring resource location for the panel file, merged over Peekaboot's bundled panels. A location that names nothing stops startup. |
| `peekaboot.insights.problems.cpu-high-percent` | `80` | [`CPU_HIGH`]({{ '/docs/api/' | relative_url }}#problems): the median process CPU, in percent. |
| `peekaboot.insights.problems.gc-overhead-percent` | `10` | `GC_OVERHEAD`: the median share of CPU time spent collecting garbage, in percent. |
| `peekaboot.insights.problems.heap-near-max-percent` | `90` | `HEAP_NEAR_MAX`: the median heap in use as a share of its maximum, in percent. |
| `peekaboot.insights.problems.thread-growth` | `50` | `THREAD_GROWTH`: how far the fewest live threads rise from a window's first quarter to its last. |
| `peekaboot.insights.problems.pool-waiting` | `1` | `POOL_WAITING`: connections waiting for the pool at once. |
| `peekaboot.insights.problems.server-errors-percent` | `5` | `SERVER_ERRORS`: the share of HTTP requests answered with a 5xx, in percent. |
| `peekaboot.insights.problems.error-logs` | `1` | `ERROR_LOGS`: lines logged at ERROR in the window. |

Setting `levels` replaces the whole list, so list every level you want. An invalid level set
stops startup with a message naming the problem.

Memory follows `size`, not `interval`, and Peekaboot logs the total at startup. See [what it
costs]({{ '/docs/insights/' | relative_url }}#what-it-costs).

### Reverse DNS {#peekabootreversedns}

| Property | Default | Effect |
|---|---|---|
| `peekaboot.reverse-dns.enabled` | `true` | Looks up the DNS names of the addresses the dashboard shows, in the background: the machine's own on the Overview tab and the callers' on the [Systems tab]({{ '/docs/systems/' | relative_url }}#callers). With `false`, every address shows without names and Peekaboot asks DNS nothing. |

Only loopback and private caller addresses are recorded, and other callers count as an external
client. A public address from `X-Forwarded-For` is looked up only if you took that header off
`peekaboot.masking.request-headers`.

## Spring Boot defaults Peekaboot changes {#what-peekaboot-sets-in-your-application}

Anything you set yourself wins. Peekaboot sets no `spring.task.execution.*` property.

| Property | Spring Boot default | Peekaboot default | Applies when | Effect |
|---|---|---|---|---|
| `management.otlp.metrics.export.enabled` | `true` | `false` | always | Metrics are not pushed to `localhost:4318`. Nothing leaves the process unless you opt in. |
| `jdbc.datasource-proxy.enabled` | `true` (datasource-micrometer's own) | `false` | Peekaboot off | None of your DataSources is wrapped. Set it to `true` if you use datasource-micrometer yourself. |
| `jdbc.datasource-proxy.type` | `SPRING_PROXY` (datasource-micrometer's own) | `PROXY` | `peekaboot.enabled`, servlet web application | Each Connection, Statement and ResultSet gets a plain JDK proxy, which costs less per query. Set `SPRING_PROXY` if Spring Cloud refresh or other code must unwrap your DataSource. |
| `management.tracing.sampling.probability` | `0.1` | `1.0` | `peekaboot.enabled`, servlet web application | Every request reaches the Traces tab, and every exporter you configured. |
| `spring.jpa.properties[hibernate.generate_statistics]` | `false` (Hibernate's own) | `true` | `peekaboot.enabled`, servlet web application | The `hibernate.*` panels on Insights get data. Hibernate statistics carry a runtime cost. |
| `management.observations.annotations.enabled` | `false` | `true` | `peekaboot.enabled`, servlet web application | `@Observed`, `@Timed` and `@Counted` work without extra wiring and record for every registry and exporter you configured. |
| `management.metrics.observations.include-active-long-task-timer` | `false` on Spring Boot 4.2; Spring Boot 4.1 always registers them | `true` | `peekaboot.enabled`, servlet web application | The HTTP in flight panel on Insights gets data. Every observation registers an `<observation>.active` long task timer, such as `http.server.requests.active`, which your metrics exporters send. |
| `management.opentelemetry.tracing.export.schedule-delay` | `5s` | `200ms` | `peekaboot.enabled`, servlet web application, dev toolbar on | The toolbar shows a request's trace while you are still on the page. Spans reach every exporter about 25 times more often than at Spring's default. |

Traces and logs need no export switch. Spring Boot creates OTLP exporters for them only once
you configure an endpoint. Peekaboot changes nothing on `/actuator/**`. See
[Security]({{ '/docs/security/' | relative_url }}#what-peekaboot-does-not-do).

<div class="pk-callout pk-callout--warning" markdown="1">
On your own machine these defaults are harmless. Check them before `peekaboot.enabled` is `true`
anywhere other people can reach. See [Production use]({{ '/docs/in-production/' | relative_url }}).
</div>

## Renamed keys and changed defaults {#renamed-keys}

An old key is ignored without a message, except the two 1.7.0 tracing switches, whose old plain value stops startup.

| Release | Before | From then on |
|---|---|---|
| 1.2.0 | `peekaboot.ui.tracing.slow-span-threshold-ms` | `peekaboot.tracing.slow-span-threshold-ms` |
| 1.2.0 | `peekaboot.ui.tracing.very-slow-span-threshold-ms` | `peekaboot.tracing.very-slow-span-threshold-ms` |
| 1.2.0 | `peekaboot.ui.tracing.slow-query-threshold-ms` | `peekaboot.tracing.slow-query-threshold-ms` |
| 1.2.0 | `peekaboot.dev-toolbar` | [`peekaboot.dev-toolbar.enabled`](#peekaboot) |
| 1.2.0 | `peekaboot.enable-unmasking` | [`peekaboot.unmasking.enabled`](#peekaboot) |
| 1.3.0 | `peekaboot.insights.persistence.interval` defaults to `1m` | defaults to `5m` |
| 1.3.0 | Peekaboot sets `management.info.env.enabled`, `management.info.java.enabled`, `management.info.os.enabled` and `management.info.process.enabled` | Peekaboot sets none of them |
| 1.3.0 | `jdbc.datasource-proxy.enabled` defaults to `true` | defaults to `false` while Peekaboot is off |
| 1.4.0 | `peekaboot.insights.persistence.interval` defaults to `5m` | defaults to `1m` |
| 1.5.0 | `management.metrics.observations.include-active-long-task-timer` keeps Spring Boot's default | `true` while Peekaboot is on in a servlet application |
| 1.7.0 | `peekaboot.tracing.slow-trace-threshold-ms` | [`peekaboot.tracing.slow-trace-threshold`](#peekaboottracing) |
| 1.7.0 | `peekaboot.tracing.slow-span-threshold-ms` | [`peekaboot.tracing.slow-span-threshold`](#issue-thresholds) |
| 1.7.0 | `peekaboot.tracing.very-slow-span-threshold-ms` | [`peekaboot.tracing.very-slow-span-threshold`](#issue-thresholds) |
| 1.7.0 | `peekaboot.tracing.slow-query-threshold-ms` | [`peekaboot.tracing.slow-query-threshold`](#issue-thresholds) |
| 1.7.0 | `peekaboot.tracing.async` | [`peekaboot.tracing.async.enabled`](#peekaboottracing) |
| 1.7.0 | `peekaboot.tracing.event-listeners` | [`peekaboot.tracing.event-listeners.enabled`](#peekaboottracing) |
| 1.7.0 | `peekaboot.insights.persistence.interval` | [`peekaboot.storage.insights.interval`](#peekabootstorage) |
| 1.7.0 | `peekaboot.insights.persistence.max-age` | [`peekaboot.storage.insights.max-age`](#peekabootstorage) |
| 1.7.0 | `peekaboot.remote-access.enabled` | removed; [`peekaboot.security.enabled=true`](#peekabootsecurity) lets other machines in behind a sign-in |
| 1.7.0 | `peekaboot.tracing.bind-parameters.enabled` on everywhere | on for a local run and a test, off on a deployment |
| 1.8.0 | `jdbc.datasource-proxy.type` keeps datasource-micrometer's default `SPRING_PROXY` | `PROXY` while Peekaboot is on in a servlet application |

## Examples {#worked-examples}

### A longer, coarser insights history {#a-longer-coarser-insights-history}

Replace the minute and hourly levels with one two-minute level to follow a long local session:

```yaml
peekaboot:
  insights:
    levels:
      - interval: 10s
        size: 360      # 1 hour of tick resolution
      - interval: 2m
        size: 2160     # 3 days
```

That is about the same memory as the defaults. The startup log reports the actual figure. See
[what it costs]({{ '/docs/insights/' | relative_url }}#what-it-costs).

### Memory-constrained {#memory-constrained}

Errors and Slow can keep a trace after All has evicted it, so scale them down with All. [Traces,
buckets, limits and memory]({{ '/docs/traces/' | relative_url }}#the-three-buckets) works out the
worst case.

```yaml
peekaboot:
  tracing:
    max-traces: 200
    max-spans-per-trace: 50
    max-logs-per-trace: 100
    max-untraced-logs: 200
    max-error-traces: 25
    max-slow-traces: 25
```

Requests with more than 50 spans get truncated, which shows as the `TRUNCATED` badge.

### Query-heavy application {#query-heavy-application}

A report or bulk export can issue hundreds of queries. Past the span cap, spans are dropped and
the row's query count under-reports. If the trace list shows `TRUNCATED` for one, raise the cap.
Every span kept costs memory.

```yaml
peekaboot:
  tracing:
    max-spans-per-trace: 1500
```
