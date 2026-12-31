---
title: Systems
lead: What your application talks to, in two tables. Who calls it, and every database, cache, broker, service and mail server it calls, with calls, errors and p95 for each.
permalink: /docs/systems/
---

The Systems tab lists the traffic that comes into your application and the systems it calls.
Each row has its calls, its errors and the 95th percentile of its duration. Every number links
to the [Traces]({{ '/docs/traces/' | relative_url }}) tab on the traces behind it.

The tab follows Traces. It appears when the trace store exists (`peekaboot.tracing.enabled`),
and tracing off hides both. The same data is at
[`GET /peekaboot/api/systems`]({{ '/docs/api/' | relative_url }}#systems).

## What it shows {#what-it-shows}

The tab has two tables. A run picker and a window picker above them choose what is counted.

**Incoming → this app** has one row for each way traffic came in.

- **HTTP API** counts the requests your application answered. It shows how many routes
  answered, the five busiest routes as links, and the callers.
- **Messaging** has one row for each broker your application consumed from, with the topics
  it received messages from.
- **Scheduled** counts the runs of your scheduled tasks.

**This app → outgoing** has one row for each system your application is configured for or
called.

| Kind | Systems it lists |
|---|---|
| SQL | Each data source, named by its pool, else its bean, else its database |
| Data store | Redis, MongoDB and the other stores that are not SQL |
| Messaging | Each Kafka cluster, with the topics your application sent messages to |
| HTTP | Each base URL in your configuration, named by its property, and any other host your application called |
| Mail | The server in `spring.mail.host` |

A row shows the system's name and where the name came from, such as a pool or a config key,
and what is known about it: the product, database and host, or the base URL and its property.
A property such as `app.payment-service.url` names its system `payment-service`. Its row shows
the URL's scheme, host and port, without the path. A system called without a property is named
by its host and port, such as `127.0.0.1:18093`.

A system your application is configured for and has not called in this run reads `idle`.
Mail never does. Spring Boot does not trace the mail it sends, so its row reads
`no traced calls`.

The same names appear on spans. See [Span labels and targets]({{ '/docs/traces/' | relative_url }}#span-labels-and-targets).

## Run and window {#run-and-window}

The run picker lists the running application and each earlier run whose traces are stored.
For the running application, the window picker counts the last 15 minutes (the default), the
last 24 hours or the whole run. These numbers cover every call, except the calls made while
answering a request that is [never recorded]({{ '/docs/traces/' | relative_url }}#what-gets-captured),
such as a health probe on `/actuator/health`.

The numbers of an earlier run cover its stored traces alone, and the tab says so. Peekaboot
keeps the failed and slow traces longest, so those numbers can read worse than the traffic
was. An earlier run has no configuration either, so no system reads `idle`.

## Stored traces and links {#stored-traces-and-links}

Each row ends with the number of stored traces that hold such a call. That number and the
calls and p95 link to the Traces tab, filtered to that system. The error count links to the
traces with a failed call to it. A broker's received messages link to the traces that
consumed from it.

The call count and the stored-trace count can differ. The calls cover every call your
application made, and the trace store keeps a limited number of traces.

## Callers {#callers}

The HTTP API row lists the addresses that sent requests, with the calls of each. Peekaboot
records a caller's address only when it is a loopback or private address, such as a proxy or
an internal service. Calls from any other address count as external clients, without an
address. The `X-Forwarded-For` chain is recorded only while the header is off
[`peekaboot.masking.request-headers`]({{ '/docs/configuration/' | relative_url }}#peekabootmasking).
A public address in that chain is looked up in DNS only while the header is off that list. Where
your application trusts forwarding headers, the end user's address stays unrecorded.

Names fill in after the page opens, so an address shows alone first. An address with many
names, such as a cloud load balancer, shows without them. So does an address with a name that
ten or more callers' addresses share. With more than ten distinct callers, the row lists the
ten busiest and the count of the others.
[`peekaboot.reverse-dns.enabled`]({{ '/docs/configuration/' | relative_url }}#peekabootreversedns)
turns the lookups off.
