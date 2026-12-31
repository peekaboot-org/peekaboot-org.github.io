---
title: Traces
lead: The last 1,000 requests, jobs and messages your application handled, with their spans, SQL and logs, kept in memory and, on a local run, on disk.
permalink: /docs/traces/
redirect_from:
  - /docs/tracing/
  - /docs/concepts/
---

Peekaboot keeps a copy of every span your application exports in an in-memory store. The
dashboard's Traces tab lists them, and the [dev toolbar]({{ '/docs/dev-toolbar/' | relative_url }})
shows the trace of the page you are looking at.

{% include facts/local-run-disk.md %}

Existing OTLP, Zipkin or Jaeger exports keep working unchanged. Peekaboot adds no exporter that
sends data out of the process, and it turns Micrometer's OTLP metrics export off.

## Requirements {#requirements}

- `peekaboot.enabled=true`. It defaults to true only for a [local
  run]({{ '/docs/configuration/' | relative_url }}#local-run).
- `peekaboot.tracing.enabled`, which defaults to `true`.
- A servlet web application. A WebFlux application records no traces.
- The OpenTelemetry SDK, which the starter brings. An application that uses the Brave bridge
  instead gets an empty Traces tab.

SQL appears for JDBC only. R2DBC is not instrumented. If you instrument your `DataSource`
yourself, exclude the starter's `datasource-micrometer` or set
`jdbc.datasource-proxy.enabled=false`.

## What gets recorded {#what-gets-captured}

Every span your application exports: HTTP requests, scheduled jobs, message consumers, and
the database queries and outbound calls they make.

| Property | Spring Boot default | With Peekaboot |
|---|---|---|
| `management.tracing.sampling.probability` | `0.1` | `1.0`, so every request is recorded |

Your own setting wins. Peekaboot sees only sampled spans: at 10% it records 10%.

These request paths are never recorded:

- `/static/`, `/webjars/` and `/error/`.
- `/peekaboot/`. Your other exporters and the `http.server.requests` metrics do not see these
  requests either.
- The management base path, `/actuator/` by default, following
  `management.endpoints.web.base-path`.

A static asset that loads is not recorded either: a request Spring's static resource handler
answers below 400, a `304 Not Modified` included, Swagger UI's assets among them. A missing
asset's 404, or any other failure, is recorded, and so is a controller request that forwards to
a static file.

Each trace also holds the request and response headers and parameters and the log lines
written while handling it. Log lines written outside any trace are kept as well, the newest
`peekaboot.tracing.max-untraced-logs` (1,000), for the [log
search]({{ '/docs/api/' | relative_url }}#log-search).

## Spans Peekaboot adds {#spans-peekaboot-adds}

Peekaboot raises four Micrometer observations of its own. Every exporter you configured receives
these spans too.

| Span | Around |
|---|---|
| `<Class>.<method>` | The controller method |
| `<view name>` | View rendering, when the handler resolved a view |
| `async task` | A task run on one of Spring's task executors, see [background work](#background-work) |
| `<Class>#<method>` | An event listener method, see [event listeners](#event-listeners) |

`peekaboot.tracing.async.enabled=false` turns off the async span alone, and
`peekaboot.tracing.event-listeners.enabled=false` the listener spans. `peekaboot.tracing.enabled=false`
removes all four.

## Background work {#background-work}

Work handed to a Spring task executor, for example an `@Async` method, runs on another thread.
It appears inside the trace that started it only when the trace context follows it there.
{% include facts/propagate-context.md %}

<div class="pk-callout pk-callout--warning" markdown="1">
With the property off, Peekaboot records no `async task` span and no row is of type Async
Task. The queries and outbound calls a task makes become traces of their own, typed by the
call, with nothing linking them to the request that started them.
</div>

Tasks on executors that Spring Boot builds get the span. With an `Executor` bean of your own,
set `spring.task.execution.mode=force` to keep Boot's `applicationTaskExecutor`.

With context propagation on, each task gets an `async task` span inside the trace that submitted
it. The request's duration and the [Slow bucket](#the-three-buckets) check leave the background
work out: a request that returns in 50ms reports 50ms, however long its task runs. A task that
throws fails its span and puts the trace in Errors, except with `submitCompletable()` and under
`@EnableAsync(mode = AdviceMode.ASPECTJ)`.

{% include screenshot.html name="trace-detail-async" %}

Each task is also listed as its own row of type Async Task, timed on its own. It links to the
trace that started it while that trace is still in the store. One trace can therefore produce
several rows.
{: #async-rows}

Every async span is named `async task`. To see which method ran, put
`@Observed(contextualName = "...")` on it. Its span then appears under `async task`.

## Event listeners {#event-listeners}

Each call of an `@EventListener` or `@TransactionalEventListener` method gets a span named after
the method, such as `OrderConfirmationListener#onOrderPlaced`. It nests under the work that
published the event. An `@Async` listener needs `spring.task.execution.propagate-context`, like
any [background work](#background-work). A listener that cannot be proxied, such as one in a final
class, gets no span.

Listener beans become proxies, so `getClass()` on the injected bean returns the proxy class. Use
`ClassUtils.getUserClass` for the declared one.

## Trace types {#root-action-type}

Each row in the trace list shows what started the trace. The Traces tab filters by it.
A request no controller matched carries a catch-all route such as `/**`, so its row shows the
requested path beside the route.

| Type and API value | Means |
|---|---|
| 🌐 HTTP<br>`HTTP_REQUEST` | An inbound web request |
| 📩 Messaging<br>`MESSAGE_CONSUMER` | A message picked off a queue or topic |
| 🔗 RPC Call<br>`RPC_CALL` | An inbound remote-procedure call, gRPC for example |
| 🕑 Scheduled<br>`SCHEDULED_JOB` | A `@Scheduled` method fired by Spring's scheduler |
| ⚡ Async Task<br>`ASYNC_TASK` | [Background work](#background-work) on a Spring task executor, only with context propagation on |
| 🗂 Database<br>`DATABASE` | A database call with no request, job or message around it |
| 🔧 Maintenance<br>`MAINTENANCE` | Upkeep outside any traced work: a pool acquiring or validating a connection, a Redis connection handshake or health check |
| ❓ Unknown<br>`UNKNOWN` | Anything else, such as in-process work, a message being sent, or an outbound call whose caller was not traced or has not arrived yet |

Maintenance traces arrive often enough to drown everything else. The Traces tab excludes
them until you untick Maintenance under Excluded. Over the HTTP API,
[`rootActionType=*`]({{ '/docs/api/' | relative_url }}#endpoints) returns every type.
{: #maintenance-traces-hidden}

The Traces tab also filters by call type. Under the type filter, a chip each names Incoming
request, Outgoing call, SQL, Data store, Messaging, Background and App code, as the legend of the
[Spans tab](#the-trace-view) does. Press one or more to list the traces with a span of any of
them, so SQL and Data store lists a trace with either. A task's row counts the task's own spans.
The link keeps the filter, and Clear filter lifts it. Over the HTTP API it is
[`callType`]({{ '/docs/api/' | relative_url }}#endpoints).
{: #call-type-filter}

The Traces tab also filters by system. The Systems tab's links open it on one system, listing
the traces with a call to it, or with a failed call. A link on a broker lists the traces that
received messages from it. Over the HTTP API these are
[`system`, `failedSystem`, `consumedFrom` and `failedConsumedFrom`]({{ '/docs/api/' | relative_url }}#trace-list).
{: #system-filter}

## Span labels and targets {#span-labels-and-targets}

A span row reads a label, and beside it, muted, the system the span called. The system is
the name the [Systems tab]({{ '/docs/systems/' | relative_url }}) gives it.

| Span | Label | Target |
|---|---|---|
| A request your application served | `http GET /persons/{id}` | none |
| An outgoing HTTP call | `http POST` | The service, such as `profile-service` |
| An SQL statement, a connection | The span's own name, such as `SELECT stock` or `connection` | The data source, such as `inventory-db` |
| A data store command | The command and its store, such as `get · Redis` | The store, such as `Redis` |
| A message sent or received | The span's own name | The broker, such as `Kafka` |
| Anything else | The span's own name | none |

HTTP methods read in upper case. The target is the system's name and never a path. A row too
narrow for its target drops the target and keeps the label. The trace list and the Most self
time list read the same labels. Over the HTTP API they are
[`label` and `target`]({{ '/docs/api/' | relative_url }}#span-fields).

## The trace detail {#the-trace-view}

Click a row on the Traces tab, or click the dev toolbar, to open a trace's detail. It has four
tabs and opens on Spans. A tab opens at its top. When you come back to it, it is where you left it, with
the details you opened. A tab you left with a filter on comes back unfiltered, at its top.

{% include screenshot.html name="trace-detail" %}

**Spans** shows the span tree, nested as the spans ran.

- Each span starts with a coloured icon for its call type: Incoming request, Outgoing call, SQL,
  Data store, Messaging, Background or App code. Hover the icon to see the system the span
  called, such as "SQL · PostgreSQL" or "Data store · Redis". Data store covers the stores that
  are not SQL databases, such as Redis or MongoDB. A Background span's bar is striped in App
  code's grey, so the two differ by pattern as well as by icon.
- The legend above the tree lists the call types the trace has. Press one or more to show only
  those spans. The spans leading to them stay, with a faded bar and a dimmed name. The link
  keeps the filter.
- Each span shows its tags, duration and, where the self time is shorter, self time: the
  time the span spent outside its child spans. A JDBC `connection` span counts only its wait for
  the pool and the time after its last commit or rollback. The work between, apart from its
  queries, counts for the span that held the connection.
  Click its name for issues, full tags, the exception with its stack trace, the query or its
  log lines.
- A JDBC `connection` span holds the queries, result sets and generated keys that ran on it. One
  that could have run on more than one open connection of its pool shows beside them instead.
- A span's details open with "Peekaboot's reading": its call type, its issues and where the call
  went. For an outgoing HTTP call that is the base URL, path and query. For SQL it is the system,
  host, database and data source. For a data store it is the system and host, and the database
  index for Redis. For a message it is the destination and whether it was sent or received. A
  value Peekaboot took from your configuration and not from the span is marked "from
  configuration". For SQL, a data source always is, and a host and a database are when the span
  doesn't record them. For Redis, the database index always is. A trace from an earlier run shows
  only what its spans recorded. "Recorded on the span" holds the span's kind, id, exception and
  tags.
- When the trace failed, the header names its cause and links to the span.
- Most self time, above the tree, lists up to three spans that spent the longest on their own
  work.
- A span that ran SQL shows its query and row count. Click that to open the statement in place,
  with the same controls as on Queries.

{% include screenshot.html name="trace-detail-sql" %}

{% include screenshot.html name="trace-detail-queries" %}

**Queries** lists the SQL queries the trace ran and the commands it sent to other data stores, one row for each.

- Each row names the database and DataSource the statement ran on, and shows its duration and
  row count. A query at or above `peekaboot.tracing.slow-query-threshold` (default 50ms) is
  marked SLOW.
- Commands to Redis and other data stores are listed too. They don't count as SQL queries and are
  never marked SLOW. The trace's stats show "N queries" for SQL and, beside it, one stat per
  store, such as "N Redis commands".
- A call that records no statement, such as a Redis command, shows the command, for example `GET`.
  A recorded data store statement, such as a Redis one, is plain text, here and on the Spans tab, without **Copy SQL** and
  **Open in SQL Studio**. Its values show, apart from credentials masked
  [by value shape]({{ '/docs/security/' | relative_url }}#what-gets-masked-and-how).
- Every JDBC statement shows with every string, number, hex and dollar-quoted literal replaced by
  `?`, whichever JDBC instrumentation records it. That includes a plain (non-prepared)
  statement the OpenTelemetry instrumentation cannot parse, such as `TRUNCATE … RESTART IDENTITY`,
  and a stored-procedure call such as `call p(?)` or `{call p(?)}`. A statement the instrumentation
  did not name is named after its first keyword; a stored-procedure call keeps the name the
  instrumentation gave it, such as `CALL pk_note`. Where a literal's end is unclear, such as at
  a backslash inside a quoted string, the rest of the statement shows as one `?`. A LIKE's `escape '\'`,
  as Spring Data writes it, stays as written where the database is known, and masking goes on behind it. A
  statement over 16,000 characters ends in one `?` within that length. A statement cut that way
  never counts toward `REPEATED_QUERY`.
- Formatted lays the SQL out over several lines. It needs Hibernate on the classpath.
- Bind parameters are listed under the statement, masked like the SQL.
  {% include facts/bind-values.md -%}
  Substitute parameters puts them in place of the `?` placeholders, for a statement
  with one parameter set that matches its placeholders.
- Copy SQL copies the SQL as shown.
- Open in SQL Studio puts the statement into the editor of the [SQL
  Studio]({{ '/docs/sql-studio/' | relative_url }}#open-from-a-trace) tab, where that tab is on.

Bind parameters are limited per statement to 1,000 characters a value, 100 parameter sets and
16,000 characters in all. Past a limit they are cut and the statement says how much is omitted.

A date or time bound with a `Calendar` shows in the `Calendar`'s time zone. Where that zone's offset
differs from the JVM's, the value names it, as in `'2026-09-29T09:00' /* UTC+00:00 */`. Hibernate binds
this way when `hibernate.jdbc.time_zone` is set. A value with no SQL literal of its own, such as an array
or a LOB, ends with `/* not a literal */`.

**Logs** lists the log lines written while handling the request, filterable by text, level and
span. A synchronous request that failed with an exception also lists the ERROR line the server
logs for it, `Servlet.service() for servlet [...] threw exception`.

**Request** shows the method, path, query string, status, duration, controller method,
parameters, and request and response headers. See [Dev
toolbar]({{ '/docs/dev-toolbar/' | relative_url }}#request-and-response-detail) for what is masked
and what is not.

## Outcome and issues {#trace-status}

A trace's outcome is one of these.

| Outcome | Means |
|---|---|
| OK | No failure. A 4xx answer is a CLIENT_ERROR issue and leaves the outcome OK |
| ERROR | A span failed, a server span answered with a 5xx, or a line was logged at `ERROR`. This also puts the trace in Errors |
| IN PROGRESS | The root span has not arrived yet. The request may still be running |
| INTERRUPTED | A trace restored from an earlier run that stopped before the trace's root arrived |

A 4xx stays OK and out of Errors and the error digest, also where a view rendered an exception
for it, such as the page [`peekaboot.error-page.override`]({{ '/docs/error-page/' | relative_url }}#override)
renders. A view that answers with a 5xx still fails the trace.
{: #exception-views}

### Issues {#issues}

An issue marks one span in the tree. The thresholds live under `peekaboot.tracing`, see
[Configuration]({{ '/docs/configuration/' | relative_url }}#issue-thresholds).

| Issue | Raised when | Property (default) | Severity |
|---|---|---|---|
| VERY_SLOW | The span's self time, its duration minus the time its child spans cover, reaches the threshold. A `connection` child covers only its wait for the pool and the time after its commit or rollback, which is that `connection` span's own self time | `very-slow-span-threshold` (500ms) | Error |
| SLOW | The span's self time reaches the threshold, and it is not VERY_SLOW | `slow-span-threshold` (100ms) | Warning |
| SLOW_QUERY | A query's duration reaches the threshold | `slow-query-threshold` (50ms) | Warning |
| REPEATED_QUERY | The span runs the same statement, literals ignored, this many times or more, directly or on JDBC connections it opens | `repeated-query-threshold` (5) | Warning |
| CONNECTION_HELD | A JDBC connection sits unused this long at a stretch while it is held, for example during an outside call inside a transaction | `held-connection-threshold` (100ms) | Warning |
| CLIENT_ERROR | The request was answered with a 4xx | none | Warning |
| VALIDATION_FAILED | A Spring MVC handler rendered a form again with its validation errors, without an exception | none | Info |

"Reaches" means at or above the threshold. Every issue carries its value and the threshold it
reached, see [HTTP API, issue fields]({{ '/docs/api/' | relative_url }}#issue-fields).

REPEATED_QUERY finds the N+1 pattern. Statements that differ only in string or number literals
count as the same. A data store command counts too where its span records the command's text,
since the same command sent again and again is an N+1 as well. CLIENT_ERROR is raised on the root
server span only.

CONNECTION_HELD is raised on the `connection` span. The connection counts as held from when the
pool hands it over until it is returned. The wait for the pool does not count. It counts as used
while a statement of the same pool runs or its result is read. Only the longest single stretch
counts, so a job with many short gaps raises none. The message names the pool and, where a call
ran in that stretch, the call, such as `This connection of orders-db was held for 371 ms and
unused for 349 ms at a stretch, during http get. No other request could use it.`

The usual causes are an outside call, such as an HTTP request, mail, a cloud SDK or a message
send, inside a `@Transactional` method, and slow Java work inside a transaction. With Spring
Boot's default `spring.jpa.open-in-view=true`, a connection a repository read opened stays with
the request until it ends, so a later call holds it. With `open-in-view` off, the connection goes
back right after the read. The first request after a start can raise it once, without a call.

A trace cut at the span limit raises none.

VALIDATION_FAILED is raised on the handler span, once however many forms in its model failed.
Only a handler that renders a view with the errors raises it. A redirect after the errors raises
none, and neither does a `@ResponseBody` handler. The span names the failed forms in its tags:
`peekaboot.validation.objects`, `peekaboot.validation.error-count`,
`peekaboot.validation.fields` and `peekaboot.validation.codes`, such as `NotBlank`. The tags never
hold the values the visitor typed or the error messages. The issue leaves the trace's outcome and
buckets as they are.

The Spans tab colours a span's duration by its SLOW, VERY_SLOW and SLOW_QUERY issues, and marks
REPEATED_QUERY, CONNECTION_HELD, CLIENT_ERROR and VALIDATION_FAILED with a badge on their span.
An info badge is calmer than a warning's. A connection's row names its pool, such as
`connection · orders-db`. The CONNECTION_HELD issue in the span's details links to the calls that
ran in that stretch.

## Buckets, limits and memory {#the-three-buckets}

Every trace is in All. A trace that qualifies is also in Errors, Slow, or both.

| Bucket | Holds | Size property (default) |
|---|---|---|
| All | Every trace | `peekaboot.tracing.max-traces` (1000) |
| Errors | Traces with an errored span, a 5xx answer or an `ERROR` log line | `peekaboot.tracing.max-error-traces` (100) |
| Slow | Traces whose duration, [background work](#background-work) excluded, reaches `peekaboot.tracing.slow-trace-threshold` (1s) | `peekaboot.tracing.max-slow-traces` (100) |

A full bucket drops the trace it admitted first. The buckets evict independently, so a trace can
stay under Errors or Slow after it has left All. Nothing expires on a timer.

One noisy failure can fill Errors and push every other failure out. The [error
digest]({{ '/docs/api/' | relative_url }}#error-digest) keeps counting every failure, one entry
per exception class, route and application frame, after its traces are gone.

One trace is limited in size:

| Limit | Default | Past it |
|---|---|---|
| `peekaboot.tracing.max-spans-per-trace` | 500 | The oldest spans are dropped, and the trace carries a TRUNCATED badge |
| `peekaboot.tracing.max-logs-per-trace` | 500 | The oldest log lines are dropped |
| Stack trace lines, on a captured log line or a failed span | 1,000 | Cut, ending with a `... N lines omitted` marker |
| Span tag value, exception message or log message | 16,000 characters | Cut, ending with `... N characters omitted` |

{% include facts/trace-memory.md -%}
Lower the limits on a memory-constrained application, see
[Configuration]({{ '/docs/configuration/' | relative_url }}#memory-constrained).

### Traces across restarts {#persisted-traces}

With [`peekaboot.storage.enabled`]({{ '/docs/configuration/' | relative_url }}#peekabootstorage)
on, the default for a local run, and `peekaboot.storage.traces.enabled` left on, Peekaboot writes
every span, log line and completed request to the storage directory and restores them at the next
start. The [error digest]({{ '/docs/api/' | relative_url }}#error-digest) is kept on the same
switches. The files are listed under
[Configuration]({{ '/docs/configuration/' | relative_url }}#peekabootstorage).

| Setting | Default | Effect |
|---|---|---|
| `peekaboot.storage.traces.flush-interval` | one second | How often the files are written. A crash usually loses the last interval |
| `peekaboot.storage.traces.max-journal-size` | 64 MB | Past it, Peekaboot compacts the files |

Traces are restored in the background after a restart. A request that was still running when the
application stopped reads INTERRUPTED. One running instance writes a storage directory, see
[History is not saved although storage is on]({{ '/docs/troubleshooting/' | relative_url }}#second-instance).

### The SLOW badge and the Slow bucket {#slow-badge-vs-slow-bucket}

{% include screenshot.html name="dashboard-traces" %}

The SLOW badge on a row means the trace's duration, background work excluded, reached
`slow-trace-threshold` (1s), the rule the Slow bucket admits by. A slow span inside a
quick request shows as that span's own SLOW or VERY_SLOW issue in the Spans tab. A trace with an
error shows the ERROR badge instead of SLOW.

## Limitations {#tracing-vs-distributed-tracing}

Peekaboot sees only the spans of the process it runs in. Two services that call each other
show two partial traces under the same trace id, on two dashboards. It keeps no history past
the limits above, and none past a restart while storage is off. It does not aggregate across
instances, and does not alert. The percentiles on
[Insights]({{ '/docs/insights/' | relative_url }}#percentiles-of-aggregates) are percentiles
of aggregates.

For tracing across services, retention or alerting, export to an OTLP backend such as
[Grafana Tempo](https://grafana.com/oss/tempo/) or [Jaeger](https://www.jaegertracing.io/)
next to Peekaboot.
