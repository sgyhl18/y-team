# HGI 健康保障档案系统 — 系统设计方案

## Context
基于已有前端 Demo（React/TypeScript）和 PRD 文档，产出完整系统设计文档。
后端：Java Spring Boot 3.x + MySQL 8 + Maven + Docker Compose（本地开发）
认证：JWT Token
交付物：仅系统设计文档（不生成代码）

---

## 一、系统三端划分

```
┌─────────────────────────────────────────────────────────────────────┐
│                         HGI 健康保障档案平台                          │
│                                                                       │
│  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐   │
│  │   参保人端        │  │   服务人端        │  │   管理后台端      │   │
│  │ 微信小程序        │  │ 微信小程序        │  │ Web（PC浏览器）   │   │
│  │                  │  │                  │  │                  │   │
│  │ · 本人/家庭成员   │  │ · 家庭医生        │  │ · 医保局          │   │
│  │   健康档案管理    │  │ · 健康照护师      │  │ · 保险公司        │   │
│  │ · HGI 分数查看   │  │                  │  │ · 医疗机构        │   │
│  │ · 任务完成       │  │ · 查看患者档案    │  │ · 护理机构        │   │
│  │ · 预约/续方      │  │ · 录入随访数据    │  │                  │   │
│  │ · 保险推荐/购买  │  │ · 任务派发/审核   │  │ · 数据看板        │   │
│  │ · 家庭代办       │  │ · 护理计划管理    │  │ · 用户/机构管理   │   │
│  └────────┬─────────┘  └────────┬─────────┘  └────────┬─────────┘   │
└───────────┼──────────────────────┼──────────────────────┼─────────────┘
            │                      │                      │
            └──────────────────────┼──────────────────────┘
                                   │ HTTPS / JWT
                      ┌────────────▼────────────┐
                      │   Spring Boot 3.x API   │
                      │   (单体服务，模块化设计)  │
                      └────────────┬────────────┘
                                   │
                        ┌──────────▼──────────┐
                        │   MySQL 8 + Redis   │
                        │   (Docker Compose)  │
                        └─────────────────────┘
```

---

## 二、整体架构设计

### 2.1 后端分层架构

```
Controller 层    → REST API，@RestController，统一响应封装
  ↓
Security 层      → JWT 过滤器，角色权限（ROLE_INSURED / ROLE_PROVIDER / ROLE_ADMIN_*）
  ↓
Service 层       → 业务逻辑，跨模块协调，HGI 异步计算
  ↓
Repository 层    → Spring Data JPA，软删除过滤
  ↓
Domain 层        → Entity（JPA）/ DTO（MapStruct）/ Event（Spring ApplicationEvent）
  ↓
Infrastructure   → MySQL 8（主存储）/ Redis（缓存+限流）/ OCR 外部服务 / 文件存储
```

### 2.2 角色体系

| 角色代码 | 端 | 说明 |
|---|---|---|
| ROLE_INSURED | 参保人端 | 普通参保人，访问本人及家庭成员档案 |
| ROLE_PROVIDER_DOCTOR | 服务人端 | 家庭医生，可查看签约患者档案、录入随访 |
| ROLE_PROVIDER_CAREGIVER | 服务人端 | 健康照护师，可录入护理服务记录 |
| ROLE_ADMIN_INSURANCE_BUREAU | 管理后台 | 医保局，全局数据看板、政策配置 |
| ROLE_ADMIN_INSURER | 管理后台 | 保险公司，产品管理、理赔管理 |
| ROLE_ADMIN_HOSPITAL | 管理后台 | 医疗机构，挂号/处方审核 |
| ROLE_ADMIN_CARE_AGENCY | 管理后台 | 护理机构，护理计划/长护记录管理 |
| ROLE_SUPER_ADMIN | 管理后台 | 超级管理员，全部权限 |

### 2.3 技术选型

| 组件 | 选型 | 说明 |
|---|---|---|
| 框架 | Spring Boot 3.2.x | 主框架 |
| 构建 | Maven | pom.xml |
| ORM | Spring Data JPA + Hibernate | DDL 由 Flyway 管理 |
| DB 迁移 | Flyway | V{n}__desc.sql 版本化迁移 |
| 认证 | Spring Security + JJWT 0.12.x | 无状态 JWT，HS256 |
| 缓存 | Redis 7.x | 评分缓存、Token 黑名单、限流 |
| 文档 | SpringDoc OpenAPI 3 | /swagger-ui.html |
| 参数校验 | Jakarta Bean Validation | @Valid + GlobalExceptionHandler |
| 对象映射 | MapStruct 1.5.x | Entity ↔ DTO |
| 简化代码 | Lombok | @Data, @Builder 等 |
| JSON 字段 | Jackson + JPA @Converter | MySQL JSON 列双向转换 |
| 文件存储 | 本地文件系统（MVP）→ 可换 OSS | Strategy 接口隔离 |
| 小程序认证 | 微信 code2Session API | 换取 openId → 生成 JWT |
| 本地 DB | Docker Compose | MySQL 8 + Redis 7 |

---

## 三、数据库 Schema（MySQL 8）

### 模块总览

```
users                          # 所有端登录账号（参保人/服务人/管理员统一表）
health_profiles                # 家庭成员健康档案
family_proxy_authorizations    # 家庭代办授权
hgi_scores                     # HGI 评分历史
benefit_rights                 # 权益解锁记录
chronic_diseases               # 慢病列表
vital_measurements             # 体征监测（血压/血糖/视力/身高体重/步数）
health_self_assessments        # 健康自测问卷记录
nursing_plans                  # 长护险护理计划单
medical_visit_records          # 就诊记录（含费用明细）
ltc_service_records            # 长护险服务记录
ltc_monthly_quotas             # 长护险月度配额
physical_exam_reports          # 体检报告（OCR）
health_tasks                   # 任务类型模板
profile_tasks                  # 成员任务实例
achievement_badges             # 成就徽章
appointments                   # 预约挂号
online_prescriptions           # 线上续方
family_doctor_bindings         # 家庭医生签约
insurance_products             # 商业保险产品定义
insurance_purchases            # 用户购保记录
provider_accounts              # 服务人（医生/护理师）账号信息
org_accounts                   # 机构管理后台账号信息
doctor_patient_bindings        # 医生-患者签约关系
notification_settings          # 通知提醒设置
operation_audit_logs           # 操作审计日志
```

---

### Table 1: users — 统一登录账号表
*覆盖三端所有登录用户（参保人/家庭医生/护理师/管理员）*

```sql
CREATE TABLE users (
    id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    open_id         VARCHAR(128) UNIQUE             COMMENT '微信 openId（小程序端）',
    phone           VARCHAR(20)  UNIQUE             COMMENT '手机号（管理后台可用）',
    password_hash   VARCHAR(255)                    COMMENT 'BCrypt（管理后台/服务人端密码登录）',
    user_type       VARCHAR(20) NOT NULL            COMMENT '用户类型: insured/provider/admin',
    role            VARCHAR(50) NOT NULL            COMMENT '角色代码（见角色体系）',
    status          TINYINT NOT NULL DEFAULT 1      COMMENT '1=正常, 0=禁用',
    privacy_agreed  TINYINT NOT NULL DEFAULT 0,
    privacy_agreed_at DATETIME,
    activated_at    DATETIME                        COMMENT '参保人档案激活时间',
    last_login_at   DATETIME,
    created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at      DATETIME,
    INDEX idx_open_id (open_id),
    INDEX idx_phone (phone),
    INDEX idx_user_type_role (user_type, role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='统一登录账号表（三端共用）';
```

