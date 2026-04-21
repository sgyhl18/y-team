CREATE TABLE work_orders (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    order_no      VARCHAR(30)  NOT NULL UNIQUE,
    persona_key   VARCHAR(50)  NOT NULL,
    type          VARCHAR(20)  NOT NULL,
    title         VARCHAR(200) NOT NULL,
    status        VARCHAR(20)  NOT NULL DEFAULT 'pending',
    materials_json TEXT,
    submitted_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_wo_persona (persona_key),
    INDEX idx_wo_status  (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE work_order_logs (
    id             BIGINT AUTO_INCREMENT PRIMARY KEY,
    work_order_id  BIGINT       NOT NULL,
    operator       VARCHAR(50)  NOT NULL DEFAULT '系统',
    action         VARCHAR(100) NOT NULL,
    note           VARCHAR(500),
    created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_wol_order (work_order_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE ltc_caregivers (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    name         VARCHAR(50)  NOT NULL,
    phone        VARCHAR(20),
    org          VARCHAR(100),
    rating       DECIMAL(3,1) DEFAULT 5.0,
    specialties  VARCHAR(300),
    available    BOOLEAN      DEFAULT TRUE,
    created_at   DATETIME     DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO ltc_caregivers (name, phone, org, rating, specialties, available) VALUES
('张梅花', '138-XXXX-5678', '华氏居家护理',    4.9, '压疮护理,生活照护,皮肤护理',       TRUE),
('李护士', '139-XXXX-2211', '杨浦康复护理站',  4.7, '临床专科护理,家医随访辅助',         TRUE),
('王阿姨', '130-XXXX-9934', '华氏居家护理',    4.8, '生活照护,协助进食,翻身拍背',       FALSE),
('刘老师', '137-XXXX-4456', '阳光老年照护',    4.6, '肢体功能锻炼,认知训练',             TRUE);
