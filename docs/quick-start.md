---
title: Quick start
lead: Add the starter, run your app, open the dashboard.
permalink: /docs/quick-start/
redirect_from:
  - /docs/
  - /docs/requirements/
---

## Add the dependency {#add-the-dependency}

Java {{ site.java_version }} or newer, Spring Boot {{ site.spring_boot_version }} and a servlet
web application. On WebFlux or a non-web application the dashboard and the toolbar are absent,
and startup is unaffected.

**Maven**

```xml
<dependency>
    <groupId>{{ site.maven_group }}</groupId>
    <artifactId>{{ site.maven_artifact }}</artifactId>
    <version>{{ site.peekaboot_version }}</version>
</dependency>
```

**Gradle**

```groovy
implementation("{{ site.maven_group }}:{{ site.maven_artifact }}:{{ site.peekaboot_version }}")
```

Peekaboot's poms name Spring Boot 4.1.2. An app on 4.1.2 or newer keeps its own Boot version.
On 4.1.0 or 4.1.1 a Gradle build with a plain `platform(...)` is raised to 4.1.2, and
maven-enforcer's `requireUpperBoundDeps` fails a Maven build. Update Boot there.

## Run your app {#run-your-app}

Start it from your IDE, with `mvn spring-boot:run` or with `gradle bootRun`. Peekaboot turns
itself on for these launches.

<div class="pk-callout pk-callout--warning" markdown="1">
{% include facts/local-run-disk.md %}
</div>

## Open the dashboard {#open-the-dashboard}

The dashboard is at [`http://localhost:8080/peekaboot/`](http://localhost:8080/peekaboot/),
its API under [`http://localhost:8080/peekaboot/api/`](http://localhost:8080/peekaboot/api/).
On another port, context path or servlet path, use the URL on the `Peekaboot Dashboard:` line
Peekaboot logs once the application is ready. See
[Configuration]({{ '/docs/configuration/' | relative_url }}#the-urls-in-the-summary).

The dashboard opens from the machine the application runs on. From another machine, use an SSH
tunnel, or set `peekaboot.security.enabled=true` and sign in. Where your
application's own security reads the `Authorization` header, [the sign-in locks it
out]({{ '/docs/security/' | relative_url }}#guard-lockout), so use the tunnel.
[Troubleshooting]({{ '/docs/troubleshooting/' | relative_url }}#dashboard-403) shows both, and
[Security]({{ '/docs/security/' | relative_url }}#who-can-reach-peekaboot) has the rule.

{% include screenshot.html name="dashboard-overview" %}

## What you get immediately {#what-you-get-immediately}

The [dashboard]({{ '/docs/dashboard/' | relative_url }}) with its tabs, the [dev
toolbar]({{ '/docs/dev-toolbar/' | relative_url }}) on every HTML page your app renders and the
[error page]({{ '/docs/error-page/' | relative_url }}) in place of Spring Boot's whitelabel page.

<div class="pk-callout" markdown="1">
Set `peekaboot.dev-toolbar.enabled: false` to turn the toolbar off and keep the dashboard.
</div>

<div class="pk-callout pk-callout--warning" markdown="1">
Started from VS Code in a Dev Container or in a Codespace, your app counts as a local run. Other
container launches are deployments. See [Configuration,
containers]({{ '/docs/configuration/' | relative_url }}#container-markers).
</div>

## On a server {#on-a-server}

<span id="turn-it-on-outside-a-local-run"></span>Peekaboot is off on a deployment until you turn
it on, and its guard then needs a password. The recipe does both:

{% include facts/server-recipe.md %}

Let only trusted networks reach `/peekaboot/**`, and serve the application over HTTPS, because the
password travels with every request.

While Peekaboot is on, it sets `management.tracing.sampling.probability` to `1.0`, so an
application that exports traces exports every request. Set it yourself to keep your own rate.

[Configuration, when Peekaboot is on]({{ '/docs/configuration/' | relative_url }}#when-peekaboot-is-on)
has every switch a deployment changes. Before you do it anywhere shared, read [Production
use]({{ '/docs/in-production/' | relative_url }}#before-you-turn-it-on). It also covers keeping
the starter out of the production artifact.