---

### Table 2: health_profiles — 家庭成员健康档案
*每位参保家庭成员（含主账户本人）一条记录*

```sql
CREATE TABLE health_profiles (
    id                  BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id             BIGINT UNSIGNED NOT NULL        COMMENT '所属主账户 users.id',
    relation_type       VARCHAR(20) NOT NULL            COMMENT 'self/father/mother/spouse/child',
    name                VARCHAR(50) NOT NULL,
    gender              TINYINT NOT NULL DEFAULT 1      COMMENT '1=男, 2=女',
    birth_date          DATE NOT NULL,
    id_card_hash        VARCHAR(255)                    COMMENT '身份证号哈希（脱敏）',
    insurance_type      VARCHAR(20) NOT NULL            COMMENT '职工医保/居民医保',
    insurance_no        VARCHAR(50)                     COMMENT '医保卡号（脱敏）',
    avatar_url          VARCHAR(512),
    district            VARCHAR(50) DEFAULT '杨浦区'    COMMENT '所属区域（支持多区扩展）',
    disability_level    VARCHAR(10)                     COMMENT 'L1-L6，NULL=未评定',
    has_ltc             TINYINT NOT NULL DEFAULT 0      COMMENT '是否享有长护险',
    has_chronic_special TINYINT NOT NULL DEFAULT 0      COMMENT '是否有门慢特资格',
    family_mutual_auth  TINYINT NOT NULL DEFAULT 0      COMMENT '个账家庭共济已授权',
    is_primary          TINYINT NOT NULL DEFAULT 0      COMMENT '是否主账户本人',
    profile_status      VARCHAR(20) NOT NULL DEFAULT 'active',
    created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at          DATETIME,
    FOREIGN KEY fk_hp_user (user_id) REFERENCES users(id),
    INDEX idx_user_id (user_id),
    INDEX idx_relation (user_id, relation_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='家庭成员健康档案表';
```

---

### Table 3: family_proxy_authorizations — 家庭代办授权

```sql
CREATE TABLE family_proxy_authorizations (
    id                BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    proxy_user_id     BIGINT UNSIGNED NOT NULL     COMMENT '代办人（主账户）',
    target_profile_id BIGINT UNSIGNED NOT NULL     COMMENT '被代办成员档案 ID',
    scope             JSON NOT NULL               COMMENT '["appointment","online_rx","care_confirm","upload_report","vital_record"]',
    granted_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at        DATETIME                    COMMENT 'NULL=长期有效',
    status            TINYINT NOT NULL DEFAULT 1  COMMENT '1=有效, 0=撤销',
    created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (proxy_user_id) REFERENCES users(id),
    FOREIGN KEY (target_profile_id) REFERENCES health_profiles(id),
    UNIQUE KEY uk_proxy_target (proxy_user_id, target_profile_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='家庭代办授权表';
```

---

### Table 4: hgi_scores — HGI 评分历史

```sql
CREATE TABLE hgi_scores (
    id                       BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    profile_id               BIGINT UNSIGNED NOT NULL,
    h_score                  DECIMAL(5,2) NOT NULL       COMMENT '健康分 0-100',
    p_score                  DECIMAL(5,2) NOT NULL       COMMENT '保障分 0-100',
    total_score              DECIMAL(5,2) NOT NULL       COMMENT 'H×0.6 + P×0.4',
    score_label              VARCHAR(20) NOT NULL        COMMENT '健康活力/一般/亚健康/高风险',
    dim_disease_burden       DECIMAL(5,2)               COMMENT '疾病负担可控度',
    dim_stability            DECIMAL(5,2)               COMMENT '近期状态稳定度',
    dim_medication_adherence DECIMAL(5,2)               COMMENT '用药依从达标度',
    dim_followup_completion  DECIMAL(5,2)               COMMENT '随访检查完成度',
    dim_active_management    DECIMAL(5,2)               COMMENT '主动管理与预防完成度',
    p_oop_last6m             DECIMAL(10,2)              COMMENT '近6个月个人自付总额',
    p_risk_level             VARCHAR(10)                COMMENT '高/中/低',
    p_drug_gap               VARCHAR(20)                COMMENT '创新药缺口状态',
    p_risk_desc              VARCHAR(200),
    calc_trigger             VARCHAR(50)                COMMENT '触发来源: task_complete/vital_record/report_upload/manual',
    calc_version             VARCHAR(20) NOT NULL DEFAULT 'v1',
    is_latest                TINYINT NOT NULL DEFAULT 1 COMMENT '是否最新评分',
    version                  INT NOT NULL DEFAULT 0     COMMENT '乐观锁',
    created_at               DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (profile_id) REFERENCES health_profiles(id),
    INDEX idx_profile_latest (profile_id, is_latest),
    INDEX idx_profile_created (profile_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='HGI 评分历史表';
```

---

### Table 5: benefit_rights — 权益解锁记录

```sql
CREATE TABLE benefit_rights (
    id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    profile_id   BIGINT UNSIGNED NOT NULL,
    right_code   VARCHAR(50) NOT NULL   COMMENT 'bp_test_gift/lecture_priority/pharmacist_consult/exam_discount',
    right_name   VARCHAR(100) NOT NULL,
    unlock_score DECIMAL(5,2) NOT NULL,
    status       VARCHAR(20) NOT NULL DEFAULT 'locked' COMMENT 'locked/unlocked/used/expired',
    unlocked_at  DATETIME,
    expires_at   DATETIME,
    used_at      DATETIME,
    created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (profile_id) REFERENCES health_profiles(id),
    INDEX idx_profile_status (profile_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='HGI 权益解锁记录表';
```

---

### Table 6: chronic_diseases — 慢病列表

```sql
CREATE TABLE chronic_diseases (
    id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    profile_id    BIGINT UNSIGNED NOT NULL,
    body_system   VARCHAR(50) NOT NULL   COMMENT '心血管/内分泌/神经系统/感觉器官/生殖系统/消化系统/泌尿系统/运动骨骼',
    disease_name  VARCHAR(100) NOT NULL,
    icd_code      VARCHAR(20),
    diagnosis_date DATE,
    severity      VARCHAR(20)            COMMENT 'mild/moderate/severe',
    details       TEXT,
    status        VARCHAR(20) NOT NULL DEFAULT 'active' COMMENT 'active/resolved',
    created_by_user_id BIGINT UNSIGNED  COMMENT '录入人（医生/护理师/参保人）',
    source        VARCHAR(20) NOT NULL DEFAULT 'provider' COMMENT 'provider=医生录入/insured=自填/import=数据导入',
    created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at    DATETIME,
    FOREIGN KEY (profile_id) REFERENCES health_profiles(id),
    INDEX idx_profile_system (profile_id, body_system)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='慢病管理表';
```

---

### Table 7: vital_measurements — 体征监测记录

