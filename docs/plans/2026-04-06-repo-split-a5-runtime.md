# A5 Runtime Verification

## Outcome

The source split is now backed by runtime evidence:

- `backend` no longer has a direct Maven dependency on `hgi-rule-engine`
- local rule-engine implementation moved into `backend-local-bridge`
- shared contracts moved into `shared-domain`
- `backend` can be started as a standalone module in `remote` mode
- `backend(remote)` can call `rule-engine-service(real)` successfully

## Verified Build State

Verified on `2026-04-06`:

- `mvn -q clean compile -DskipTests` PASS
- `mvn -q -pl backend-local-bridge -am install -DskipTests` PASS

Key dependency shape after the split:

- `backend/pom.xml`
  - keeps `hgi-shared-domain`
  - no longer depends on `hgi-rule-engine`
- `backend-local-bridge/pom.xml`
  - depends on `hgi-shared-domain`
  - depends on `hgi-rule-engine`

## Runtime Smoke

Trusted-zone side:

- existing `rule-engine-service(real)` kept running on `8091`

Standalone backend side:

- started with:

```bash
cd backend
mvn -q spring-boot:run \
  -Dspring-boot.run.profiles=h2 \
  -Dspring-boot.run.jvmArguments='-Dserver.port=8086 -Dhgi.rule-engine.mode=remote -Dhgi.rule-engine.base-url=http://127.0.0.1:8091 -Dhgi.rule-engine.api-key=change-me'
```

Result:

- `backend(remote@8086)` started successfully
- Tomcat bound `8086`
- login + remote pipeline smoke passed

Validated API path:

- `POST /api/v1/auth/login`
- `POST /api/v1/admin/pipeline/li_father/run-full`

Observed result:

- returned full five-stage payload:
  - `cfe`
  - `stratification`
  - `careGap`
  - `pathway`
  - `taskGeneration`

This confirms the post-split primary runtime path:

`standalone backend -> remote RuleEngineClient -> trusted-zone rule-engine-service`

## Important Note

There is still an unrelated H2 warning during startup:

- `annual_payment_params.year` DDL syntax warning

This warning already existed before the repo split and did not block the backend from starting in the verified remote-mode run.

## Operational Guidance

Recommended interpretation after A5:

- external / bureau delivery path:
  - `backend` in `remote` mode
  - no local rule-engine implementation shipped
- internal dev-only local path:
  - add `backend-local-bridge` to classpath / build flow
  - keep it in the private repo
