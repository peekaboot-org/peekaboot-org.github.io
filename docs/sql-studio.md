---
title: SQL Studio
lead: Run SQL on your application's data sources from the dashboard, and see how the database executes a statement.
permalink: /docs/sql-studio/
---

{% include screenshot.html name="dashboard-sql-studio" %}

<div class="pk-callout pk-callout--warning" markdown="1">
SQL Studio reads and changes real data, with the database user your application has. Statements run on
the application's own connection pool and use its CPU and memory. Read [Security, SQL
Studio]({{ '/docs/security/' | relative_url }}#sql-studio) before you turn it on anywhere but your own
machine.
</div>

## When the tab appears {#when-the-tab-appears}

The tab is there on a [local run]({{ '/docs/configuration/' | relative_url }}#local-run) of an
application with Spring MVC and at least one `DataSource` bean. On a deployment or a test you turn it on
yourself:

```yaml
peekaboot:
  enabled: true
  sql-studio:
    enabled: true
```

Set `peekaboot.sql-studio.enabled: false` to leave the tab out of a local run.

## Run a statement {#run-a-statement}

1. Pick the **Data source**. The list shows only where the application has two or more.
1. Type one statement into **SQL statement**.
1. Press **Run**, or Ctrl+Enter or Cmd+Enter.

While the statement runs, **Run** turns into **Cancel**. A statement that takes longer than
[`peekaboot.sql-studio.timeout`]({{ '/docs/configuration/' | relative_url }}#peekabootsqlstudio) is
cancelled. Each data source runs one SQL Studio statement at a time, so a second one is refused until the
first is done.

Closing the page does not stop a statement. It runs until it ends or reaches the timeout, and if it ends in
time with **Commit changes** ticked, it is still committed. Shutting down your application cancels it.

**Format** lays the statement out. It is there where Hibernate is on the classpath. A statement whose
meaning the layout could change stays as it is.

**History** lists the last 20 statements you ran or explained, values included. Pick one to put it back
into the editor. The list belongs to this browser tab and is gone when you close it.

## Keep a change {#commit-changes}

Each statement runs in a transaction of its own and is rolled back when it is done. To keep a change,
tick **Commit changes** before you press **Run**. The tick clears after each run, so every commit is a
decision of its own.

A badge on the result says **Committed** or **Rolled back**. Where a change was rolled back, the page also
tells you that it was not kept.

### Pool auto-commit is On, and nothing is committed {#pool-auto-commit}

**Pool auto-commit** shows the setting your application gets with its connections. **On** means that a
statement your application runs outside a transaction is committed at once. A statement you run here gets a
transaction of its own instead. SQL Studio commits it only when you tick **Commit changes**, whether the
pool says **On** or **Off**. A few changes stay without a commit, see [What a rollback leaves
behind](#after-a-rollback).

### What runs without the tick {#without-the-tick}

Without the tick, SQL Studio runs only what a rollback undoes: queries, `INSERT`, `UPDATE`, `DELETE`,
`MERGE` and `REPLACE`, and on PostgreSQL also `CREATE`, `ALTER`, `DROP` and other changes to the schema.
Most databases commit a schema change at once, so there it needs the tick:

```
This CREATE statement may not roll back. Tick "Commit changes" to run it.
```

Every other statement, such as `CALL`, `SET` or `GRANT`, needs the tick on any database.

`COMMIT`, `ROLLBACK` and other statements that control the transaction never run. PostgreSQL statements
that refuse to run in a transaction, such as `VACUUM` and `CREATE INDEX CONCURRENTLY`, fail here even with
the tick.

A routine with a `;` in its body does not run either, such as a MySQL procedure, and neither does an Oracle
PL/SQL block. You see this message:

```
SQL Studio runs one statement at a time.
```

With `DELIMITER` lines around the routine, the message can start with `Databases read this text
differently` instead. Use your database's own client for these. On PostgreSQL a body between `$$` runs.

### What a rollback leaves behind {#after-a-rollback}

- A function or procedure that commits by itself keeps what it did.
- A sequence or an auto-increment counter does not go back.
- A change to a table without transactions stays, such as a MyISAM table on MySQL or MariaDB. The badge
  then reads **Not rolled back**. When the statement failed, its error says that the change stayed.

An error that says `SQL Studio could not check the rollback` can also follow a statement that ran without a
problem. Check the data before you run it again.

When the connection breaks during a commit, the message says that the outcome is unknown. Check the data
before you run the statement again.

## Read the result {#results}

A query shows its columns with their types, 50 rows a page. Any other statement shows how many rows it
changed. A failed one shows the database's own message, with its SQLSTATE and error code.

A schema change, such as `CREATE TABLE`, shows **Done** instead of a number, also when PostgreSQL rolled it
back. The badge beside it says whether it was kept.

- SQL Studio shows up to 1,000 rows, and fewer when the rows are very large. The line above the table then
  says so, for example `1,000+ rows, showing the first 1,000`.
- With **Commit changes** ticked, the database runs a query to its end, however many rows you see.
- **Count all** counts every row of the query. The database runs the query again for that.
- The copy button takes the rows of all pages as CSV. It does not fetch more.
- A text over 10,000 characters is cut, on the page and in the copy. A binary value shows its size only.
- Values are not masked.

## See the plan {#explain}

{% include screenshot.html name="dashboard-sql-studio-plan" %}

**Explain** asks the database how it would execute the statement. **Explain with real timings** runs the
statement and adds the actual rows, the loops and the time of each step.

| Database | Explain | Explain with real timings |
|---|---|---|
| PostgreSQL | Tree with findings. Queries and changes | Queries only |
| MySQL | Tree with findings. Queries only. A server older than 8.3 shows the database's own text | Queries only, from MySQL 8.3 |
| H2 | The database's own text | No |
| MariaDB | The database's own text. Queries only | No |
| Oracle, SQL Server, HSQLDB, Derby, SQLite | No | No |

Where Peekaboot cannot tell the database beforehand, as with a pool other than HikariCP, both buttons are
there on every database. SQL Studio then refuses what the database cannot do.

The tree shows each step with its estimated rows and cost. **Raw plan** shows the text the database
answered. Above the plan you read **With real timings** or **Estimates only**, or **Not run** where only the
database's own text is there.

With real timings, a step can carry the badge **Did not run here**. The step was not needed, or MySQL ran it
elsewhere in the plan or while it planned. It shows the estimate for one loop.

The findings above the tree point at what to look at:

| Finding | What it means |
|---|---|
| Scan discards most rows | At least 10,000 rows are read and at most a tenth of them kept. An index on the filtered columns may help |
| Scan of a large table | A full scan of 10,000 rows or more |
| Repeated full scan | The same table is scanned at least 1,000 times, 100,000 rows or more in all |
| Join without a condition | Every row of one side is paired with every row of the other |
| Spilled to disk | A sort or a hash did not fit into the memory the database gives it |
| Temporary table | A step collects 1,000 rows or more in a temporary table. A warning from 10,000 rows, a note below that or where the number is not known |
| Row estimate far off | Estimated and actual rows differ at least tenfold, by 1,000 rows or more in all and by 100 or more per loop. The table's statistics may be out of date |
| Slowest step | The step that took the most time of its own, if that is 10 ms or more |

Explain never keeps a change. The database may still run a function in the statement while it plans, and a
function that commits by itself keeps what it did.

## Open a query from a trace {#open-from-a-trace}

The Queries tab of a [trace]({{ '/docs/traces/' | relative_url }}) and the query panel of a span have a link
**Open in SQL Studio**. It selects the data source the query ran on, puts the statement into the editor and runs
nothing. If the editor holds a different statement, a warning asks first, with the buttons "Replace" and "Keep
mine". From the toolbar on a page of your application, it opens in a new tab.

For a trace from before a restart, SQL Studio selects the data source of the running application that the
recorded pool name fits, and a note says so. Where no data source fits, or several do, a note asks you to check
the selected one.

The recorded bind values are filled in, where [they are
recorded]({{ '/docs/configuration/' | relative_url }}#peekaboottracing). A `?` stays where SQL Studio cannot
be sure of the value. Fill those in before you run the statement. A note says how many are left, or that
Peekaboot cannot tell which `?` stand for a value. The usual reasons for a `?` are:

- The value is masked, or was cut because it is long.
- It contains a backslash, as a search for a literal `%` or `_` does.
- It stands in `ORDER BY`, `GROUP BY` or `DISTINCT ON`.
- It is a time with a zone, an array, a LOB or a stream.
- It is a time on MySQL or MariaDB, and the JDBC URL or the pool's data source properties name a time zone
  other than the JVM's.
- It is a time on MySQL or MariaDB, and the pool is not HikariCP.
- It is a time on MySQL or MariaDB, and the trace is from before a restart.
- It is a time bound in a zone other than the JVM's, as Hibernate does with `hibernate.jdbc.time_zone`. H2,
  MySQL and MariaDB still get this one filled in.
- The query ran as a batch.

A note also says when the recorded statement itself is incomplete, or when the trace is no longer stored.

## The connection pool {#connection-pool}

The data source's card shows its health. **Details** opens its database, host, user and driver.

Below the card you see the pool: **Idle**, **Active** and **Waiting** connections, **Max**, and [**Pool
auto-commit**](#pool-auto-commit). A pool other than HikariCP reads **Not available**. The badge on **Idle**
reads:

- **Exhausted** when a thread waits or the pool has nothing left to give.
- **Low** when one connection or none is idle, and the pool is almost used up or has fewer idle connections
  than its `minimum-idle` setting asks for. Without that setting, HikariCP keeps the pool filled to its maximum.
- **OK** in all other cases. A pool that you set to keep one idle connection or none is OK at rest.

Each statement borrows one connection from the pool. While it runs, it holds its locks and your application
has one connection less.

- **HikariCP:** the connection is closed after the statement, and the pool opens a new one when it needs it.
  A setting the statement changed in its session goes with it.
- **Any other pool, or HikariCP behind a wrapper such as P6Spy:** the connection goes back into the pool.
  Auto-commit and read-only are as before. Anything else the statement changed in its session, such as with
  `SET` or a temporary table, stays and reaches your application.

## What is not recorded {#not-recorded}

A statement you run here appears in no trace, and no query metric counts it. The connection it borrows shows
in the DB pool panels of the [Insights tab]({{ '/docs/insights/' | relative_url }}). Your database's own log
and an SQL logger your application puts around its data source still see it.

If your application logs its SQL that way, the statement and its values are also in Peekaboot's [log
search]({{ '/docs/api/' | relative_url }}#log-search). They show in no trace's Logs tab.
