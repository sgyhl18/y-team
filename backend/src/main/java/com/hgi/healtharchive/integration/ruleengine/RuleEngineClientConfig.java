package com.hgi.healtharchive.integration.ruleengine;

import com.hgi.healtharchive.integration.ruleengine.local.LocalEngineBridge;
import com.hgi.healtharchive.integration.ruleengine.local.UnavailableLocalEngineBridge;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;

@Configuration
@EnableConfigurationProperties(RuleEngineModeProperties.class)
public class RuleEngineClientConfig {

    @Bean
    @ConditionalOnMissingBean(LocalEngineBridge.class)
    public LocalEngineBridge localEngineBridge() {
        return new UnavailableLocalEngineBridge();
    }

    @Bean
    @Primary
    public RuleEngineClient ruleEngineClient(
            RuleEngineModeProperties properties,
            @Qualifier("localRuleEngineClient") ObjectProvider<RuleEngineClient> localClientProvider,
            @Qualifier("remoteRuleEngineClient") ObjectProvider<RuleEngineClient> remoteClientProvider) {
        if (properties.isRemote()) {
            RuleEngineClient remoteClient = remoteClientProvider.getIfAvailable();
            if (remoteClient == null) {
                throw new IllegalStateException("RuleEngineClient mode=remote but RemoteRuleEngineClient is not available");
            }
            return remoteClient;
        }
        RuleEngineClient localClient = localClientProvider.getIfAvailable();
        if (localClient != null) {
            return localClient;
        }
        return new UnavailableLocalRuleEngineClient();
    }
}
