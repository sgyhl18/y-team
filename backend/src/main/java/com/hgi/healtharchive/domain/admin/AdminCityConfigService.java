package com.hgi.healtharchive.domain.admin;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.springframework.http.HttpStatus.NOT_FOUND;

@Service
@RequiredArgsConstructor
public class AdminCityConfigService {

    private final AdminCityConfigRepository cityConfigRepository;
    private final AdminCityInsurancePlanRepository insurancePlanRepository;
    private final AdminCityLtcConfigRepository ltcConfigRepository;
    private final ObjectMapper objectMapper;

    // DEMO ONLY: 当前为数据库演示配置，仅用于管理端页面 API 化
    // 真实配置源: frontend/shared/city-configs/*.ts（Vite --mode 选择）
    // 生产环境应走 config store (nacos/apollo/etcd)
    public List<Map<String, Object>> getAll() {
        List<Map<String, Object>> cities = new ArrayList<>();
        for (AdminCityConfig city : cityConfigRepository.findAllByOrderByIdAsc()) {
            cities.add(city(city));
        }
        return cities;
    }

    @Transactional
    public Map<String, Object> updateCity(String code, CityConfigUpdateDto dto) {
        AdminCityConfig city = cityConfigRepository.findByCode(code)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "City not found: " + code));

        if (dto.getName() != null) city.setName(dto.getName());
        if (dto.getProvince() != null) city.setProvince(dto.getProvince());
        if (dto.getEnabled() != null) city.setEnabled(dto.getEnabled());
        if (dto.getChronicDiseases() != null) city.setChronicDiseasesJson(writeJson(dto.getChronicDiseases()));
        if (dto.getProductCatalog() != null) city.setProductCatalogJson(writeJson(dto.getProductCatalog()));
        cityConfigRepository.save(city);

        if (dto.getInsurance() != null) {
            insurancePlanRepository.deleteByCityCode(code);
            insurancePlanRepository.flush();
            int sortOrder = 1;
            for (CityConfigUpdateDto.InsurancePlanDto planDto : dto.getInsurance()) {
                AdminCityInsurancePlan plan = new AdminCityInsurancePlan();
                plan.setCityCode(code);
                plan.setName(planDto.getName());
                plan.setPoolingRatio(planDto.getPoolingRatio() != null ? planDto.getPoolingRatio() : 0);
                plan.setAccountRatio(planDto.getAccountRatio() != null ? planDto.getAccountRatio() : 0);
                plan.setDeductible(planDto.getDeductible() != null ? planDto.getDeductible() : 0);
                plan.setMaxCap(planDto.getMaxCap() != null ? planDto.getMaxCap() : 0);
                plan.setSortOrder(sortOrder++);
                insurancePlanRepository.save(plan);
            }
        }

        if (dto.getLtc() != null) {
            AdminCityLtcConfig config = ltcConfigRepository.findByCityCode(code).orElseGet(() -> {
                AdminCityLtcConfig created = new AdminCityLtcConfig();
                created.setCityCode(code);
                return created;
            });
            if (dto.getLtc().getLevels() != null) config.setLevelsJson(writeJson(dto.getLtc().getLevels()));
            if (dto.getLtc().getDailyBenefit() != null) config.setDailyBenefit(dto.getLtc().getDailyBenefit());
            if (dto.getLtc().getAgencyFee() != null) config.setAgencyFee(dto.getLtc().getAgencyFee());
            ltcConfigRepository.save(config);
        }

        return city(city);
    }

    private Map<String, Object> city(AdminCityConfig cityConfig) {
        Map<String, Object> city = new LinkedHashMap<>();
        city.put("code", cityConfig.getCode());
        city.put("name", cityConfig.getName());
        city.put("province", cityConfig.getProvince());
        city.put("enabled", cityConfig.isEnabled());
        city.put("insurance", insurance(cityConfig.getCode()));
        city.put("ltc", ltc(cityConfig.getCode()));
        city.put("chronicDiseases", stringArray(cityConfig.getChronicDiseasesJson()));
        city.put("productCatalog", stringArray(cityConfig.getProductCatalogJson()));
        return city;
    }

    private List<Map<String, Object>> insurance(String cityCode) {
        List<Map<String, Object>> insurance = new ArrayList<>();
        for (AdminCityInsurancePlan plan : insurancePlanRepository.findByCityCodeOrderBySortOrderAscIdAsc(cityCode)) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("name", plan.getName());
            item.put("poolingRatio", plan.getPoolingRatio());
            item.put("accountRatio", plan.getAccountRatio());
            item.put("deductible", plan.getDeductible());
            item.put("maxCap", plan.getMaxCap());
            insurance.add(item);
        }
        return insurance;
    }

    private Map<String, Object> ltc(String cityCode) {
        Map<String, Object> ltc = new LinkedHashMap<>();
        AdminCityLtcConfig config = ltcConfigRepository.findByCityCode(cityCode).orElse(null);
        if (config == null) {
            ltc.put("levels", List.of());
            ltc.put("dailyBenefit", 0);
            ltc.put("agencyFee", 0);
            return ltc;
        }
        ltc.put("levels", stringArray(config.getLevelsJson()));
        ltc.put("dailyBenefit", config.getDailyBenefit());
        ltc.put("agencyFee", config.getAgencyFee());
        return ltc;
    }

    private List<String> stringArray(String json) {
        if (json == null || json.isBlank()) {
            return List.of();
        }
        try {
            return objectMapper.readValue(json, new TypeReference<List<String>>() {});
        } catch (Exception e) {
            throw new IllegalStateException("Invalid city config JSON payload", e);
        }
    }

    private String writeJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception e) {
            throw new IllegalStateException("Invalid city config JSON payload", e);
        }
    }
}