```sql
CREATE TABLE vital_measurements (
    id                BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    profile_id        BIGINT UNSIGNED NOT NULL,
    metric_type       VARCHAR(30) NOT NULL  COMMENT 'blood_pressure/blood_glucose/vision/height_weight/steps',
    measured_at       DATETIME NOT NULL,
    -- 血压
    systolic          INT          COMMENT '收缩压 mmHg',
    diastolic         INT          COMMENT '舒张压 mmHg',
    -- 血糖
    glucose_value     DECIMAL(5,2) COMMENT 'mmol/L',
    glucose_timing    VARCHAR(20)  COMMENT '空腹/餐后2h/随机',
    -- 视力
    vision_left       DECIMAL(3,1),
    vision_right      DECIMAL(3,1),
    refraction_left   DECIMAL(4,2),
    refraction_right  DECIMAL(4,2),
    -- 身高体重
    height_cm         DECIMAL(5,1),
    weight_kg         DECIMAL(5,2),
    bmi               DECIMAL(4,2),
    cdc_percentile    VARCHAR(20)  COMMENT 'CDC百分位（儿童）',
    -- 步数
    step_count        INT,
    -- 通用
    data_source       VARCHAR(50) NOT NULL  COMMENT 'pharmacy/self_test/school_exam/optometry/wechat_sport/provider',
    recorded_by_user_id BIGINT UNSIGNED     COMMENT '录入人（含服务人代录）',
    is_proxy_entry    TINYINT NOT NULL DEFAULT 0,
    notes             VARCHAR(500),
    created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (profile_id) REFERENCES health_profiles(id),
    INDEX idx_profile_type_time (profile_id, metric_type, measured_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='体征监测记录表';
```

---

### Table 8: health_self_assessments — 健康自测问卷

```sql
CREATE TABLE health_self_assessments (
    id                   BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    profile_id           BIGINT UNSIGNED NOT NULL,
    questionnaire_code   VARCHAR(50) NOT NULL  COMMENT 'cardiovascular_risk/ad8_cognitive/fall_risk/womens_health/myopia_prevention/child_growth...',
    questionnaire_name   VARCHAR(100) NOT NULL,
    answers              JSON NOT NULL,
    result_score         DECIMAL(5,2),
    result_label         VARCHAR(100),
    result_detail        TEXT,
    completed_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (profile_id) REFERENCES health_profiles(id),
    INDEX idx_profile_code (profile_id, questionnaire_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='健康自测问卷记录表';
```

---

### Table 9: nursing_plans — 护理计划单（长护险用户）

```sql
CREATE TABLE nursing_plans (
    id                  BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    profile_id          BIGINT UNSIGNED NOT NULL,
    care_agency_id      BIGINT UNSIGNED         COMMENT '护理机构账号 org_accounts.id',
    doctor_user_id      BIGINT UNSIGNED         COMMENT '主治家庭医生 users.id',
    plan_version        VARCHAR(20) NOT NULL DEFAULT 'v1',
    disability_level    VARCHAR(10) NOT NULL    COMMENT 'L5/L6',
    main_issues         JSON NOT NULL           COMMENT '["长期卧床","意识障碍",...]',
    weekly_freq         INT NOT NULL            COMMENT '每周服务次数',
    session_minutes     INT NOT NULL DEFAULT 60,
    service_items       JSON NOT NULL           COMMENT '[{code, name, executor, required}]',
    monthly_plan_count  INT,
    monthly_actual_count INT,
    agency_signer       VARCHAR(50),
    family_signer       VARCHAR(50),
    signed_at           DATETIME,
    effective_date      DATE NOT NULL,
    expiry_date         DATE,
    status              VARCHAR(20) NOT NULL DEFAULT 'active',
    created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (profile_id) REFERENCES health_profiles(id),
    INDEX idx_profile_status (profile_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='长护险居家护理计划表';
```

---

### Table 10: medical_visit_records — 就诊记录

```sql
CREATE TABLE medical_visit_records (
    id             BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    profile_id     BIGINT UNSIGNED NOT NULL,
    hospital_id    BIGINT UNSIGNED             COMMENT '医疗机构账号 org_accounts.id',
    visit_date     DATE NOT NULL,
    visit_type     VARCHAR(20) NOT NULL        COMMENT 'outpatient/inpatient/chronic_special/pharmacy',
    hospital_name  VARCHAR(100),
    department     VARCHAR(50),
    title          VARCHAR(200) NOT NULL,
    description    TEXT,
    cost_category  VARCHAR(50)                 COMMENT '门慢特结算/门诊统筹/个账支付/现金支付/住院结算',
    total_amount   DECIMAL(10,2) NOT NULL DEFAULT 0,
    pool_amount    DECIMAL(10,2) NOT NULL DEFAULT 0  COMMENT '统筹支付',
    account_amount DECIMAL(10,2) NOT NULL DEFAULT 0  COMMENT '个人账户支付',
    cash_amount    DECIMAL(10,2) NOT NULL DEFAULT 0  COMMENT '现金支付',
    data_source    VARCHAR(30) NOT NULL DEFAULT 'insurance_platform',
    external_ref   VARCHAR(100),
    created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at     DATETIME,
    FOREIGN KEY (profile_id) REFERENCES health_profiles(id),
    INDEX idx_profile_date (profile_id, visit_date),
    INDEX idx_visit_type (profile_id, visit_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='就诊记录与费用明细表';
```

---

### Table 11: ltc_service_records — 长护服务记录

```sql
CREATE TABLE ltc_service_records (
    id                    BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    profile_id            BIGINT UNSIGNED NOT NULL,
    care_agency_id        BIGINT UNSIGNED         COMMENT '护理机构',
    service_date          DATE NOT NULL,
    service_time_start    TIME,
    service_time_end      TIME,
    service_type          VARCHAR(50) NOT NULL    COMMENT '上门助浴/居家压疮预防护理/肢体被动锻炼/日常生活照护',
    worker_name           VARCHAR(50),
    worker_user_id        BIGINT UNSIGNED         COMMENT '护理师 users.id（服务人端）',
    fund_amount           DECIMAL(10,2) NOT NULL  COMMENT '基金支付（90%）',
    self_pay_amount       DECIMAL(10,2) NOT NULL  COMMENT '个人自付（10%）',
    status                VARCHAR(20) NOT NULL DEFAULT 'pending' COMMENT 'pending/confirmed/abnormal',
    confirm_at            DATETIME,
    confirmed_by_user_id  BIGINT UNSIGNED         COMMENT '确认人（代办主账户）',
    abnormal_note         VARCHAR(500),
    created_at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (profile_id) REFERENCES health_profiles(id),
    FOREIGN KEY (worker_user_id) REFERENCES users(id),
    INDEX idx_profile_date (profile_id, service_date),
    INDEX idx_status (profile_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='长护险服务记录确认表';
```

---

### Table 12: ltc_monthly_quotas — 长护险月度配额

