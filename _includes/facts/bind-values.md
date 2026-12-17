Bind values are recorded on a local run and in tests, and not on a deployment unless you set
`peekaboot.tracing.bind-parameters.enabled=true`. Without them the Queries view shows each
statement without its values. An application that also exports its traces, over OTLP for example,
sends the SQL with its literals masked and any recorded bind values unmasked.
