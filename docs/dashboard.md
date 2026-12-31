---
title: The dashboard
lead: One tab each for health, live charts, run history, traces, meters, SQL, properties, migrations, loggers and schedules.
permalink: /docs/dashboard/
---

## Open the dashboard {#open-the-dashboard}

Open `/peekaboot/` under your servlet context path, for example `http://localhost:8080/peekaboot/`.
It redirects to `/peekaboot/ui/dashboard/index.html`. The landing tab is Overview. `/peekaboot`
without the trailing slash redirects to `/peekaboot/`.

The dashboard exists when all of these hold:

- `peekaboot.enabled` is on. It defaults to on for a
  [local run]({{ '/docs/configuration/' | relative_url }}#local-run) only.
- The application is a servlet web application.
- Spring Boot Actuator is on the classpath. The starter brings it.

You do not need to expose anything on `/actuator/**`. The dashboard works with no
`management.endpoints.web.exposure` setting, and `management.endpoint.health.show-details`
does not hide health components from it.

<div class="pk-callout pk-callout--warning" markdown="1">
The dashboard shows your configuration and environment, and SQL Studio can change your databases.
Read
[Security]({{ '/docs/security/' | relative_url }}#securing-the-dashboard) and
[Production use]({{ '/docs/in-production/' | relative_url }}) before you turn
it on anywhere but your own machine.
</div>

## The header {#the-header}

The strip above the tabs is the same on every tab.

- **Updated &lt;time&gt;** shows when the data on screen was fetched. The dashboard refetches
  every 30 seconds. **Refresh now** fetches immediately. **Pause auto-refresh** stops the
  timer until you press it again. The Insights charts keep updating while paused.
- **Timezone** switches between **Browser** (the default) and **Server**.
- **Language** is EN, DE, FR or ES. It formats dates, times and numbers, and localises the
  cron descriptions on Scheduled Tasks. It defaults to the browser's language.
- **Theme** is light or dark. The toolbar and the trace detail follow it.

Timezone, language and theme are remembered per browser.

## Share a view with a link {#deep-links}

The URL hash holds the tab, the open trace and the filters. Copy the address bar to share a
view.

- `#environment` opens that tab. The ids are `overview`, `insights`, `lifecycle`, `health`, `traces`,
  `meters`, `sql-studio`, `environment`, `flyway`, `liquibase`, `loggers`, `config` and `scheduled-tasks`.
  Any other id opens Overview.
- `#traces/<traceId>` opens that trace's detail on its Spans tab. Append `/request`,
  `/spans`, `/queries` or `/logs` to open another tab.
- `#traces/<traceId>/spans?root=<spanId>` opens one background task's own subtree of that
  trace.
- `#traces/<traceId>/spans?span=<spanId>` opens the trace on that span and expands the rows
  above it. It combines with `root`. A span the trace does not hold opens the trace as usual.

Filters travel as a query string:

| View | Query string |
|---|---|
| Traces | `bucket`, `type` and `op` (`#traces?bucket=errors`). Without `type` the list shows every type except Maintenance |
| Meters, Environment, Config | `q`, the text filter (`#config?q=datasource`) |
| Loggers | `q` plus the configured-only checkbox (`#loggers?q=peekaboot&configured=1`) |
| Insights | `level`, the `percentiles` and `restarts` toggles, and `panels` for per-panel level overrides |
| Lifecycle | `page` |
| An open trace's Logs tab | `q`, `level` and `span` (`#traces/<traceId>/logs?level=WARN&q=timeout`) |

Theme, language and timezone are never part of a link.

## Overview {#overview}

{% include screenshot.html name="dashboard-overview" %}

Overview shows the application's health, build and runtime details, datasource status, and
memory and storage meters. The Git card and the [Lifecycle](#lifecycle) tab read your
application's own `git.properties`. The Machine card names the container runtime: `docker`,
`podman`, `kubernetes`, `container` or `none`. Inside a container, CPU and memory show the
container's limits. With `peekaboot.insights.host-details.enabled=false`, the System card says host
details are hidden.

### Stat tiles {#stat-tiles}

The row at the top shows Started at, Startup, Ready after and Uptime. Each tile shows a
current value only, with no history. Uptime updates on every refresh. The other three keep
their first value.

The tiles are defined in the Insights panel file, so you can replace them or add your own
there. See [Insights, tile fields]({{ '/docs/insights/' | relative_url }}#tile-fields).
The row is hidden when Insights is off or has no `MeterRegistry`.

## Insights {#insights}

{% include screenshot.html name="dashboard-insights" %}

Insights shows live charts of CPU, memory, threads, HTTP, the connection pool and more, over
the last minutes, hours or days. [Insights]({{ '/docs/insights/' | relative_url }}) covers
the default panels, adding your own, the memory cost and the limits of the percentiles.

## Lifecycle {#lifecycle}

{% include screenshot.html name="dashboard-lifecycle" %}

Lifecycle lists every run of the application, newest first, 20 to a page.

| Column | What it shows |
|---|---|
| Started | When the application became ready. The current run carries a **Running** badge |
| Ran for | How long it ran, with a **still counting** badge on the current run |
| Stopped | When it shut down. A `kill -9`, a crash or a power loss records no stop, so the cell shows a dash and an **Unclean exit** badge |
| Down before | The gap between the previous run's stop and this run's start |
| Build | The version, with `branch @ commit` beneath it and the build time on hover. A **Deployment** badge names which of the three changed since the previous run |

A dash means the value is unknown. A launch that fails before the application is ready
records nothing.

Branch and commit come from your application's `git.properties`. Without
`build-info.properties`, so do the version and build time. Set `spring.info.git.location` to
name another file.

History across restarts needs
[`peekaboot.storage.enabled`]({{ '/docs/configuration/' | relative_url }}#peekabootstorage),
on by default for a local run. Without it the tab shows the current run only. With
`peekaboot.lifecycle.enabled: false` the tab is hidden.

## Health {#health}

Health charts every call to `/peekaboot/api/health` of the last 24 hours, one mark each. Each
mark sits at the call's duration, on a log scale. A dashed line shows the slow threshold.
Healthy calls are small grey marks. Slow calls, problem calls and calls with a check that timed
out each have a mark of their own, and the legend names them.

- **Slow from** sets the threshold: 500 ms, 1 s or 5 s. A call is slow when it took at least
  that long to answer.
- **Show** filters the table: all calls, problems only (a call that is not `UP` or that timed
  out), or slow calls.

The table lists the newest 50 calls that match, with **Load more** for the next 50.

| Column | What it shows |
|---|---|
| Time | When the call started |
| Duration | How long it took to answer |
| Status | The status it answered, with a **timed out** badge where a check hit the deadline |
| HTTP | The HTTP status it answered |
| Slow checks | Each check at or over the threshold that is not a group, with its duration |

A row opens to every component of that call, nested ones included, with its status, duration,
a **timed out** badge and its details. A check at or over the threshold is marked **slow**.
A group is never marked slow, only the checks inside it.
Clicking a mark on the chart opens its row, and switches the filter to all calls where the
filter would hide it.

The [API]({{ '/docs/api/' | relative_url }}#health-history) serves the same history.

## Traces {#traces}

{% include screenshot.html name="dashboard-traces" %}

Traces lists recent requests, jobs and messages in three buckets: All, Errors and Slow,
filterable by root action type and root operation. When more than 50 rows match, the list shows
the 50 newest, with **Load more** for the next 50. A bucket's count is
in traces, so it can differ from the number of rows.

Click a row to open the trace detail. Background work started from a trace gets its own row,
with a **View the trace this ran under** link while that trace is stored.
[Traces]({{ '/docs/traces/' | relative_url }}) covers buckets, badges, root action types,
[background work]({{ '/docs/traces/' | relative_url }}#background-work) and traces
[across restarts]({{ '/docs/traces/' | relative_url }}#persisted-traces), where a cut-off trace
shows an INTERRUPTED badge.

## Systems {#systems}

Systems lists the traffic that comes into your application and the systems it calls, with the
calls, errors and p95 of each. Incoming rows cover the HTTP API with its routes and callers,
the brokers your application consumed from and its scheduled tasks. Outgoing rows cover
every data source, data store, broker, HTTP service and mail server it is configured for or
called. Numbers link to the Traces tab on the traces behind them. The run picker and the
window picker choose what is counted. [Systems]({{ '/docs/systems/' | relative_url }}) covers
the tables and the callers.

## Meters {#meters}

{% include screenshot.html name="dashboard-meters" %}

Meters lists every meter in the Micrometer `MeterRegistry` with its current measurements,
filterable by name or tag. A meter name from this list is what you put in a
[panel file series]({{ '/docs/insights/' | relative_url }}#configuring-panels) to chart it on
Insights. With `peekaboot.insights.host-details.enabled=false` it leaves out the `disk.*` meters.

## SQL Studio {#sql-studio}

{% include screenshot.html name="dashboard-sql-studio" %}

SQL Studio runs SQL on your application's data sources and shows how the database executes a
statement. It rolls each statement back unless you ask for a commit, which [does not undo
everything]({{ '/docs/sql-studio/' | relative_url }}#after-a-rollback).
[SQL Studio]({{ '/docs/sql-studio/' | relative_url }}) covers running, committing, plans and limits.

## Environment {#environment}

{% capture caption %}Masked by default.{% endcapture %}
{% include screenshot.html name="dashboard-environment" caption=caption %}

Environment lists every property source Spring resolved, in resolution order, with its raw
keys and values, including Peekaboot's own defaults. Use it to find which source wins for a key.

{% capture caption %}Revealed, after <code>peekaboot.unmasking.enabled</code> is on <em>and</em> Show secrets is clicked. The value is the sample application's fixture password. See <a href="{{ '/docs/security/' | relative_url }}#masking-opt-ins">Security, two opt-ins before a real value is shown</a>.{% endcapture %}
{% include screenshot.html name="dashboard-environment-revealed" caption=caption %}

## Flyway {#flyway}

{% include screenshot.html name="dashboard-flyway" %}

Flyway shows one row per migration with its status.

## Liquibase {#liquibase}

{% include screenshot.html name="dashboard-liquibase" %}

Liquibase shows one row per change set in the order they ran. The status is `EXECUTED`, `FAILED`,
`SKIPPED`, `RERAN`, `MARK_RAN` or `UNKNOWN`, and a failed change set is highlighted.

## Loggers {#loggers}

{% include screenshot.html name="dashboard-loggers" %}

Loggers shows each logger's effective and configured level, grouped by package. The tab is
read-only. It cannot change a level.

## Config {#config}

{% include screenshot.html name="dashboard-config" %}

Config shows the values bound to `@ConfigurationProperties` beans, grouped by prefix, under their
full dotted keys. The filter matches keys and values.

### Environment vs Config {#environment-vs-config}

| Tab | Shows |
|---|---|
| Environment | The input: every property source and the raw value each one supplies. It also shows properties nothing reads, which is how you find typos and dead config |
| Config | What the application uses, after relaxed binding and type conversion. It includes defaults set in Java code, which appear in no property source |

A property in `application.yml` that feeds a `@ConfigurationProperties` bean appears in both.
`@Value` injections are not in Config. Look them up under Environment.

Both tabs mask sensitive values. See [Security, what gets
masked]({{ '/docs/security/' | relative_url }}#what-gets-masked-and-how).

<div class="pk-callout pk-callout--warning" markdown="1">
Masking is not exhaustive. See
[Security, masking]({{ '/docs/security/' | relative_url }}#masking) for what is covered and
what is not.
</div>

## Scheduled Tasks {#scheduled-tasks}

{% include screenshot.html name="dashboard-scheduled-tasks" %}

Scheduled Tasks lists `@Scheduled` methods and the tasks a `SchedulingConfigurer` registers,
grouped by type: cron, fixed delay, fixed rate and custom trigger.

## Which tabs appear {#conditionally-shown-tabs}

| Tab | Shown when | Property |
|---|---|---|
| Overview | Always | none |
| Environment | Always | none |
| Insights | A Micrometer `MeterRegistry` bean exists | `peekaboot.insights.enabled` |
| Lifecycle | Always, unless switched off | `peekaboot.lifecycle.enabled` |
| Health | Always, unless the application excludes Peekaboot's health auto-configuration | none |
| Traces | The trace store exists. Without the OpenTelemetry SDK on the classpath the tab explains what to add instead of listing traces | `peekaboot.tracing.enabled` |
| Systems | The trace store exists, as for Traces | `peekaboot.tracing.enabled` |
| Meters | A Micrometer `MeterRegistry` bean exists | none |
| SQL Studio | A `DataSource` bean exists. On by default for a local run only | `peekaboot.sql-studio.enabled` |
| Flyway | At least one Flyway migration exists | none |
| Liquibase | At least one Liquibase change set exists | none |
| Loggers | Logger data is available | none |
| Config | At least one `@ConfigurationProperties` group exists | none |
| Scheduled Tasks | At least one scheduled task exists | none |

Spring Boot Actuator provides the `MeterRegistry`. See
[Quick start]({{ '/docs/quick-start/' | relative_url }}) for the dependencies.