```sql
CREATE TABLE ltc_monthly_quotas (
    id                BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    profile_id        BIGINT UNSIGNED NOT NULL,
    year_month        CHAR(7) NOT NULL            COMMENT 'YYYY-MM',
    entitled_sessions INT NOT NULL DEFAULT 0,
    used_sessions     INT NOT NULL DEFAULT 0,
    total_budget      DECIMAL(10,2) NOT NULL DEFAULT 0,
    used_amount       DECIMAL(10,2) NOT NULL DEFAULT 0,
    self_pay_amount   DECIMAL(10,2) NOT NULL DEFAULT 0,
    created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (profile_id) REFERENCES health_profiles(id),
    UNIQUE KEY uk_profile_month (profile_id, year_month)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='长护险月度配额跟踪表';
```

---

### Table 13: physical_exam_reports — 体检报告

```sql
CREATE TABLE physical_exam_reports (
    id                    BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    profile_id            BIGINT UNSIGNED NOT NULL,
    exam_date             DATE,
    source                VARCHAR(30) NOT NULL   COMMENT 'personal_upload/community_exam/school_exam',
    source_label          VARCHAR(50) NOT NULL,
    original_file_url     VARCHAR(512),
    file_type             VARCHAR(10)            COMMENT 'jpg/png/pdf',
    ocr_status            VARCHAR(20) NOT NULL DEFAULT 'pending' COMMENT 'pending/processing/completed/failed',
    ocr_result            JSON                   COMMENT '{indicators:[{name,value,unit,normalRange,isAbnormal}]}',
    summary               VARCHAR(500),
    abnormal_count        INT NOT NULL DEFAULT 0,
    reviewed              TINYINT NOT NULL DEFAULT 0,
    uploaded_by_user_id   BIGINT UNSIGNED,
    uploaded_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at            DATETIME,
    FOREIGN KEY (profile_id) REFERENCES health_profiles(id),
    INDEX idx_ocr_status (ocr_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='体检报告上传与 OCR 解析表';
```

---

### Table 14: health_tasks — 任务类型模板

```sql
CREATE TABLE health_tasks (
    id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    task_code       VARCHAR(50) UNIQUE NOT NULL  COMMENT '唯一任务代码',
    task_name       VARCHAR(100) NOT NULL,
    task_desc       VARCHAR(500),
    task_category   VARCHAR(30) NOT NULL         COMMENT 'vital_monitor/followup/upload/care/exercise/screening',
    target_audience JSON                         COMMENT '适用人群条件，NULL=全部',
    hgi_score_gain  DECIMAL(4,2) NOT NULL DEFAULT 0,
    priority_level  VARCHAR(10) NOT NULL DEFAULT 'normal' COMMENT 'high/normal',
    action_type     VARCHAR(30)                  COMMENT 'record_bp/upload_report/appointment/care_confirm/step_sync',
    assignable_by   VARCHAR(20) NOT NULL DEFAULT 'system' COMMENT 'system/provider（医生可手动派发的任务）',
    is_active       TINYINT NOT NULL DEFAULT 1,
    created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='健康任务类型定义表';
```

---

### Table 15: profile_tasks — 成员任务实例

```sql
CREATE TABLE profile_tasks (
    id                    BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    profile_id            BIGINT UNSIGNED NOT NULL,
    task_id               BIGINT UNSIGNED NOT NULL,
    assigned_by_user_id   BIGINT UNSIGNED        COMMENT '派发人（NULL=系统自动，非空=医生/护理师手动派发）',
    assign_source         VARCHAR(20) NOT NULL DEFAULT 'system' COMMENT 'system/provider',
    status                VARCHAR(20) NOT NULL DEFAULT 'pending' COMMENT 'pending/in_progress/completed/expired/skipped',
    assigned_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    due_at                DATETIME,
    completed_at          DATETIME,
    completed_by_user_id  BIGINT UNSIGNED        COMMENT '完成人（可为代办人）',
    score_gained          DECIMAL(4,2),
    linked_entity_type    VARCHAR(30)            COMMENT 'vital_measurement/ltc_service_record/exam_report/appointment',
    linked_entity_id      BIGINT UNSIGNED,
    provider_note         VARCHAR(500)           COMMENT '服务人备注（医生/护理师添加）',
    created_at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (profile_id) REFERENCES health_profiles(id),
    FOREIGN KEY (task_id) REFERENCES health_tasks(id),
    INDEX idx_profile_status (profile_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='成员任务实例与完成状态表';
```

---

### Table 16: achievement_badges — 成就徽章

```sql
CREATE TABLE achievement_badges (
    id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    profile_id  BIGINT UNSIGNED NOT NULL,
    badge_code  VARCHAR(50) NOT NULL,
    badge_name  VARCHAR(100) NOT NULL,
    earned_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (profile_id) REFERENCES health_profiles(id),
    UNIQUE KEY uk_profile_badge (profile_id, badge_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='成就徽章表';
```

---

### Table 17: appointments — 预约挂号

```sql
CREATE TABLE appointments (
    id                BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    profile_id        BIGINT UNSIGNED NOT NULL,
    hospital_id       BIGINT UNSIGNED           COMMENT '医疗机构 org_accounts.id',
    booked_by_user_id BIGINT UNSIGNED NOT NULL,
    is_proxy_booking  TINYINT NOT NULL DEFAULT 0,
    hospital_code     VARCHAR(50) NOT NULL,
    hospital_name     VARCHAR(100) NOT NULL,
    department        VARCHAR(50) NOT NULL,
    appointment_time  DATETIME NOT NULL,
    appointment_no    VARCHAR(50) UNIQUE,
    status            VARCHAR(20) NOT NULL DEFAULT 'confirmed' COMMENT 'confirmed/cancelled/completed/no_show',
    cancel_reason     VARCHAR(200),
    external_ref      VARCHAR(100),
    created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (profile_id) REFERENCES health_profiles(id),
    INDEX idx_profile_time (profile_id, appointment_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='预约挂号记录表';
```

---

### Table 18: online_prescriptions — 线上续方

```sql
CREATE TABLE online_prescriptions (
    id                    BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    profile_id            BIGINT UNSIGNED NOT NULL,
    hospital_id           BIGINT UNSIGNED         COMMENT '开方医疗机构',
    requested_by_user_id  BIGINT UNSIGNED NOT NULL,
    is_proxy_request      TINYINT NOT NULL DEFAULT 0,
    payment_mode          VARCHAR(20) NOT NULL    COMMENT 'self_pay/personal_account/pool_insurance',
    estimated_amount      DECIMAL(10,2),
    actual_amount         DECIMAL(10,2),
    status                VARCHAR(20) NOT NULL DEFAULT 'pending' COMMENT 'pending/approved/dispensed/cancelled',
    doctor_review_note    VARCHAR(500),
    prescription_no       VARCHAR(50) UNIQUE,
    dispensed_at          DATETIME,
    created_at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (profile_id) REFERENCES health_profiles(id),
    INDEX idx_profile_status (profile_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='线上续方申请记录表';
```

---

### Table 19: family_doctor_bindings — 家庭医生签约

```sql
CREATE TABLE family_doctor_bindings (
    id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    profile_id   BIGINT UNSIGNED NOT NULL,
    doctor_user_id BIGINT UNSIGNED NOT NULL    COMMENT '家庭医生 users.id（ROLE_PROVIDER_DOCTOR）',
    care_center  VARCHAR(100),
    team_members JSON                          COMMENT '[{role, name, title}]',
    signed_at    DATE,
    status       VARCHAR(20) NOT NULL DEFAULT 'active' COMMENT 'active/expired/unsigned',
    created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (profile_id) REFERENCES health_profiles(id),
    FOREIGN KEY (doctor_user_id) REFERENCES users(id),
    UNIQUE KEY uk_profile (profile_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='家庭医生签约绑定表';
```

