---
title: Security
lead: What Peekaboot exposes while it is on, and how to put a lock in front of it.
permalink: /docs/security/
---

<div class="pk-callout pk-callout--danger" markdown="1">
On a [local run]({{ '/docs/configuration/' | relative_url }}#local-run) Peekaboot's guard is
off, and Peekaboot answers only the machine it runs on. Anyone on that machine reads everything
under `/peekaboot/**` without signing in: configuration, environment values, health, logs,
migrations and full request traces. With [SQL Studio](#sql-studio) they also read and change your
databases. If other people use that machine, secure `/peekaboot/**` first or turn Peekaboot off.
</div>

## Is Peekaboot GDPR compliant? {#is-peekaboot-gdpr-compliant}

Peekaboot does not make your application compliant or non-compliant. It can be used in a
compliant way. Whether it is depends on your application, the features it turns on, where it
runs and who can reach `/peekaboot/**`. You decide those as the application's operator. This
section gives the facts for that decision. It is not legal advice.

### What it records {#what-it-records}

While it is on, Peekaboot records what your application handles:

- Request traces: the URL path and query string, request and response headers, query and form
  parameters, SQL text and, where recorded, bind values.
- The message and stack trace of every log event, and the exception of a failed request.
- Configuration and environment values, and the machine's OS user, host names and IP addresses.
  `peekaboot.insights.host-details.enabled=false` leaves the machine facts out.

Personal data ends up there wherever your application puts it: a customer id in a path, an
email address in a log line or an exception message, a name in a bind value. Masking hides
credentials. It does not recognise names, email addresses, phone numbers or other personal
data. See [what the dashboard and API show](#what-the-dashboard-and-api-expose) and
[what gets masked](#what-gets-masked-and-how).

Peekaboot records no signed-in user, client IP address or session id of its own. Instrumentation in your
application can add such values to spans, and they show as recorded. Client-address headers
such as `X-Forwarded-For` are masked by default, and so are `Cookie` and `Set-Cookie`. Request
and response bodies are never captured. Neither are the values your application puts in
the logging context (MDC).

### Where it keeps it {#where-it-keeps-it}

- **Memory.** Traces and log lines stay until newer ones push them out or your application
  clears them. There is no time limit, only the
  [caps]({{ '/docs/in-production/' | relative_url }}#memory). The Insights history holds up to 30
  days of metrics, numbers only.
- **Disk.** Only while `peekaboot.storage.enabled` is `true`, which is the local-run default.
  The trace files hold SQL with its literals as `?`, and bind values, log messages and stack
  traces unmasked. A trace stays on disk until it leaves the store or you delete the directory.
  See [what goes to disk](#what-peekaboot-writes-to-disk).
- **Nothing leaves the process.** Peekaboot makes no network call of its own: no telemetry, no
  update check, and the dashboard loads nothing from another host. Metrics are not pushed over
  OTLP unless you turn that on. A trace exporter you configure receives every request's spans,
  SQL with its literals as `?` and recorded bind values unmasked.
- **The browser.** The dashboard keeps only display preferences, such as the theme, in the
  browser's local storage. SQL Studio keeps the last 20 statements you ran or explained, values
  included, in the browser tab until you close it. Peekaboot sets no cookie. Your application may start a
  session, with its own cookie, when SQL Studio asks it for a [CSRF token](#sql-studio-csrf).

### What you decide {#what-you-decide}

- **Where it is on.** It is off on a deployment and in tests unless you set `peekaboot.enabled`.
  See [when Peekaboot is on]({{ '/docs/configuration/' | relative_url }}#when-peekaboot-is-on)
  and [keeping it out of the
  artifact]({{ '/docs/in-production/' | relative_url }}#keeping-it-out-of-the-artifact-entirely).
- **Who can read it.** See [who can reach Peekaboot](#who-can-reach-peekaboot).
- **Whether the dashboard can run SQL.** See [SQL Studio](#sql-studio).
- **Whether requests are traced.** `peekaboot.tracing.enabled=false` drops traces with their
  headers, parameters and logs. See [`peekaboot.tracing`]({{ '/docs/configuration/' | relative_url }}#peekaboottracing).
- **Whether bind values are recorded.** `peekaboot.tracing.bind-parameters.enabled` is on for a
  local run and in tests.
- **Which other request headers are masked whole.** See
  [`peekaboot.masking.request-headers`]({{ '/docs/configuration/' | relative_url }}#peekabootmasking).
- **Whether the application can forget what it recorded.** With storage off, it can call
  `RecordedTraces.clear()` (package `org.peekaboot.backend.tracing`) on the bean Peekaboot offers. That drops every stored trace with its
  logs, the log lines written outside a trace and the error digest. The Insights stay. It throws
  while `peekaboot.storage.enabled` is `true`.
- **Whether anything goes to disk, and where.** See
  [`peekaboot.storage`]({{ '/docs/configuration/' | relative_url }}#peekabootstorage).
- **Where your traces go besides Peekaboot.** Every exporter you configure gets them, with
  [what Peekaboot adds to their
  spans]({{ '/docs/in-production/' | relative_url }}#what-it-costs-while-it-is-on).
- **What your application writes** into URLs, log lines and exception messages. Peekaboot shows
  it as written.

## Does Peekaboot weaken my app's security? {#does-peekaboot-weaken-my-apps-security}

It can. Peekaboot ships with defaults meant to be safe and secure, and like any software it has
bugs. Whether it weakens your application depends on the features you turn on, where you turn
them on and who can reach them.

### The defaults {#the-defaults}

- Peekaboot is off on a deployment and in tests.
- On a local run it answers only the machine it runs on.
- On a deployment where you turn it on, its [guard](#peekaboots-guard) asks for a password on
  every `/peekaboot/**` request. The application does not start without one.
- Its [HTTP API]({{ '/docs/api/' | relative_url }}) has no endpoint that changes your application.
  Only the dashboard's [SQL Studio](#sql-studio) tab can, and it is off on a deployment and in tests.
- Masked values stay masked unless you [opt in twice](#masking-opt-ins).
- It [leaves `/actuator` alone](#what-peekaboot-does-not-do), and no page can frame the dashboard.

### What it adds {#what-it-adds}

Each of these matters wherever someone other than you can reach it:

- The dashboard and API show configuration, environment values, logs and full request traces
  to anyone who gets past the guard or your own security. With the guard off on a deployment,
  your own security is all that stands in front of them.
- [SQL Studio](#sql-studio) lets them read and change your databases, where it is on.
- The [error page](#the-error-page) shows the exception message and stack trace while the guard
  is off. Turned on for a deployment with the guard off, every visitor sees them.
- While it is on, the [dev toolbar](#toolbar-requires-sign-in) is added to every HTML page, for
  every reader.
- Every traced response carries its trace id in a `Server-Timing` header. A static asset that
  loads carries none.
- The guard is one HTTP Basic credential with no throttle on failed attempts.
- Masking misses credentials it has no rule for.
- With storage on, the trace files hold bind values and log lines unmasked.
- The starter brings Spring Boot Actuator, so `/actuator/health` answers over HTTP even with
  Peekaboot off. See [the starter is on the
  classpath]({{ '/docs/in-production/' | relative_url }}#class-path).
- While Peekaboot is on, every request is traced, so an exporter you configure receives every
  request.

Before Peekaboot runs anywhere other people can reach, follow [Production use, before you turn
it on]({{ '/docs/in-production/' | relative_url }}#before-you-turn-it-on) and its [optional
hardening]({{ '/docs/in-production/' | relative_url }}#optional-hardening).

### Reporting a vulnerability {#reporting-a-vulnerability}

Report it privately through a [GitHub security
advisory]({{ site.repository_url }}/security/advisories/new), never in a public issue. The
[security policy]({{ site.repository_url }}/blob/HEAD/SECURITY.md) says what to include and
when you get an answer. Fixes go into the latest release only.

## Who can reach Peekaboot, and when it is on {#who-can-reach-peekaboot}

Peekaboot is on for a local run and off for a deployment or a test, unless you set it.
[Configuration, when Peekaboot is on]({{ '/docs/configuration/' | relative_url }}#when-peekaboot-is-on)
has the table and the detection rules.

What that means for access:

- **Local run.** Peekaboot answers only the machine it runs on, without authentication. Every
  other request gets a `403` with a [problem body]({{ '/docs/api/' | relative_url }}#errors)
  that names `peekaboot.security.enabled`.
- **Local run with forwarding headers trusted by the server.** That is `server.request.header.forwarded.strategy=web-server`
  on Spring Boot 4.2 and `server.forward-headers-strategy=native` on Boot 4.1. Another machine can
  pass that rule with forged forwarding headers. Leave that strategy out, bind the application
  with `server.address=127.0.0.1`, or arm [Peekaboot's guard](#peekaboots-guard).
- **Local run with `peekaboot.security.enabled=true`.** Other machines reach Peekaboot after
  signing in with Peekaboot's credentials. Your pages show the toolbar to every visitor, and it
  fills once they sign in. Over plain HTTP to another host, the browser asks for the password on
  every toolbar page.
- **Local run, toolbar and error page.** A browser request that fails gets the exception, its
  message and its full stack trace, on the failing URL. With Peekaboot's guard on, or when the
  request does not pass the rule above, it gets the status and the path only. Without the guard,
  a request that fails the rule above also gets no toolbar on any page.
- **Deployment with `peekaboot.enabled=true`.** Peekaboot's HTTP Basic guard protects every
  `/peekaboot/**` request and needs a password. Switch the guard off to use your own security.
  See [Peekaboot's guard](#peekaboots-guard).
- **Peekaboot's API on another path.** Your application can serve it a second time, through a handler
  mapping of its own or a controller that extends one of Peekaboot's. From 1.8.0 the guard asks for the
  password there too, and a local run without the guard answers only its own machine there. With the guard
  off on a deployment, your own security must cover that path as well.

## What the dashboard and API show {#what-the-dashboard-and-api-expose}

This is the complete list. Anyone who can reach `/peekaboot/**` can read all of it. The rows of your
databases are in it only where [SQL Studio](#sql-studio) is on.

| Data | Where | Masked |
|---|---|---|
| Every resolved property source, key and value | Environment tab | By key and by value shape |
| Every `@ConfigurationProperties` value | Config tab | By key and by value shape |
| Health status and per-component detail, custom indicators included | Overview | By key and by value shape |
| Every call to `/peekaboot/api/health` of the last 24 hours, up to 10,000, with each component's status and details | Health tab, `/peekaboot/api/health/history/**` | By key and by value shape. The history starts empty after a restart. |
| Build metadata (`info.build`) | Overview | By key and by value shape |
| Git branch, commit id and commit time of the application's own `git.properties` | Overview | No. Peekaboot passes on only these three entries, so a remote URL or committer address never shows. |
| Datasource host, port, database name, user, product and driver version | Overview | Connection parameters only. The user is shown as is. Host and database name are hidden where the JDBC URL could carry a credential in them, under the same rules as the [health report]({{ '/docs/api/' | relative_url }}#health). |
| Process identity: OS user, uid, gid, pid, parent-process chain with command names | Overview | No. Left out with `peekaboot.insights.host-details.enabled=false`. |
| Machine: CPU count and model, physical memory, max heap, container runtime, every non-local IP address and its hostname | Overview, `runtime.machine` and `runtime.memory` in the API | No. The model, the addresses and hostnames are left out with `peekaboot.insights.host-details.enabled=false`. |
| Logger levels, configured and effective | Loggers tab | Nothing to mask. Peekaboot cannot change a level. |
| Flyway migrations: version, description, script, type, duration, install time, status | Flyway tab | No |
| Liquibase change sets: execution order, id, author, change log, description, execution date, status | Liquibase tab | No |
| Scheduled tasks: schedule, last and next run, last failure's exception type and message | Scheduled Tasks tab | Failure text and a custom trigger's description by value shape |
| Start and stop history with version, branch, commit and build time per run, unclean shutdowns | Lifecycle tab, `/peekaboot/api/lifecycle/**` | No |
| Micrometer meters: names, tags, measurements | Meters tab | Tag values by key and by value shape. The `disk.*` meters, with the disk path and sizes, are left out with `peekaboot.insights.host-details.enabled=false`. |
| Up to 30 days of CPU, memory, thread, HTTP, connection-pool and log-event history, and the list of collected meters | Insights tab, `/peekaboot/api/insights/**` | No |
| Request traces: span tree, span names, timings, tags, the exception and stack trace of a failed span, SQL text and, where recorded, bind parameters | Traces tab, toolbar | Tags, exceptions, SQL and bind parameters by value shape only |
| Request and response headers, query and form parameters, resolved controller | Traces tab, toolbar | Headers and parameters by key and by value shape, and client-address headers such as `X-Forwarded-For` by name. A value over 4,096 characters is cut. |
| The rows of any query on your databases, and the connection pool's state | SQL Studio tab | Rows are not. The database's error messages and warnings are, by value shape only. |
| The message and stack trace of every log event, inside a trace or not, and the names of its logger and thread | Logs tab of a trace, `/peekaboot/api/logs` | Message and stack trace by value shape only. Logger and thread names are shown as is. |

SQL text is shown with its literals replaced by `?`, apart from a LIKE's `escape '\'`. Bind
values are the exception, see below.

{% include facts/bind-values.md %}

Request and response bodies are never captured.

With tracing on, every traced response carries
`Server-Timing: trace;desc="00-<traceId>-<spanId>-<flags>"`, JSON API calls included. A static
asset that loads carries none.
Anyone who reads that header and can reach `/peekaboot/**` can open that request's trace at
`GET /peekaboot/api/traces/{traceId}`.

No page can frame the dashboard.

## SQL Studio {#sql-studio}

[SQL Studio]({{ '/docs/sql-studio/' | relative_url }}) runs SQL with the database user of your
application. Whoever can open the dashboard can read and change everything that user can. There is no
separate permission for the tab, and [its results are not
masked](#what-the-dashboard-and-api-expose). Peekaboot keeps no record of who ran what.

Depending on the database and its user, that includes files and programs on the machine the database
runs on. An embedded H2 runs inside your application, so there SQL can read your application's files and
run Java code in it.

On a local run without [Peekaboot's guard](#peekaboots-guard) or your own security, nobody has to sign in.
Every program and every user on that machine can run SQL here and commit it. On a machine you share, turn
the tab off with `peekaboot.sql-studio.enabled=false`.

By default SQL Studio is on for a local run only. A deployment that sets `peekaboot.enabled=true` does
not have it until it also sets `peekaboot.sql-studio.enabled=true`. With the guard off there, Peekaboot
logs a WARN at startup:

```
peekaboot.sql-studio.enabled=true on a deployment: whoever your security lets through to the dashboard can run SQL on the application's databases.
```

The rollback without **Commit changes** guards against accidents. It keeps nobody out, because everyone
who sees the tab can tick the box. There is no read-only mode. SQL Studio always has your application's
rights, so leave it off where people must not write.

Another website cannot run SQL through your browser. SQL Studio refuses its requests with a `403`. A
script on any page of your own application can run SQL, as long as the browser can open the dashboard.
So can a program that signs in to the dashboard.

### CSRF protection of your application {#sql-studio-csrf}

If your application uses Spring Security with CSRF protection, leave it on. SQL Studio sends your
application's CSRF token with its requests. Asking for that token can start an HTTP session, also in an
application that otherwise has none. If a request is refused anyway, see
[Troubleshooting]({{ '/docs/troubleshooting/' | relative_url }}#sql-studio-refused).

## What the error page shows {#the-error-page}

With Peekaboot's guard on, on a local run or a deployment, the error page shows every visitor
the status and the path only. A session id in the path shows as `******`. The exception is in
the request's trace on the dashboard. The dev toolbar still shows on your pages.

With the guard off, the page shows every detail Spring Boot's `ErrorAttributes` has: the
status, the request line, the exception class, its message and the full stack trace. The
message and the stack trace are masked by value shape; a session id in the request line's
path shows as `******`. Your `spring.web.error.include-*` settings do not limit it. Requests
that ask for JSON get Spring Boot's normal error response instead.

It is on for a local run and off for a deployment or a test. Which requests get the detail on a
local run is under [who can reach Peekaboot](#who-can-reach-peekaboot).

Turned on for a deployment with the guard off, anyone who can reach the application sees the
full detail, and Peekaboot logs a WARN about it. When it backs off for your own error page, and how `override` outranks that page, is
on [Error page]({{ '/docs/error-page/' | relative_url }}).

## What stays in memory and what goes to disk {#what-peekaboot-writes-to-disk}

Environment values and config values stay in memory. Peekaboot writes files only while
`peekaboot.storage.enabled` is `true`, which is the default for a local run only, or to a
`peekaboot.security.credentials-file` you set, on a local run or a test. Traces and
their log lines go to disk while storage and trace storage are on, as the table shows.

{% include facts/storage-files.md %}

A password in a bind parameter or a log line is on disk in clear until its trace or line leaves
the store. Keep `peekaboot.storage.dir` readable by you only, or set
`peekaboot.storage.traces.enabled: false`. Where the files live, when they are written and their
permissions are under [Configuration, `peekaboot.storage`]({{ '/docs/configuration/' | relative_url }}#peekabootstorage).

## Peekaboot leaves `/actuator` alone {#what-peekaboot-does-not-do}

Peekaboot does not change `/actuator`. It adds nothing to `management.endpoints.web.exposure` and
sets no `management.endpoint.*` or `management.info.*` property. Actuator's exposure settings and
`show-values` do not affect `/peekaboot/**`, so setting `show-values` to `never` does not blank
the Environment and Config tabs. Protect Peekaboot with [its guard](#peekaboots-guard) or your own
security.

## Masking {#masking}

Masking is on by default. Its one setting,
[`peekaboot.masking.request-headers`]({{ '/docs/configuration/' | relative_url }}#peekabootmasking),
names request headers to mask whole. Masking replaces a value with `******` wherever the Masked
column of the [table above](#what-the-dashboard-and-api-expose) says so. It also masks the
request path, the database connection parameters in Peekaboot's startup log line and the
exception message and stack trace on the error page.

Your own `SanitizingFunction` beans also run on environment and config values. They do not run on
headers, parameters, span tags, SQL, log lines or the error page, and no bean adds a masking rule.

`/peekaboot/api/features` names the literal in `maskLiteral`.
[Agents]({{ '/docs/agents/' | relative_url }}#masked-values) says how an agent reads it.

### What gets masked, and how {#what-gets-masked-and-how}

Two rule sets run together.

**By key name.** A key is sensitive when one of these words is a whole token of it, split at separators and
camelCase boundaries, in any case. A compatibility form of a letter, such as the long s in
`paſſword`, counts as that letter. Accents, control characters and invisible joining characters
in the key are ignored.
A sensitive key masks its entire value.

```
password              passwords             passwd
passwds               pwd                   passphrase
passphrases           pass                  pw
passcode              passcodes             secret
secrets               client-secret         client-secrets
token                 tokens                access-token
refresh-token         id-token              auth-token
bearer                credential            credentials
api-key               api-keys              apikey
apikeys               access-key            access-keys
private-key           private-keys          secret-key
secret-keys           signing-key           signing-keys
encryption-key        encryption-keys       account-key
account-keys          master-key            master-keys
dsn                   authorization         auth
session-id            jsessionid            sessionid
salt                  signature             sig
certificate-password  certificate-private-key
```

- These key patterns also mask: `vcap_services` and `sun.java.command` anywhere in the key,
  `^vcap\.services.*$`, and `^spring[._]application[._]json$`.
- `cookie`, `set-cookie`, `encrypt.key`, `jwt`, `session` and `sid` mask only as the entire key.
  So a `SESSION` cookie masks, while `ORACLE_SID` and `server.servlet.session.timeout` stay
  readable.
- A session id in a URL path parameter masks, as in `/owners/11;jsessionid=******`, in paths,
  headers, tags, the dev toolbar and the error page's path. So does the parameter named after
  your `server.servlet.session.cookie.name`, and a path parameter with a sensitive name, such as
  `jsessionid`, whose `;` and `=` arrive percent-encoded.
- A database connection parameter also masks when its name holds `pass`, `pwd`, `secret`,
  `token`, `key` or `credential` anywhere, so `sslpassword` and `privatekey` mask. So do
  harmless names such as `keyStoreLocation`. The same holds for a URL or connection-string
  parameter inside an environment or config value, so the `sslpassword` in
  `spring.datasource.url` masks on the Environment and Config tabs.

**By value shape.** These patterns mask a credential inside any value, whatever its key. Only
the matched part is masked, so a JDBC URL keeps its host and database name.

| Shape | Example |
|---|---|
| JWT | `eyJhbGciOi….eyJzdWIiOi….…` |
| PEM private key, header to footer | `-----BEGIN PRIVATE KEY-----` … `-----END PRIVATE KEY-----` |
| AWS access key | `AKIA…`, `ASIA…` |
| GitHub token | `ghp_…`, `gho_…`, `ghu_…`, `ghs_…`, `ghr_…`, `github_pat_…` |
| GCP API key | `AIza…` |
| Slack token | `xoxb-…`, `xoxp-…` |
| Stripe live key | `sk_live_…`, `rk_live_…` |
| OpenAI key | `sk-proj-…`, legacy `sk-…` |
| Anthropic key | `sk-ant-…` |
| Credentials in a URL | `postgres://user:secret@host`, `redis://:secret@host` |
| Oracle thin URL | `jdbc:oracle:thin:user/secret@host` |
| URL or connection-string parameter with a sensitive name | `?password=…`, `&token=…`, `;pwd=…`, DB2's `:password=…` |
| Command-line option with a sensitive name | `-Dspring.datasource.password=…`, `--api-key=…` in `JAVA_TOOL_OPTIONS` |
| Quoted option with a sensitive name | `password="…"` in `sasl.jaas.config` |

<div class="pk-callout pk-callout--warning" markdown="1">
Masking is not exhaustive and has no entropy detection. A credential with no recognisable shape
under a key that is not listed is shown as is. Log content is masked by value shape only.
Anything not listed here is not masked, and neither are the rows marked No in the table above.
`INSERT INTO users (password) VALUES ('hunter2')` is not masked, because SQL masking does not
know column names. Assume any captured trace can contain plaintext SQL and plaintext request
data.
</div>

### Two opt-ins before a real value is shown {#masking-opt-ins}

Masked values are revealed only when both are true:

1. `peekaboot.unmasking.enabled=true`. The default is `false`.
2. The request is `GET /peekaboot/api/actuator/all/insights?unmask=true`. No other endpoint
   accepts `unmask`.

The parameter alone does nothing. With unmasking enabled, the Environment and Config tabs show
a "Show secrets" toggle. See [The dashboard]({{ '/docs/dashboard/' | relative_url }}#environment-vs-config).

{% capture caption %}Masked, the default.{% endcapture %}
{% include screenshot.html name="dashboard-config" caption=caption %}

{% capture caption %}Revealed, with <code>unmasking.enabled</code> on and Show secrets clicked.{% endcapture %}
{% include screenshot.html name="dashboard-config-revealed" caption=caption %}

## Securing the dashboard with Spring Security {#securing-the-dashboard}

Set `peekaboot.security.enabled=false`, then put a `SecurityFilterChain` in front of
`/peekaboot/**` that requires a specific role:

```java
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
public class PeekabootSecurityConfig {

    // Evaluated before your application's own chain, which has no @Order.
    @Bean
    @Order(Ordered.HIGHEST_PRECEDENCE)
    public SecurityFilterChain peekabootSecurityFilterChain(HttpSecurity http) throws Exception {
        return http.securityMatcher("/peekaboot/**")
                .authorizeHttpRequests(auth -> auth.anyRequest().hasRole("ADMIN"))
                .httpBasic(Customizer.withDefaults())
                .build();
    }
}
```

Give the Peekaboot chain `securityMatcher("/peekaboot/**")` and
`@Order(Ordered.HIGHEST_PRECEDENCE)`, and leave your application's chain without `@Order`. A
`/peekaboot/**` rule in your general chain, or a lower order on that chain, matches
`/peekaboot/**` first, and the role check never runs. In an application with no chain yet,
declaring any `SecurityFilterChain` switches off Spring Boot's default chain, so add one for
every request outside `/peekaboot/**`.

On a local run Peekaboot still answers only this machine, even behind your own chain. If that
chain reads the `Authorization` header, [the guard locks it out](#guard-lockout), so turning the
guard on does not open the dashboard to another machine. Use an SSH tunnel to the machine's own
`localhost` instead.

Replace `httpBasic` with whatever your application uses: form login, OAuth2, a gateway header.
Use `.authenticated()` instead of `.hasRole(...)` only if every signed-in user may read
everything listed under [What the dashboard and API show](#what-the-dashboard-and-api-expose) and, with
[SQL Studio](#sql-studio) on, change your data.

### The dev toolbar asks the reader to sign in {#toolbar-requires-sign-in}

The [dev toolbar]({{ '/docs/dev-toolbar/' | relative_url }}) is injected into every HTML page,
whoever is reading it. Its script and data load from `/peekaboot/**`, so your chain decides who
sees a filled toolbar. A reader your chain refuses sees an empty bar with this link:

```
Peekaboot toolbar could not start — sign in, or check that its script is allowed to load
```

The link opens `/peekaboot/` and the browser asks for credentials. The toolbar fills on the next
page load.

If your application sends a `Content-Security-Policy`:

- `script-src` must allow `/peekaboot/ui/toolbar/toolbar.js`. `'self'` covers it. A nonce-only
  policy cannot work, because Peekaboot's script tag carries no nonce. Without this the bar
  stays on the notice above for every reader.

### Peekaboot's guard {#peekaboots-guard}

<span id="if-nothing-else-secures-it"></span>On a deployment launch with
`peekaboot.enabled=true`, and on a local run with `peekaboot.security.enabled=true`, Peekaboot
arms an HTTP Basic guard (realm `Peekaboot`) on `/peekaboot/**`. It protects every request,
whatever else authenticated it.

{% include facts/guard-refusal.md %}

The credentials:

{% include facts/guard-credentials.md %}

<div class="pk-callout pk-callout--warning" markdown="1">
{% include facts/guard-needs-a-password.md %}
</div>

An agent or a script sends the same credentials with HTTP Basic, such as
`curl -u <username>:<password>`. Set the password explicitly so it need not read the startup log.
See [Agents]({{ '/docs/agents/' | relative_url }}#authentication).

Rules to know:

- The guard asks even a user your own security already signed in.
- <span id="guard-lockout"></span>{% include facts/guard-lockout.md -%}
- A VPN, an nginx basic-auth layer, an IP allowlist or an API gateway in front does not
  satisfy the guard. It still asks for credentials behind them.
- The guard is one HTTP Basic credential with no throttle on failed attempts. Rate-limit at the
  proxy in front of the application.
- `peekaboot.security.enabled=false` turns the guard off. Your own security must then
  authenticate `/peekaboot/**`.

The guard has one flat credential and no roles. For roles, switch it off and use the
[`SecurityFilterChain`](#securing-the-dashboard) above.

#### A generated password {#generated-password}

{% include facts/generated-password.md %}

## Running it on a shared or deployed server {#running-it-in-a-deployed-environment}

<span id="production-checklist"></span>
<span id="keeping-it-out-of-production-entirely"></span>[Production use]({{ '/docs/in-production/' | relative_url }}) covers what to set before you turn
Peekaboot on for a deployment, what it changes and costs, and how to keep it out of a build. It
lists [what to set before you turn it on
there]({{ '/docs/in-production/' | relative_url }}#before-you-turn-it-on).
