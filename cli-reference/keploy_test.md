## keploy test

run the recorded testcases and execute assertions

```
keploy test [flags]
```

### Examples

```
keploy test -c "/path/to/user/app" --delay 6
```

### Options

```
      --allow-egress strings                           What the replay may reach on the real network (repeat or comma-separated). "dns" forwards a DNS query no mock answers to the host's and public resolvers too; without it a miss is forwarded only to a resolver inside the replay's own network (docker's, the container network's or the cluster's)
      --api-timeout uint                               User provided timeout for calling its application (default 5)
      --app-name string                                Name of the user's application
      --assert-dependencies                            Fail a test whose recorded per-test dependency was NOT observed during that test's window (an expected, mapped, non-reusable-tier mock went unconsumed): FAILED status, failed test set, non-zero exit. Default false — such a test still passes when its response matched (a response-failing one is demoted to OBSOLETE and reported not judged). Unlike --strict-failure (which promotes only tests whose RESPONSE also failed) this catches the response-matched-but-dependency-vanished case. ELIGIBILITY: only per-test-tier mocks are asserted; untagged HTTP/Postgres/MySQL egress is session-tier and is excluded, so for such a recording nothing is eligible and every test reports dependencies_checked=false (NOT CHECKED, not clean). keploy logs one warning per test set naming the reason whenever the assertion cannot run. Full contract: the assertDependencies doc in config.
      --base-path string                               Custom api basePath/origin to replace the actual basePath/origin in the testcases; App flag is ignored and app will not be started & instrumented when this is set since the application running on a different machine. Write it as an http or https URL with a host (http://staging:8080/api) or as a path prefix (/api). Its host and port are where the HTTP tests are sent, under that host's name (test.host is not used, a test.port still replaces the port); gRPC tests go to that host on the port they were recorded on (or test.grpcPort). For gRPC tests recorded over TLS whose app answers without TLS, name the gRPC app's own host and port (http://H:<gRPC port>) and pass --port for the HTTP tests. No outgoing call is mocked
  -b, --build-delay uint                               User provided time to wait docker container build (default 30)
      --cmd-type string                                Type of command to start the user application (native/docker-run/docker-start/docker-compose) (default "native")
  -c, --command string                                 Command to start the user application
      --compare-all                                    Compare all response body types including non-JSON (default: false: a non-JSON body is compared only when it differs in kind from the recorded one - JSON against non-JSON, or empty against non-empty - or under KEPLOY_PROVEN=1, which compares every body)
      --config-path string                             Path to the local directory where keploy configuration file is stored (default ".")
      --container-name string                          Name of the application's docker container
      --coverage-report-path string                    Write a go coverage profile to the file in the given directory.
  -d, --delay uint                                     User provided time to run its application (default 5)
      --disable-app-ready-probe kubectl port-forward   Turn off every address-based readiness probe before the first test (the docker/compose published-port gates, --app-ready-probe-addr, and the recorded-target fallback), plus the reset-resend readiness re-gate. Use when a connect-then-close probe is destructive in your environment — notably an app reached through kubectl port-forward, where probing can tear the forward down. With no --health-url, replay waits the fixed --delay and then fires the first test. A --health-url is still polled; when it has not answered 2xx within --health-poll-timeout and keploy runs the app itself, replay keeps polling it until it does, the app exits, or keploy is stopped, saying every 30 s that it still waits (for an app keploy does not run, it falls back to the fixed --delay). A test request the app refuses is sent again every 250 ms while keploy runs the app, with no probe of its address in between.
      --disable-handshake-hold                         Accept every outgoing connection at once instead of holding its handshake until the real destination answers (a refused or unreachable dependency then reads as EOF, not a connect error)
      --disable-line-coverage                          Disable line coverage generation.
      --disable-mapping                                Disable mapping of testcases during test mode
      --disableAutoHeaderNoise                         Disable automatic noise for flaky headers: signing/tracing headers during mock matching, and per-request response headers (Date, X-Request-Id, trace ids) during response assertion
      --dns-port uint32                                Port used by the Keploy DNS server to intercept the DNS queries (default 26789)
      --flaky-check-retry uint32                       maximum number of retries to check for flakiness (default 1)
      --generate-github-actions                        Generate Github Actions workflow file
      --global-passthrough                             Allow all outgoing calls to be mocked if set to true
      --grpc-port uint32                               Custom grpc port to replace the actual port in the testcases
      --health-path string                             Request path polled on the address the recorded tests actually dial, before the first test is fired — e.g. /health. Needs no host or port, so it works when the published port is assigned at runtime. Any completed HTTP response counts as ready. Ignored when --health-url is set (that takes precedence). Empty (default) uses a keploy-reserved probe path.
      --health-poll-timeout duration                   How long keploy waits for an HTTP answer before the first test (--health-url's 2xx, or any answer on the app's port, a docker or compose published port included, counted from its TCP accept) before it settles for that accept, warns and fires (e.g. 60s, 3m). The wait for that accept has no time limit: it ends when the app accepts, when the app exits (the test set then fails), or when keploy is stopped. A ready app pays nothing. (default 3m0s)
      --health-scheme string                           Override the scheme for --health-path probing (http or https). Empty (default) uses the scheme the recorded tests dial. Ignored when --health-url is set.
      --health-url string                              HTTP(S) URL polled before the first test is fired; the first 2xx response proceeds immediately. If it gives no 2xx within --health-poll-timeout, the first test waits instead for the app to accept a connection on its port. Empty (default): the first test waits --delay, then for the app to accept a connection on its port.
  -h, --help                                           help for test
      --host string                                    Custom host to replace the actual host in the testcases (default "localhost")
      --ignore-ordering                                Ignore ordering of array in response (default true)
      --in-ci                                          is CI Running or not
      --incoming-proxy-port uint16                     Port used by the Keploy proxy server to intercept the incoming dependency calls (default 36789)
      --jacoco-agent-path string                       Only applicable for test coverage for Java projects. You can override the jacoco agent jar by proving its path
      --keep-app-alive                                 Start the user application ONCE for the whole replay run and reuse it across all test-sets (instead of restarting per test-set). --delay applies only to the first test-set. Works with all cmdTypes (docker-compose, docker-run, docker-start, native).
      --keploy-container string                        Keploy server container name (default "keploy-v3")
  -l, --language myEnum                                Application programming language
      --max-fail-attempts uint32                       maximum number of testset failure that can be allowed during must-pass mode (default 5)
      --mock-noise-detection                           Detect request-body fields that drift between recording and replay and persist them as field-path noise (req_body_noise) during auto-replay matching. Available to any parser that implements the shared mock-noise adapter
      --mock-noise-strict                              Strictly enforce learned request-body noise during mock matching: a candidate mock carrying req_body_noise is rejected when any field OUTSIDE its learned/user-configured noise drifted. Available to any parser that implements the shared mock-noise adapter
      --mocking                                        enable/disable mocking for the testcases (default true)
      --mongo-password string                          Authentication password for mocking MongoDB conn
      --must-pass                                      enforces that the tests must pass, if it doesn't, remove failing testcases
  -n, --network-name string                            Name of the application's docker network
      --pass-through-ports uints                       Ports to bypass the proxy server and ignore the traffic (default [])
  -p, --path string                                    Path to local directory where generated testcases/mocks are stored (default ".")
      --port uint32                                    Custom http port to replace the actual port in the testcases
      --proto-dir string                               Path of the directory where all protos of a service are located
      --proto-file string                              Path of main proto file
      --proto-include stringArray                      Path of directories to be included while parsing import statements in proto files
      --proxy-port uint32                              Port used by the Keploy proxy server to intercept the outgoing dependency calls (default 16789)
      --remove-unused-mocks                            Clear the unused mocks for the passed test-sets
      --retry-passing-test                             Enable retry passing test mode
      --schema-match                                   Compare only the schema of the response body
      --schema-noise-detection                         Detect request-body fields that drift between recording and replay and persist them as field-path noise (req_body_noise) during auto-replay matching. Available to any parser that implements the shared schema-noise adapter
      --schema-noise-strict                            Strictly enforce learned request-body noise during mock matching: a candidate mock carrying req_body_noise is rejected when any field OUTSIDE its learned/user-configured noise drifted. Available to any parser that implements the shared schema-noise adapter. Same behaviour the in-cluster replay path enforces; previously configurable only via keploy.yml
      --server-port uint32                             Port used by the Keploy Agent server to intercept traffic
      --skip-coverage                                  skip code coverage computation while running the test cases
      --sse-port uint32                                Custom SSE port to replace the actual port in the SSE testcases
      --strict-failure                                 Mark response-failing tests as FAILED even if the consumed mock set also diverged from the recorded mapping. By default such a test is demoted to OBSOLETE and reported not judged: keploy cannot tell a regression from a stale mapping, so the test set is not judged and keploy exits non-zero; re-record, or run with --disable-mapping --update-test-mapping. The per-test mappingDiff block is still written for diagnostics.
      --sync                                           Synchronous recording of testcases
  -t, --test-sets strings                              Testsets to run e.g. --testsets "test-set-1, test-set-2"
      --update-test-mapping                            Update the mapping of the test cases that pass from what they consumed (a test case that does not pass keeps its recorded mapping)
```

### Options inherited from parent commands

```
      --debug                   Run in debug mode
      --disable-ansi            Disable ANSI color in logs
      --json                    Print output in JSON format
      --storage-format string   Serialization format for testcases/mocks/reports/mappings: yaml (default) or json (default "yaml")
```

### SEE ALSO

* [keploy](keploy.md)	 - Keploy CLI

###### Auto generated by spf13/cobra