---

### Table 20: insurance_products — 商业保险产品定义

```sql
CREATE TABLE insurance_products (
    id                 BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    insurer_org_id     BIGINT UNSIGNED          COMMENT '所属保险公司 org_accounts.id',
    product_code       VARCHAR(50) UNIQUE NOT NULL,
    product_name       VARCHAR(100) NOT NULL,
    product_type       VARCHAR(30) NOT NULL     COMMENT 'ltc_supplement/chronic_disease/children',
    underwriter        VARCHAR(100),
    target_audience    JSON NOT NULL,
    description        TEXT,
    coverage_items     JSON,
    price_range        VARCHAR(100),
    eligibility_rules  JSON,
    is_active          TINYINT NOT NULL DEFAULT 1,
    sort_order         INT NOT NULL DEFAULT 0,
    created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='商业保险产品定义表';
```

---

### Table 21: insurance_purchases — 用户购保记录

```sql
CREATE TABLE insurance_purchases (
    id                  BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    profile_id          BIGINT UNSIGNED NOT NULL,
    product_id          BIGINT UNSIGNED NOT NULL,
    tier                VARCHAR(20)              COMMENT 'basic/upgrade/luxury（长护服务包）',
    policy_no           VARCHAR(100),
    status              VARCHAR(20) NOT NULL DEFAULT 'active' COMMENT 'active/expired/cancelled',
    coverage_start      DATE NOT NULL,
    coverage_end        DATE NOT NULL,
    premium_amount      DECIMAL(10,2),
    claimed_amount      DECIMAL(10,2) NOT NULL DEFAULT 0,
    remaining_amount    DECIMAL(10,2),
    claim_documents     JSON,
    annual_achievement  JSON                     COMMENT '年度成就进度（季度）',
    created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (profile_id) REFERENCES health_profiles(id),
    FOREIGN KEY (product_id) REFERENCES insurance_products(id),
    INDEX idx_profile_status (profile_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户商业保险购买与管理记录表';
```

---

### Table 22: provider_accounts — 服务人账号信息（医生/护理师）

```sql
CREATE TABLE provider_accounts (
    id               BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id          BIGINT UNSIGNED NOT NULL UNIQUE  COMMENT '关联 users.id',
    provider_type    VARCHAR(20) NOT NULL             COMMENT 'doctor/caregiver',
    real_name        VARCHAR(50) NOT NULL,
    credential_no    VARCHAR(50)                      COMMENT '执业证号（脱敏）',
    org_id           BIGINT UNSIGNED                  COMMENT '所属机构 org_accounts.id',
    department       VARCHAR(50),
    title            VARCHAR(50)                      COMMENT '职称',
    specialty        VARCHAR(100)                     COMMENT '专业方向',
    is_verified      TINYINT NOT NULL DEFAULT 0       COMMENT '资质是否已审核',
    verified_at      DATETIME,
    verified_by      BIGINT UNSIGNED,
    created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    INDEX idx_provider_type (provider_type, is_verified)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='服务人（医生/护理师）账号信息表';
```

---

### Table 23: org_accounts — 机构账号信息

```sql
CREATE TABLE org_accounts (
    id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id       BIGINT UNSIGNED NOT NULL UNIQUE   COMMENT '关联 users.id（管理后台登录账号）',
    org_type      VARCHAR(30) NOT NULL              COMMENT 'insurance_bureau/insurer/hospital/care_agency',
    org_name      VARCHAR(100) NOT NULL,
    org_code      VARCHAR(50)  UNIQUE               COMMENT '机构代码',
    district      VARCHAR(50)                       COMMENT '所属区域',
    contact_name  VARCHAR(50),
    contact_phone VARCHAR(20),
    address       VARCHAR(200),
    is_active     TINYINT NOT NULL DEFAULT 1,
    created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    INDEX idx_org_type (org_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='机构管理后台账号信息表';
```

---

### Table 24: notification_settings — 通知提醒设置

```sql
CREATE TABLE notification_settings (
    id                           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id                      BIGINT UNSIGNED NOT NULL UNIQUE,
    bp_reminder_enabled          TINYINT NOT NULL DEFAULT 1,
    bp_reminder_days             INT NOT NULL DEFAULT 7,
    glucose_reminder_enabled     TINYINT NOT NULL DEFAULT 1,
    glucose_reminder_days        INT NOT NULL DEFAULT 7,
    followup_reminder_enabled    TINYINT NOT NULL DEFAULT 1,
    ltc_confirm_reminder_enabled TINYINT NOT NULL DEFAULT 1,
    task_push_enabled            TINYINT NOT NULL DEFAULT 1,
    created_at                   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at                   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户通知提醒设置表';
```

---

### Table 25: operation_audit_logs — 操作审计日志

```sql
CREATE TABLE operation_audit_logs (
    id                 BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    operator_user_id   BIGINT UNSIGNED NOT NULL,
    target_profile_id  BIGINT UNSIGNED,
    operation_type     VARCHAR(50) NOT NULL  COMMENT '操作类型',
    entity_type        VARCHAR(50),
    entity_id          BIGINT UNSIGNED,
    is_proxy           TINYINT NOT NULL DEFAULT 0,
    request_summary    TEXT                  COMMENT '请求摘要（脱敏）',
    ip_address         VARCHAR(50),
    created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_operator (operator_user_id, created_at),
    INDEX idx_target (target_profile_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='操作审计日志表';
```

---

## 四、API 设计（RESTful，统一前缀 /api/v1）

### 4.1 通用约定

```
认证：所有接口（除登录/激活）均需 Header: Authorization: Bearer {JWT}
响应格式：{ "code": 200, "msg": "success", "data": {...} }
错误码：400 参数错误 / 401 未认证 / 403 无权限 / 404 不存在 / 500 服务器错误
分页：?page=0&size=20，响应 { content:[], totalElements, totalPages }
```

---

### 4.2 Auth API（三端共用）

| 方法 | 路径 | 说明 | 认证 |
|---|---|---|---|
| POST | /auth/login/wechat | 微信小程序登录（code换openId→JWT） | 无 |
| POST | /auth/login/password | 密码登录（服务人端/管理后台） | 无 |
| POST | /auth/refresh | 刷新 AccessToken | 无 |
| POST | /auth/activate | 参保人激活档案（同意隐私政策） | JWT |
| POST | /auth/logout | 退出（Redis吊销RefreshToken） | JWT |

---

### 4.3 参保人端 API

#### 用户与家庭
| 方法 | 路径 | 说明 |
|---|---|---|
| GET | /users/me | 当前账户 + 全部家庭成员档案列表 |
| POST | /users/profiles | 添加家庭成员（最多5人） |
| GET | /users/profiles/{profileId} | 成员档案详情 |
| PUT | /users/profiles/{profileId} | 更新成员信息 |
| GET | /users/proxy-authorizations | 代办授权列表 |
| PUT | /users/proxy-authorizations/{targetProfileId} | 更新代办权限范围 |

