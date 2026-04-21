# S1: 照护师端全流程 E2E 运行态验证

- 日期: 2026-04-09
- 执行者: Codex
- 模式: 纯验证，不改业务代码
- 环境: `backend/target/health-archive-0.0.1-SNAPSHOT.jar --spring.profiles.active=h2`
- 说明: 使用 `127.0.0.1 + curl --noproxy '*'` 直连本机后端，避免本地代理影响

## 场景

- 角色: 照护师 `cg_main` / `13600136000`
- 客户: `li_father`
- 工单: `VISIT_ID=1`
- 计划 4 项:
  - 翻身拍背 `S006 / positionCare`
  - 血压监测 `S014 / vitalBP`
  - 口腔清洁 `S005 / oralCare`
  - 服药提醒 `S015 / medReminder`

## 结果

- 总结: `12/12 ALL PASS`
- 最终执行分布: `3 completed + 1 skipped`
- 最终总时长: `1680s`
- 最终证据数: `2`

## 分步结果

1. `GET /caregiver/visits`
   - PASS
   - `scheduled` 工单数: `3`
2. `GET /caregiver/visits/{id}`
   - PASS
   - `li_father` 工单为 `L5`
   - `actions=4`
3. `PATCH /caregiver/visits/{id}/checkin`
   - PASS
   - 状态变为 `checked_in`
4. `GET /caregiver/visits/{id}/executions`
   - PASS
   - 初始为空数组
5. `POST /caregiver/visits/{id}/executions` 翻身拍背
   - PASS
   - 返回 `started`
6. 幂等验证: 重复 `POST /executions`
   - PASS
   - 返回同一 `executionId=4`
7. `PATCH /caregiver/executions/{id}/complete` 翻身拍背
   - PASS
   - `completed`
   - `actualDurationSec=900`
8. 血压监测开始+完成
   - PASS
   - `structuredData.type=vitalBP`
   - `sbp=148`
9. `POST /caregiver/visits/{id}/executions/skip` 口腔清洁
   - PASS
   - `skipped`
10. `GET /caregiver/visits/{id}/executions` 汇总
   - PASS
   - `completed=3`
   - `skipped=1`
11. `PATCH /caregiver/visits/{id}/complete`
   - PASS
   - 工单状态 `completed`
12. 最终一致性检查
   - PASS
   - `visit.status=completed`
   - `executionJson={"completed":3,"skipped":1,"totalDurationSec":1680}`
   - `totalSec=1680`
   - `evidence>=2`

## 运行态观察

- `skip` 记录在步骤 10 的输出中显示为 `口腔清洁: skipped (Nones)`。
- 这不影响断言结果，因为跳过项本来没有 `actualDurationSec`，但前端若直接渲染该值，展示文案可能需要兜底处理。
- 后端启动时仍会打印 H2 DDL warning（`annual_payment_params.year` 关键字问题），但本轮照护师链路不受影响，应用仍能正常启动并完成 S1。

## 结论

- 照护师端从 `P01/P03/P04/P06/P07/P08b/P09/P10` 对应的后端 API 主链已经真实打通。
- Step A/B/C 的照护师执行层改动在运行态成立。
- 当前没有阻塞 S1 的功能性缺陷。
