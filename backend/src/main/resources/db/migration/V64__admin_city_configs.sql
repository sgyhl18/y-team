CREATE TABLE city_configs (
  id                     BIGINT AUTO_INCREMENT PRIMARY KEY,
  code                   VARCHAR(20)   NOT NULL,
  name                   VARCHAR(100)  NOT NULL,
  province               VARCHAR(50)   NOT NULL,
  enabled                BOOLEAN       NOT NULL DEFAULT FALSE,
  chronic_diseases_json  TEXT,
  product_catalog_json   TEXT,
  created_at             DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uk_city_configs_code UNIQUE (code)
);

CREATE TABLE city_insurance_plans (
  id             BIGINT AUTO_INCREMENT PRIMARY KEY,
  city_code      VARCHAR(20)   NOT NULL,
  name           VARCHAR(100)  NOT NULL,
  pooling_ratio  INT           NOT NULL,
  account_ratio  INT           NOT NULL,
  deductible     INT           NOT NULL,
  max_cap        INT           NOT NULL,
  sort_order     INT           NOT NULL DEFAULT 1,
  created_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uk_city_insurance_plans_code_sort UNIQUE (city_code, sort_order)
);

CREATE INDEX idx_city_insurance_plans_city_code ON city_insurance_plans(city_code);

CREATE TABLE city_ltc_configs (
  id            BIGINT AUTO_INCREMENT PRIMARY KEY,
  city_code     VARCHAR(20)   NOT NULL,
  levels_json   TEXT          NOT NULL,
  daily_benefit INT           NOT NULL,
  agency_fee    INT           NOT NULL,
  created_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uk_city_ltc_configs_city_code UNIQUE (city_code)
);

CREATE INDEX idx_city_ltc_configs_city_code ON city_ltc_configs(city_code);