#### HGI 评分
| 方法 | 路径 | 说明 |
|---|---|---|
| GET | /hgi/{profileId}/current | 最新HGI评分（含五维雷达） |
| GET | /hgi/{profileId}/history | HGI历史趋势 |
| GET | /hgi/{profileId}/rights | 权益中心（解锁状态+下一目标） |
| POST | /hgi/{profileId}/rights/{rightCode}/redeem | 兑换权益 |

#### 健康管理
| 方法 | 路径 | 说明 |
|---|---|---|
| GET | /health/{profileId}/diseases | 慢病列表 + 人体系统分布 |
| GET | /health/{profileId}/vitals | 体征概览 + 预警 |
| GET | /health/{profileId}/vitals/{metricType} | 指定指标历史+趋势图数据 |
| POST | /health/{profileId}/vitals | 录入体征测量 |
| GET | /health/{profileId}/self-assessments/available | 推荐问卷列表 |
| POST | /health/{profileId}/self-assessments | 提交自测结果 |
| GET | /health/{profileId}/nursing-plan | 护理计划单（长护用户） |

#### 记录
| 方法 | 路径 | 说明 |
|---|---|---|
| GET | /records/{profileId}/medical | 就诊记录时间线 + 费用汇总 |
| GET | /records/{profileId}/medical/{recordId} | 就诊记录详情 |
| GET | /records/{profileId}/ltc | 长护服务记录 + 月度配额 |
| GET | /records/{profileId}/exams | 体检报告列表 |
| POST | /records/{profileId}/exams/upload | 上传体检报告（multipart） |
| GET | /records/{profileId}/exams/{examId}/ocr-status | 轮询OCR状态 |

#### 任务
| 方法 | 路径 | 说明 |
|---|---|---|
| GET | /tasks/{profileId} | 任务列表（含首页优先任务3条） |
| POST | /tasks/{profileId}/{taskInstanceId}/complete | 完成任务→触发HGI重算 |

#### 预约与续方
| 方法 | 路径 | 说明 |
|---|---|---|
| GET | /appointments/hospitals | 可预约医院+科室列表 |
| GET | /appointments/slots | 可用时间段 |
| POST | /appointments | 创建预约（支持代办） |
| GET | /appointments/{profileId} | 我的预约列表 |
| PUT | /appointments/{appointmentId}/cancel | 取消预约 |
| POST | /prescriptions | 发起线上续方 |
| GET | /prescriptions/{profileId} | 续方记录 |

#### 长护服务确认
| 方法 | 路径 | 说明 |
|---|---|---|
| GET | /care/{profileId}/pending | 待确认服务列表 |
| POST | /care/{profileId}/services/{serviceId}/confirm | 确认服务完成 |
| POST | /care/{profileId}/services/{serviceId}/flag-abnormal | 标记异常 |

#### 保险与政策
| 方法 | 路径 | 说明 |
|---|---|---|
| GET | /insurance/{profileId}/recommendations | 个性化保险推荐 |
| GET | /insurance/products/{productCode} | 产品详情 |
| GET | /insurance/{profileId}/purchases | 已购保险管理看板 |
| POST | /insurance/{profileId}/purchases | 记录购保（外部H5回调） |
| GET | /guarantee/{profileId} | 保障分详情+费用覆盖结构图数据 |
| GET | /policy/{profileId} | 医保政策解读（按医保类型/资格） |
| GET | /family-doctor/{profileId} | 家庭医生签约状态 |

---

### 4.4 服务人端 API（前缀 /provider）

| 方法 | 路径 | 说明 | 权限 |
|---|---|---|---|
| GET | /provider/patients | 我的签约患者列表（含HGI摘要） | DOCTOR/CAREGIVER |
| GET | /provider/patients/{profileId} | 患者档案详情（只读） | DOCTOR/CAREGIVER |
| GET | /provider/patients/{profileId}/tasks | 患者任务列表 | DOCTOR/CAREGIVER |
| POST | /provider/patients/{profileId}/tasks | 手动派发任务给患者 | DOCTOR/CAREGIVER |
| PUT | /provider/tasks/{taskInstanceId}/note | 给任务添加备注 | DOCTOR/CAREGIVER |
| POST | /provider/patients/{profileId}/vitals | 代录患者体征（data_source=provider） | DOCTOR/CAREGIVER |
| POST | /provider/patients/{profileId}/diseases | 录入患者慢病 | DOCTOR |
| PUT | /provider/patients/{profileId}/diseases/{id} | 更新慢病信息 | DOCTOR |
| GET | /provider/patients/{profileId}/nursing-plan | 查看护理计划 | CAREGIVER |
| PUT | /provider/patients/{profileId}/nursing-plan | 更新护理计划 | CAREGIVER |
| POST | /provider/ltc-services | 新增长护服务记录（护理师完成服务后录入） | CAREGIVER |
| GET | /provider/ltc-services/pending | 待确认的长护服务（护理机构视角） | CAREGIVER |
| GET | /provider/workload | 工作量统计（今日服务数/待随访数） | DOCTOR/CAREGIVER |

---

### 4.5 管理后台 API（前缀 /admin）

#### 用户与档案管理（医保局/超级管理员）
| 方法 | 路径 | 说明 |
|---|---|---|
| GET | /admin/users | 用户列表（分页/搜索/筛选） |
| GET | /admin/users/{userId} | 用户详情 |
| PUT | /admin/users/{userId}/status | 启用/禁用账户 |
| GET | /admin/profiles | 健康档案列表 |
| GET | /admin/profiles/{profileId} | 档案详情（管理视角） |

#### 机构与服务人管理（医保局/超级管理员）
| 方法 | 路径 | 说明 |
|---|---|---|
| GET | /admin/orgs | 机构列表 |
| POST | /admin/orgs | 创建机构账号 |
| PUT | /admin/orgs/{orgId} | 更新机构信息 |
| GET | /admin/providers | 服务人列表（含待审核） |
| PUT | /admin/providers/{providerId}/verify | 审核服务人资质 |

#### 长护险管理（护理机构/医保局）
| 方法 | 路径 | 说明 |
|---|---|---|
| GET | /admin/ltc/service-records | 长护服务记录列表（机构视角） |
| GET | /admin/ltc/quotas | 配额使用汇总（月度） |
| PUT | /admin/ltc/service-records/{id}/approve | 审核服务记录 |

#### 保险产品管理（保险公司/超级管理员）
| 方法 | 路径 | 说明 |
|---|---|---|
| GET | /admin/insurance/products | 产品列表 |
| POST | /admin/insurance/products | 新建产品 |
| PUT | /admin/insurance/products/{id} | 更新产品信息/上下架 |
| GET | /admin/insurance/purchases | 购保记录列表 |
| PUT | /admin/insurance/claims/{purchaseId} | 更新理赔金额/状态 |

#### 数据看板（各机构）
| 方法 | 路径 | 说明 | 权限 |
|---|---|---|---|
| GET | /admin/dashboard/hgi-distribution | HGI分布统计图 | 医保局/超管 |
| GET | /admin/dashboard/task-completion | 任务完成率统计 | 医保局/超管 |
| GET | /admin/dashboard/ltc-usage | 长护险使用情况汇总 | 护理机构/医保局 |
| GET | /admin/dashboard/insurance-sales | 商保销售转化数据 | 保险公司 |
| GET | /admin/dashboard/appointment-stats | 预约挂号统计 | 医疗机构 |

