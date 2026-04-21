-- V33: 指标引擎批处理日志（Layer 3）
CREATE TABLE hgi_batch_recalc_log (
  id            BIGINT AUTO_INCREMENT PRIMARY KEY,
  triggered_by  VARCHAR(50)  NOT NULL DEFAULT 'manual' COMMENT '触发方式：manual/scheduled',
  persona_count INT          NOT NULL DEFAULT 0,
  success_count INT          NOT NULL DEFAULT 0,
  fail_count    INT          NOT NULL DEFAULT 0,
  results_json  TEXT         NULL     COMMENT '每个 persona 的计算结果 JSON 数组',
  started_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  finished_at   DATETIME     NULL,
  status        VARCHAR(20)  NOT NULL DEFAULT 'RUNNING' COMMENT 'RUNNING/SUCCESS/PARTIAL_FAIL'
) COMMENT='HGI 批处理重算日志（Layer 3 指标引擎）';
