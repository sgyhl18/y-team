-- 检验报告（一行 = 一份报告）
-- ⚠️ DEMO SEED: 未来真实来源 = 卫健委 HIS 接口 / 医生手动上传
CREATE TABLE lab_reports (
  id            BIGINT AUTO_INCREMENT PRIMARY KEY,
  persona_key   VARCHAR(50)  NOT NULL,
  report_date   DATE         NOT NULL,
  report_type   VARCHAR(100) NOT NULL,
  hospital      VARCHAR(200) NOT NULL,
  source        VARCHAR(20)  NOT NULL DEFAULT 'his',
  status        VARCHAR(20)  NOT NULL DEFAULT 'normal',
  summary       VARCHAR(500),
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_lab_report_persona ON lab_reports(persona_key, report_date DESC);

-- 检验报告明细项（一行 = 一个检验指标）
CREATE TABLE lab_report_findings (
  id            BIGINT AUTO_INCREMENT PRIMARY KEY,
  report_id     BIGINT       NOT NULL,
  item_name     VARCHAR(100) NOT NULL,
  item_value    VARCHAR(50)  NOT NULL,
  ref_range     VARCHAR(50),
  abnormal      BOOLEAN      NOT NULL DEFAULT FALSE,
  FOREIGN KEY (report_id) REFERENCES lab_reports(id)
);

CREATE INDEX idx_finding_report ON lab_report_findings(report_id);
