---
title: Production use
lead: What to set before you turn Peekaboot on for a deployment, what it changes and costs, and how to keep it out of a production build.
permalink: /docs/in-production/
---

Peekaboot is built for one process on your own machine, with no collector or backend to run.
[Traces, limitations]({{ '/docs/traces/' | relative_url }}#tracing-vs-distributed-tracing) says what that
leaves to a tracing backend.

<span id="what-happens-on-a-deployment"></span><span id="what-happens-when-you-deploy"></span>A
deployment is every launch that is neither a local run nor a test, such as `java -jar`, a war, a
native image or a container image. Peekaboot is off there until you turn it on.
[Configuration, when Peekaboot is
on]({{ '/docs/configuration/' | relative_url }}#when-peekaboot-is-on) has what each switch does
there.

## Before you turn it on {#before-you-turn-it-on}

<span id="if-you-run-it-somewhere-shared"></span>Three things before `peekaboot.enabled=true`
reaches a deployment or a machine other people use:

1. **Turn it on only where you want it.** Set `peekaboot.enabled=true` on that deployment. The
   startup summary has no `Peekaboot Dashboard:` line where it is off. A launch that [counts as
   local]({{ '/docs/configuration/' | relative_url }}#local-run) turns it on by itself, on a
   server too, and answers only that machine ([Security, who can reach
   Peekaboot]({{ '/docs/security/' | relative_url }}#who-can-reach-peekaboot)). Set
   `peekaboot.enabled=false` there.
1. **Set the password.** Set `peekaboot.security.password`, from a secret, see [Security,
   Peekaboot's guard]({{ '/docs/security/' | relative_url }}#peekaboots-guard). Or set
   `peekaboot.security.enabled=false` and put a
   [`SecurityFilterChain`]({{ '/docs/security/' | relative_url }}#securing-the-dashboard) in
   front first.
1. **Mind the network.** Whoever passes reads everything under [what the dashboard and API
   show]({{ '/docs/security/' | relative_url }}#what-the-dashboard-and-api-expose). With [SQL
   Studio]({{ '/docs/security/' | relative_url }}#sql-studio) on, they can also change your data.
   `management.endpoints.web.exposure` does not affect `/peekaboot/**`. Use an internal-only
   ingress, a VPN, or a proxy that forwards `/peekaboot/**` only from trusted sources. Serve the
   application over HTTPS, because the password travels with every request.

On that deployment, this covers the first two:

{% include facts/server-recipe.md %}

## Optional hardening {#optional-hardening}

- If Peekaboot must never ship, keep the starter out of the production artifact. See [Keeping
  it out of the artifact entirely](#keeping-it-out-of-the-artifact-entirely).
- Set `peekaboot.tracing.enabled=false` unless you need traces with their headers, parameters and
  logs.
- Set `management.tracing.sampling.probability`,
  `spring.jpa.properties[hibernate.generate_statistics]`,
  `management.observations.annotations.enabled` and
  `management.metrics.observations.include-active-long-task-timer` yourself where you want Spring
  Boot's values. See the [Spring Boot defaults Peekaboot
  changes]({{ '/docs/configuration/' | relative_url }}#what-peekaboot-sets-in-your-application).
- Leave [SQL Studio]({{ '/docs/security/' | relative_url }}#sql-studio) off. It is off on a deployment
  unless you set `peekaboot.sql-studio.enabled=true`.
- Leave `peekaboot.unmasking.enabled=false`. With it on, anyone who can reach `/peekaboot/**` can
  add `?unmask=true`.
- Don't treat masking as complete. Log messages, SQL and request data are masked only where a
  rule recognises them.

## What it changes while it is on {#what-it-costs-while-it-is-on}

Peekaboot changes a few Spring Boot defaults: every request is sampled, Hibernate statistics
are on, `@Observed`, `@Timed` and `@Counted` record, every observation registers an `.active` long
task timer, and with the toolbar on spans are exported every 200 ms. A value you set wins. [Configuration, Spring Boot defaults Peekaboot
changes]({{ '/docs/configuration/' | relative_url }}#what-peekaboot-sets-in-your-application)
lists them and what each costs. `peekaboot.tracing.enabled=false` changes none of them.

It also adds these while `peekaboot.enabled` and `peekaboot.tracing.enabled` are true:

| Change | Effect |
|---|---|
| Handler and view spans | A span around each controller method and each rendered view, sent to every exporter |
| Async task spans | A span around each task a Spring task executor runs inside a trace, sent to every exporter. Turn off with `peekaboot.tracing.async.enabled=false`. |
| Event listener spans | A span around each `@EventListener` call inside a trace, sent to every exporter. Listener beans become proxies. Turn off with `peekaboot.tracing.event-listeners.enabled=false`. |
| Bind values on query spans | Not recorded on a deployment unless you set `peekaboot.tracing.bind-parameters.enabled=true`. An exporter of yours then receives them unmasked. See [Security]({{ '/docs/security/' | relative_url }}#what-the-dashboard-and-api-expose). |
| Database product on query spans | Each query span sent to your exporters carries `peekaboot.db.product`, such as `H2` or `POSTGRESQL`, where the JDBC URL names a product Peekaboot knows. The `jdbc.query` metric does not carry it. |
| Masked SQL on query spans | A statement the OpenTelemetry JDBC instrumentation records no text for, such as a plain (non-prepared) statement it cannot parse or a stored-procedure call, gets `peekaboot.db.query.text` on its query span, the SQL with every literal replaced by `?`, and `peekaboot.db.query.masked-to-the-end` where the rest of it became one `?`. Without `datasource-micrometer-opentelemetry`, each statement's `jdbc.query[N]` tag on the query span reaches your exporters with every literal replaced by `?`, and `peekaboot.db.query.masked-to-the-end` where the rest of it became one `?`. A span the instrumentation did not name is named after the statement's first keyword, also set as `db.operation.name`; a stored-procedure call keeps the name the instrumentation gave it. A LIKE's `escape '\'` stays as written. Sent to every exporter. |
| Validation tags on handler spans | A handler span that renders a form again with its binding or validation errors carries `peekaboot.validation.objects`, `.error-count`, `.fields` and `.codes`, never the rejected values or messages. Sent to every exporter. |
| Static-resource marker on server spans | The server span of a request Spring's static resource handler serves carries `peekaboot.static-resource`, sent to every exporter. Peekaboot keeps no trace of one that loads. |
| HTML response buffering | With the dev toolbar on, an HTML page reaches the browser only once it is complete, so the toolbar can be added. A page over 2 MiB is sent as it is written and gets no toolbar. |
| `Server-Timing` header | Every traced response carries its trace id. A static asset that loads carries none. |
| Log capture | Every log event is captured. The Logback root logger carries an extra appender named `peekaboot`, which a test that lists appenders sees. See [Troubleshooting]({{ '/docs/troubleshooting/' | relative_url }}#extra-root-appender). |

Peekaboot adds no `/actuator` exposure. See [Security, Peekaboot leaves `/actuator`
alone]({{ '/docs/security/' | relative_url }}#what-peekaboot-does-not-do).

## Measured overhead {#measured-overhead}

Turning Peekaboot on at its default settings changed a Spring PetClinic application like this,
against the same application without the starter. Each figure is the median of three
10-minute runs at a steady request rate, after a 5-minute warm-up.

| Without Peekaboot → with it | 50 req/s | 200 req/s | 500 req/s |
|---|---|---|---|
| p50 latency, ms | 1.64 → 2.02 (+0.38) | 1.14 → 1.44 (+0.30) | 1.02 → 1.35 (+0.33) |
| p90 latency, ms | 4.34 → 4.86 (+0.52) | 3.52 → 3.90 (+0.38) | 3.49 → 3.88 (+0.39) |
| p99 latency, ms | 12.97 → 13.50 (+0.53) | 6.22 → 6.58 (+0.36) | 6.68 → 7.84 (+1.16) |
| p99.9 latency, ms | 20.26 → 19.97 (-0.29) | 12.15 → 12.60 (+0.45) | 13.57 → 15.10 (+1.53) |
| CPU used, in CPUs | 0.06 → 0.08 (+0.02) | 0.16 → 0.20 (+0.04) | 0.34 → 0.48 (+0.14) |
| Container memory, MiB | 425 → 600 (+175) | 485 → 685 (+200) | 614 → 802 (+188) |
| Live heap after a full GC, MiB | 44 → 67 (+23) | 62 → 85 (+23) | 97 → 122 (+25) |

p99.9 moves from run to run by more than the table's smallest differences: the three runs
without Peekaboot at 50 req/s ranged from 19.5 to 23.6 ms. Container memory at the default
settings differed by up to 59 MiB between runs.

Startup to the first answered request took 4,190 ms without Peekaboot and 5,805 ms with it
(+1,615 ms), the median of 20 cold starts.

With the starter on the classpath and Peekaboot off, the application paid +0.03 to
+0.06 ms at p50, up to +0.03 CPUs at 500 req/s, 4 to 23 MiB of memory, and +320 ms of startup.
That is the cost of what [the starter brings](#class-path) while off. PetClinic already uses
Actuator, so the figures leave out what Actuator costs an application without it.

With `management.tracing.sampling.probability=0.1`, Peekaboot was not cheaper. p50 and p90
latency matched the default's. CPU matched it at 50 and 500 req/s and was 0.03 CPUs higher at
200 req/s. p99 at 500 req/s was 0.18 ms higher. Container memory was 54 to 79 MiB lower.

What single steps cost, in time on one thread:

| Operation | Cost |
|---|---|
| Recording a request's headers and parameters (12 headers, 2 parameters) | 19.4 µs |
| Recording a log line | 0.16 µs, or 5.8 µs with a 60-frame stack trace |
| Masking the literals of a SQL statement | 1.5 µs |
| Storing a span | 0.49 µs |
| Storing a trace of 20 spans | 6.0 µs |
| Storing the trace of a failed request, with its logged exception | 68 µs |

These are single steps and do not add up to a request. A whole request of this mix, with its
queries, logs and spans, cost 0.2 to 0.4 ms of CPU.

Measured on one AMD Ryzen 7 PRO 8700GE host, with Spring Boot 4.2.0, Temurin 25 and
PostgreSQL 19.0 at default settings. The application had 4 CPUs (2 cores), 2 GiB of memory and
`-Xmx1g`. The load was a fixed mix of page views, form posts and 1% errors, sent with few request
headers where the request row above uses 12, and nobody viewed the dashboard or called the API. Peekaboot was a development build after 1.7.0. The [method and every
run]({{ site.repository_url }}/blob/HEAD/peekaboot-benchmarks/README.md) are in the repository.

## Uptime monitors {#uptime-monitors}

Point a monitor at `/peekaboot/api/health` with an `Authorization: Basic ...` header made from
Peekaboot's credentials. It answers `503` when the application is down, and its body names the
failing component and its target. A monitor with no credentials keeps using `/actuator/health`.
Set its timeout above `peekaboot.health.timeout` (`10s` by default), see [API,
health]({{ '/docs/api/' | relative_url }}#health).

## Memory {#memory}

{% include facts/trace-memory.md -%}
See [Traces, buckets, limits and
memory]({{ '/docs/traces/' | relative_url }}#the-three-buckets).

The Insights history is sized by `peekaboot.insights.levels` and by how many series the
enabled panels produce.
{% include facts/insights-memory.md -%}
Peekaboot logs the estimate at startup. See [Insights, what it
costs]({{ '/docs/insights/' | relative_url }}#what-it-costs).

To size either down, see [Configuration, memory-constrained]({{ '/docs/configuration/' | relative_url }}#memory-constrained).

## What it cannot do {#what-it-cannot-do}

- **One process, short history.** See [Traces,
  limitations]({{ '/docs/traces/' | relative_url }}#tracing-vs-distributed-tracing).
- **Minimal access control.** On a deployment its guard is HTTP Basic with one credential and
  no throttle on failed attempts. See [Security, Peekaboot's guard]({{ '/docs/security/' | relative_url }}#peekaboots-guard).

## The starter is on the classpath even when Peekaboot is off {#class-path}

Adding the starter pulls in `spring-boot-starter`, `spring-boot-starter-actuator`,
`spring-boot-starter-opentelemetry`, `datasource-micrometer-spring-boot` and
`datasource-micrometer-opentelemetry`, which capture your JDBC queries. With
`peekaboot.enabled=false` that means:

- Spring Boot's default exposure serves `/actuator` and `/actuator/health` over HTTP. An
  application that had no Actuator gains both.
- A `MeterRegistry` exists, with Spring Boot's JVM, system and Logback meters.
- OpenTelemetry tracing is present. Nothing is sent until you configure an exporter endpoint.
- datasource-micrometer is present. Peekaboot sets `jdbc.datasource-proxy.enabled=false`, so
  none of your DataSources is wrapped. Set it to `true` if you use datasource-micrometer
  yourself.
- JSqlParser 5.3 is on your classpath, brought by `datasource-micrometer-opentelemetry`. See
  [JSqlParser on your classpath](#jsqlparser).

Peekaboot requires the OpenTelemetry bridge the starter brings. Brave is not supported: with the
Brave bridge the Traces tab stays empty and the toolbar never shows a trace.

If that is not acceptable, keep the starter out of the artifact.

### JSqlParser on your classpath {#jsqlparser}

JSqlParser has two effects. Neither needs Peekaboot switched on.

**JaCoCo prints a stack trace.** The JaCoCo agent cannot instrument JSqlParser's
`CCJSqlParserTokenManager`. The first time a test JVM parses SQL with JSqlParser, the agent
prints a stack trace that ends in `MethodTooLargeException`. The tests still pass.

With Peekaboot enabled that is the first SQL query. With `peekaboot.enabled=false` it is a
Spring Data JPA repository with a native `@Query`, or any query once you set
`jdbc.datasource-proxy.enabled=true`. Exclude JSqlParser from instrumentation.

Maven:

```xml
<plugin>
    <groupId>org.jacoco</groupId>
    <artifactId>jacoco-maven-plugin</artifactId>
    <configuration>
        <excludes>
            <exclude>net.sf.jsqlparser.*</exclude>
        </excludes>
    </configuration>
</plugin>
```

Gradle (Kotlin DSL):

```kotlin
tasks.withType<Test>().configureEach {
    extensions.configure(JacocoTaskExtension::class) {
        excludes = listOf("net.sf.jsqlparser.*")
    }
}
```

**Spring Data JPA uses it.** Spring Data JPA logs `JSqlParser is in classpath; If applicable,
JSqlParser will be used`. Its reference documentation says it then parses native queries with
JSqlParser, including to derive the count query of a paged one. No property chooses the
parser; `@EnableJpaRepositories(queryEnhancerSelector = ...)` does. Without JSqlParser it uses
a built-in parser that handles only simple queries.

**Removing it.** To drop JSqlParser, exclude it from the starter and turn off the SQL analysis of
datasource-micrometer. The analysis needs JSqlParser, so never exclude one without the other.

```xml
<dependency>
    <groupId>org.peekaboot</groupId>
    <artifactId>peekaboot-spring-boot-starter</artifactId>
    <exclusions>
        <exclusion>
            <groupId>com.github.jsqlparser</groupId>
            <artifactId>jsqlparser</artifactId>
        </exclusion>
    </exclusions>
</dependency>
```

```properties
jdbc.opentelemetry.analysis.enabled=false
```

Exported JDBC query spans then lose their query text, query summary, operation name and
collection name.
Native queries in Spring Data JPA go through its built-in parser. Declare
`@Query(countQuery = ...)` on paged native queries that are not simple.

### If you exclude one of them {#graceful-degradation}

Startup never fails because of a missing piece.

| Missing | What happens |
|---|---|
| A Micrometer `Tracer` bean | The dev toolbar is absent. The rest of the dashboard works. |
| The OpenTelemetry SDK | The Traces tab explains that the SDK is missing. |
| A Micrometer `MeterRegistry` bean | The Meters and Insights tabs, the insights API and the Overview stat tiles are absent. See [Insights]({{ '/docs/insights/' | relative_url }}#when-the-tab-appears). |

## Keeping it out of the artifact entirely {#keeping-it-out-of-the-artifact-entirely}

**Maven.** Declare the starter in a profile that is active unless you build with
`-Dproduction`:

```xml
<profiles>
    <profile>
        <id>peekaboot</id>
        <activation>
            <property>
                <name>!production</name>
            </property>
        </activation>
        <dependencies>
            <dependency>
                <groupId>{{ site.maven_group }}</groupId>
                <artifactId>{{ site.maven_artifact }}</artifactId>
                <version>{{ site.peekaboot_version }}</version>
            </dependency>
        </dependencies>
    </profile>
</profiles>
```

Build the production artifact with `mvn package -Dproduction`. Your IDE and `spring-boot:run`
keep the starter.

Don't use the Spring Boot Maven plugin's `<excludes>`. It leaves Peekaboot jars in the
executable jar. Use the profile instead.

**Gradle.** Declare the starter `developmentOnly` instead of `implementation`. `bootRun` gets
it, and the executable jar does not:

```groovy
developmentOnly("{{ site.maven_group }}:{{ site.maven_artifact }}:{{ site.peekaboot_version }}")
```
