A generated password exists only on a local run or a test. It is kept while
`peekaboot.storage.enabled` is `true`, which is a local run's default, or while
`peekaboot.security.credentials-file` is a path you set. Only the first start prints it. Later
starts print `Password: unchanged since <date>` and the file that holds it. Delete that file and
restart for a new password.

Without storage or a credentials file you set, as in a test, each start generates a new password.
A credentials file that others can access is ignored. The next start generates a new password and
replaces the file with one only its owner can read, so the password changes once.
