-- V138: seed 一条"李大爷年度血脂检测 lipid_panel"记录，验证 LAB_PRESENT 路径
--
-- CBVD_LIPID_ANNUAL（V128 建）的 close_conditions_json 是：
--   {"conditions":[{"type":"LAB_PRESENT","metric":"lipid_panel","within_days":365}]}
-- LAB_PRESENT 不比阈值，只查 "最近 N 天内做过该 metric 检测"。
-- 业务语义：做过血脂全套就算"年度血脂检查"完成。
--
-- 注：lipid_panel 本质是"检测项目集合"（TC/TG/LDL/HDL），result_value=0 仅占位。
-- 下轮 LAB 细化时可扩展成"panel 头记录 + 子指标 N 条"结构。

INSERT INTO lab_results (person_key, metric_code, metric_name, loinc_code, result_value, result_unit,
                          measured_at, abnormal_flag, source_type) VALUES
('li_father', 'lipid_panel', '血脂全套检测', '57698-3', 0.000, 'panel', '2026-03-15 08:30:00', 'N', 'SEED');
