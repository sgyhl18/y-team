package com.hgi.healtharchive.domain.orchestration.bridge;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.hgi.engine.cfe.CfeDagExecutor;
import com.hgi.engine.cfe.CfeRuleEvaluator;
import com.hgi.engine.pathway.PathwayEligibilityEngine;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * HGI 规则引擎 JAR Bean 注册。
 * 所有来自 hgi-rule-engine-core.jar 的无状态引擎都在此注册为 Spring Bean，
 * 由各 Adapter/Bridge 注入使用。无 Spring 注解的 JAR 类通过此工厂接入 IoC 容器。
 */
@Configuration
public class RuleEngineConfig {

    /**
     * JAR 版 StratificationEngine（无状态，线程安全，可被多处注入）。
     */
    @Bean
    public com.hgi.engine.stratification.StratificationEngine jarStratificationEngine() {
        return new com.hgi.engine.stratification.StratificationEngine();
    }

    /**
     * JAR 版 CfeDagExecutor（无状态，需 ObjectMapper）。
     */
    @Bean
    public CfeDagExecutor jarCfeDagExecutor(ObjectMapper objectMapper) {
        return new CfeDagExecutor(objectMapper);
    }

    /**
     * JAR 版 CfeRuleEvaluator（12 种 eval type 纯算法，无状态，需 ObjectMapper）。
     */
    @Bean
    public CfeRuleEvaluator jarCfeRuleEvaluator(ObjectMapper objectMapper) {
        return new CfeRuleEvaluator(objectMapper);
    }

    /**
     * JAR 版 PathwayEligibilityEngine（entry criteria + stage transition，无状态）。
     */
    @Bean
    public PathwayEligibilityEngine jarPathwayEligibilityEngine(ObjectMapper objectMapper) {
        return new PathwayEligibilityEngine(objectMapper);
    }
}
