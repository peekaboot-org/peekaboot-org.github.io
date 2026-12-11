A request the guard refuses gets a `401` with the challenge `WWW-Authenticate: Basic
realm="Peekaboot", charset="UTF-8"` and a [problem
body]({{ '/docs/api/' | relative_url }}#errors) saying which credentials it needs.

A browser is the exception. It signs in only at `/peekaboot/` under your servlet context path. A
page it opens elsewhere under `/peekaboot/` redirects there and returns to that page after
sign-in, and the images, scripts and requests a page makes get a `401` without the challenge, so
no credential dialog opens on your application's own pages.

That holds over HTTPS and on `localhost`. Over plain HTTP to another host, the browser asks for
credentials on every page that shows the [dev toolbar]({{ '/docs/dev-toolbar/' | relative_url }}).
Serve the application over HTTPS or switch the toolbar off.

An include cannot set the status, so a request your application includes into the dashboard
keeps its own response.
