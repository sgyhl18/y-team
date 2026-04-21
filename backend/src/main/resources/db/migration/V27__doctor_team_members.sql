CREATE TABLE pharmacists (
  id         BIGINT AUTO_INCREMENT PRIMARY KEY,
  name       VARCHAR(100) NOT NULL,
  title      VARCHAR(100),
  hospital   VARCHAR(200),
  specialty  VARCHAR(100),
  phone      VARCHAR(20),
  status     VARCHAR(20)  DEFAULT 'active',
  sort_order INT          DEFAULT 0,
  created_at DATETIME     DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE supervising_doctors (
  id         BIGINT AUTO_INCREMENT PRIMARY KEY,
  name       VARCHAR(100) NOT NULL,
  title      VARCHAR(100),
  hospital   VARCHAR(200),
  specialty  VARCHAR(100),
  phone      VARCHAR(20),
  status     VARCHAR(20)  DEFAULT 'active',
  sort_order INT          DEFAULT 0,
  created_at DATETIME     DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE care_workers (
  id         BIGINT AUTO_INCREMENT PRIMARY KEY,
  name       VARCHAR(100) NOT NULL,
  cert_type  VARCHAR(50),
  cert_level VARCHAR(20),
  phone      VARCHAR(20),
  status     VARCHAR(20)  DEFAULT 'active',
  sort_order INT          DEFAULT 0,
  created_at DATETIME     DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE team_compositions (
  id              BIGINT AUTO_INCREMENT PRIMARY KEY,
  doctor_id       BIGINT NOT NULL,
  pharmacist_id   BIGINT,
  care_worker_id  BIGINT,
  supervisor_id   BIGINT,
  is_active       BOOLEAN DEFAULT TRUE,
  created_at      DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Seed data
INSERT INTO pharmacists (name, title, hospital, specialty, phone) VALUES
('王药师', '主管药师', '华氏大药房', '临床药学', '13800001001'),
('李晓燕', '执业药师', '同仁堂药店', '中西药结合', '13800001002'),
('张志强', '副主任药师', '上海医院药剂科', '肿瘤药学', '13800001003');

INSERT INTO supervising_doctors (name, title, hospital, specialty, phone) VALUES
('李主任', '主任医师', '上海市第一人民医院', '心内科', '13800002001'),
('赵教授', '教授/主任医师', '复旦大学附属医院', '内分泌科', '13800002002');

INSERT INTO care_workers (name, cert_type, cert_level, phone) VALUES
('陈照护师', '养老护理员', '三级', '13800003001'),
('刘晓红', '养老护理员', '二级', '13800003002'),
('吴丽华', '护士', '初级', '13800003003');

INSERT INTO team_compositions (doctor_id, pharmacist_id, care_worker_id, supervisor_id, is_active) VALUES
(1, 1, 1, 1, TRUE),
(2, 2, 2, 2, TRUE);