#### 处方审核（医疗机构）
| 方法 | 路径 | 说明 |
|---|---|---|
| GET | /admin/prescriptions/pending | 待审核续方列表 |
| PUT | /admin/prescriptions/{id}/approve | 审核通过 |
| PUT | /admin/prescriptions/{id}/reject | 拒绝（附原因） |

---

## 五、Spring Boot 项目结构（Maven）

```
hgi-backend/
├── pom.xml
└── src/
    ├── main/
    │   ├── java/com/hgi/healtharchive/
    │   │   ├── HgiApplication.java
    │   │   │
    │   │   ├── config/
    │   │   │   ├── SecurityConfig.java          # 三端路由权限配置
    │   │   │   ├── JwtConfig.java
    │   │   │   ├── AsyncConfig.java             # HGI异步计算线程池
    │   │   │   ├── OpenApiConfig.java           # SpringDoc + JWT Bearer Scheme
    │   │   │   ├── CorsConfig.java
    │   │   │   └── FileStorageConfig.java
    │   │   │
    │   │   ├── common/
    │   │   │   ├── response/ApiResponse.java    # {code, msg, data}
    │   │   │   ├── response/PageResponse.java
    │   │   │   ├── exception/GlobalExceptionHandler.java
    │   │   │   ├── exception/BusinessException.java
    │   │   │   ├── exception/ErrorCode.java     # 业务错误码枚举
    │   │   │   ├── security/JwtTokenProvider.java
    │   │   │   ├── security/JwtAuthFilter.java
    │   │   │   ├── security/UserPrincipal.java
    │   │   │   ├── security/ProfileAccessGuard.java  # 参保人代办权限检查
    │   │   │   ├── security/ProviderPatientGuard.java # 服务人-患者绑定检查
    │   │   │   ├── audit/AuditAspect.java       # AOP审计日志
    │   │   │   └── util/DesensitizeUtils.java
    │   │   │
    │   │   ├── domain/
    │   │   │   ├── auth/
    │   │   │   │   ├── entity/User.java
    │   │   │   │   ├── dto/{LoginRequest, TokenResponse, WechatLoginRequest}.java
    │   │   │   │   ├── repository/UserRepository.java
    │   │   │   │   ├── service/AuthService.java
    │   │   │   │   └── controller/AuthController.java
    │   │   │   │
    │   │   │   ├── user/
    │   │   │   │   ├── entity/{HealthProfile, FamilyProxyAuthorization}.java
    │   │   │   │   ├── dto/...
    │   │   │   │   ├── repository/{HealthProfileRepository, FamilyProxyRepository}.java
    │   │   │   │   ├── service/UserService.java
    │   │   │   │   └── controller/UserController.java
    │   │   │   │
    │   │   │   ├── hgi/
    │   │   │   │   ├── entity/{HgiScore, BenefitRight}.java
    │   │   │   │   ├── calculator/HgiCalculator.java     # 主入口
    │   │   │   │   ├── calculator/HScoreCalculator.java  # 五维健康分
    │   │   │   │   ├── calculator/PScoreCalculator.java  # 保障分
    │   │   │   │   ├── event/{HgiRecalculateEvent, HgiRecalculateListener}.java
    │   │   │   │   ├── repository/...
    │   │   │   │   ├── service/HgiService.java
    │   │   │   │   └── controller/HgiController.java
    │   │   │   │
    │   │   │   ├── health/
    │   │   │   │   ├── entity/{ChronicDisease, VitalMeasurement, HealthSelfAssessment, NursingPlan}.java
    │   │   │   │   ├── dto/...
    │   │   │   │   ├── repository/...
    │   │   │   │   ├── service/HealthService.java
    │   │   │   │   └── controller/HealthController.java
    │   │   │   │
    │   │   │   ├── record/
    │   │   │   │   ├── entity/{MedicalVisitRecord, LtcServiceRecord, LtcMonthlyQuota, PhysicalExamReport}.java
    │   │   │   │   ├── dto/...
    │   │   │   │   ├── repository/...
    │   │   │   │   ├── service/RecordService.java
    │   │   │   │   └── controller/RecordController.java
    │   │   │   │
    │   │   │   ├── task/
    │   │   │   │   ├── entity/{HealthTask, ProfileTask, AchievementBadge}.java
    │   │   │   │   ├── dto/...
    │   │   │   │   ├── repository/...
    │   │   │   │   ├── service/TaskService.java
    │   │   │   │   └── controller/TaskController.java
    │   │   │   │
    │   │   │   ├── appointment/
    │   │   │   │   ├── entity/Appointment.java
    │   │   │   │   └── .../AppointmentController.java
    │   │   │   │
    │   │   │   ├── prescription/
    │   │   │   │   ├── entity/OnlinePrescription.java
    │   │   │   │   └── .../PrescriptionController.java
    │   │   │   │
    │   │   │   ├── insurance/
    │   │   │   │   ├── entity/{InsuranceProduct, InsurancePurchase}.java
    │   │   │   │   ├── recommendation/InsuranceRecommendationEngine.java
    │   │   │   │   └── .../InsuranceController.java
    │   │   │   │
    │   │   │   ├── provider/                    # 服务人端专属模块
    │   │   │   │   ├── entity/{ProviderAccount, DoctorPatientBinding}.java
    │   │   │   │   ├── dto/...
    │   │   │   │   ├── repository/...
    │   │   │   │   ├── service/ProviderService.java
    │   │   │   │   └── controller/ProviderController.java
    │   │   │   │
    │   │   │   └── admin/                       # 管理后台专属模块
    │   │   │       ├── entity/OrgAccount.java
    │   │   │       ├── dto/...
    │   │   │       ├── dashboard/DashboardService.java
    │   │   │       └── controller/
    │   │   │           ├── AdminUserController.java
    │   │   │           ├── AdminOrgController.java
    │   │   │           ├── AdminLtcController.java
    │   │   │           ├── AdminInsuranceController.java
    │   │   │           ├── AdminPrescriptionController.java
    │   │   │           └── AdminDashboardController.java
    │   │   │
    │   │   └── integration/
    │   │       ├── wechat/WechatAuthClient.java  # code2Session 调用
    │   │       ├── ocr/OcrApiClient.java
    │   │       ├── ltc/LtcPlatformClient.java
    │   │       └── storage/FileStorageService.java  # 接口，本地/OSS 双实现
    │   │
    │   └── resources/
    │       ├── application.yml
    │       ├── application-dev.yml
    │       ├── application-prod.yml
    │       └── db/migration/
    │           ├── V1__init_schema.sql
    │           ├── V2__seed_health_tasks.sql
    │           ├── V3__seed_insurance_products.sql
    │           └── V4__seed_policy_content.sql
    │
    └── test/
        └── java/com/hgi/healtharchive/
            ├── hgi/HgiCalculatorTest.java
            ├── auth/AuthServiceTest.java
            └── integration/ApiIntegrationTest.java
```

---

## 六、Docker Compose（本地开发）

