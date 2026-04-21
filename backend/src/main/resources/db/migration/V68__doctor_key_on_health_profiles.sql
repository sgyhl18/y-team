-- S23-D: 医生 ID 直连 —— 从姓名匹配改为 doctor_key 直连

INSERT INTO doctor_profiles (doctor_key, name, phone, department, title, specialty, service_area, active)
SELECT 'doc_li_huifang', '李慧芳', '13700137001', '全科医学科', '副主任医师', '慢病管理', '益阳市赫山区龙岭', TRUE
WHERE NOT EXISTS (
    SELECT 1 FROM doctor_profiles WHERE doctor_key = 'doc_li_huifang'
);

INSERT INTO doctor_profiles (doctor_key, name, phone, department, title, specialty, service_area, active)
SELECT 'doc_wang_dehui', '王德辉', '13700137002', '全科医学科', '主治医师', '老年医学', '益阳市赫山区兰溪', TRUE
WHERE NOT EXISTS (
    SELECT 1 FROM doctor_profiles WHERE doctor_key = 'doc_wang_dehui'
);

ALTER TABLE health_profiles
    ADD COLUMN doctor_key VARCHAR(50) NULL;

CREATE INDEX idx_hp_doctor_key ON health_profiles(doctor_key);

UPDATE health_profiles
SET doctor_key = (
    SELECT dp.doctor_key
    FROM doctor_profiles dp
    WHERE dp.name COLLATE utf8mb4_unicode_ci = health_profiles.doctor_name COLLATE utf8mb4_unicode_ci
)
WHERE doctor_name IS NOT NULL
  AND doctor_name <> ''
  AND EXISTS (
      SELECT 1
      FROM doctor_profiles dp
      WHERE dp.name COLLATE utf8mb4_unicode_ci = health_profiles.doctor_name COLLATE utf8mb4_unicode_ci
  );