```yaml
# docker-compose.yml — MySQL 8 + Redis 7 本地开发环境
# 启动: docker compose up -d
# 停止: docker compose down

version: '3.9'

services:
  mysql:
    image: mysql:8.0.36
    container_name: hgi_mysql
    restart: unless-stopped
    ports:
      - "3306:3306"
    environment:
      MYSQL_ROOT_PASSWORD: hgi_root_secret_2026
      MYSQL_DATABASE: hgi_health_archive
      MYSQL_USER: hgi_app
      MYSQL_PASSWORD: hgi_app_secret_2026
      TZ: Asia/Shanghai
    command:
      - --character-set-server=utf8mb4
      - --collation-server=utf8mb4_unicode_ci
      - --default-authentication-plugin=mysql_native_password
      - --max_connections=200
      - --innodb_buffer_pool_size=512M
      - --slow_query_log=1
      - --long_query_time=2
    volumes:
      - hgi_mysql_data:/var/lib/mysql
    healthcheck:
      test: ["CMD", "mysqladmin", "ping", "-h", "localhost", "-u", "hgi_app", "-phgi_app_secret_2026"]
      interval: 10s
      timeout: 5s
      retries: 5
      start_period: 30s
    networks:
      - hgi_network

  redis:
    image: redis:7.2-alpine
    container_name: hgi_redis
    restart: unless-stopped
    ports:
      - "6379:6379"
    command: redis-server --requirepass hgi_redis_secret_2026 --maxmemory 256mb --maxmemory-policy allkeys-lru
    volumes:
      - hgi_redis_data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "-a", "hgi_redis_secret_2026", "ping"]
      interval: 10s
      timeout: 5s
      retries: 3
    networks:
      - hgi_network

volumes:
  hgi_mysql_data:
  hgi_redis_data:

networks:
  hgi_network:
    driver: bridge
```

**application-dev.yml 核心配置：**
```yaml
spring:
  datasource:
    url: jdbc:mysql://localhost:3306/hgi_health_archive?useUnicode=true&characterEncoding=UTF-8&serverTimezone=Asia/Shanghai&useSSL=false
    username: hgi_app
    password: hgi_app_secret_2026
    hikari:
      maximum-pool-size: 10
  jpa:
    hibernate.ddl-auto: validate    # DDL 完全由 Flyway 管
    show-sql: true
  flyway:
    enabled: true
    locations: classpath:db/migration
    baseline-on-migrate: true
  data.redis:
    host: localhost
    port: 6379
    password: hgi_redis_secret_2026

hgi:
  jwt:
    secret: ${JWT_SECRET:dev-secret-change-in-prod-32chars}
    access-token-ttl: 7200       # 2小时
    refresh-token-ttl: 2592000   # 30天
  file:
    upload-dir: /tmp/hgi-uploads
  wechat:
    appid: ${WECHAT_APPID}
    secret: ${WECHAT_SECRET}
```

---

## 七、关键设计决策

### 7.1 HGI 评分异步计算
- 触发方：任务完成 / 体征录入 / 报告上传 → 发布 `HgiRecalculateEvent`
- 监听方：`@Async("hgiPool") + @TransactionalEventListener(AFTER_COMMIT)` 确保主事务提交后才触发
- 旧记录 `is_latest=0`，新记录 `is_latest=1`，乐观锁 `@Version` 防并发覆盖
- Redis 缓存最新分 5分钟（key: `hgi:score:{profileId}`），重算后主动失效

**权重公式 v1：**
```
Total HGI = H × 0.60 + P × 0.40

H = 疾病负担×0.25 + 状态稳定×0.20 + 用药依从×0.25 + 随访完成×0.20 + 主动管理×0.10

等级：85-100=健康活力 / 70-84=一般 / 60-69=亚健康 / <60=高风险
```

### 7.2 三端权限隔离
- `SecurityConfig` 中用 `requestMatchers` 按路径前缀隔离角色：
  - `/api/v1/provider/**` → ROLE_PROVIDER_*
  - `/api/v1/admin/**` → ROLE_ADMIN_*
  - 其余 → ROLE_INSURED
- 跨端共用路径（如 `/api/v1/auth/**`）无角色限制
- 服务人访问患者数据：`ProviderPatientGuard` 检查 `doctor_patient_bindings` 是否存在有效签约

### 7.3 服务人任务派发
- 服务人可通过 `POST /provider/patients/{profileId}/tasks` 手动创建 `profile_tasks`（`assign_source=provider`）
- 患者端任务列表展示时，系统自动任务和医生派发任务合并展示，医生派发任务附加 `provider_note`

### 7.4 管理后台数据隔离
- 医保局：查看全量数据（全区）
- 保险公司：只能查看 `insurance_purchases.product_id` 关联到自己产品的数据
- 医疗机构：只能查看 `appointments.hospital_id` / `online_prescriptions.hospital_id` 属于自己的数据
- 护理机构：只能查看 `ltc_service_records.care_agency_id` 属于自己的数据
- 实现：Service 层在 `OrgAccount` 绑定的 `org_type` + `org_id` 上动态追加 WHERE 条件

### 7.5 微信登录（小程序两端）
1. 前端小程序调用 `wx.login()` 获取 `code`
2. 调用 `POST /auth/login/wechat`，后端用 `code` + `appid` + `secret` 换取 `openId`（参保人端与服务人端 appid 不同）
3. 查 `users.open_id`，存在则登录，不存在则自动注册（参保人端）或返回 403（服务人端需管理员预创建账号）
4. 返回 `accessToken`（2h）+ `refreshToken`（30d，存 Redis）

### 7.6 软删除
所有有软删除需求的表（`health_profiles`、`medical_visit_records`、`chronic_diseases` 等）使用 `deleted_at` 字段。
JPA 实体使用 `@SQLDelete(sql="UPDATE ... SET deleted_at=NOW() WHERE id=?")` + `@Where(clause="deleted_at IS NULL")` 自动过滤。

---

## 八、Flyway 迁移文件列表

| 文件名 | 内容 |
|---|---|
| V1__init_schema.sql | 全部 25 张表的 CREATE TABLE |
| V2__seed_health_tasks.sql | 预置任务模板（血压复测、上传报告、长护确认等） |
| V3__seed_insurance_products.sql | 预置三款保险产品（沪动保、湘儿保、长护服务包） |
| V4__seed_policy_content.sql | 预置医保政策解读内容（职工/居民医保规则） |
| V5__seed_org_admin.sql | 预置超级管理员账号 |

---

## 九、关键文件引用

- `/Users/qq.huang/GRYBY/frontend/types.ts` — TypeScript 类型定义 → Java 实体类对照
- `/Users/qq.huang/GRYBY/frontend/components/RecordsTab.tsx` — 就诊记录字段结构（total/pool/account/cash）
- `/Users/qq.huang/GRYBY/frontend/components/HealthTab.tsx` — 五维雷达轴名称 + 体征指标类型
- `/Users/qq.huang/GRYBY/frontend/components/subpages/ProductRecommendationPage.tsx` — 三款保险产品结构
- `/Users/qq.huang/GRYBY/prd/HGI健康保障档案_PRD.md` — 完整业务规则、评分权重、外部系统集成要求
