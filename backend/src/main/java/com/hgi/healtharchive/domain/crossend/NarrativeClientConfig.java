package com.hgi.healtharchive.domain.crossend;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;

/**
 * Selects which NarrativeClient implementation to inject.
 * Controlled by: summary.narrative.provider (default: template)
 *
 * Values:
 *   template → TemplateNarrativeClient (zero tokens, zero external dependency)
 *   claude   → ClaudeNarrativeClient (Claude Messages API, natural language)
 */
@Configuration
@Slf4j
public class NarrativeClientConfig {

    @Bean
    @Primary
    public NarrativeClient narrativeClient(
            @Value("${summary.narrative.provider:template}") String provider,
            TemplateNarrativeClient templateClient,
            ObjectProvider<ClaudeNarrativeClient> claudeClientProvider) {

        if ("claude".equals(provider)) {
            ClaudeNarrativeClient claudeClient = claudeClientProvider.getIfAvailable();
            if (claudeClient != null) {
                log.info("[NarrativeClient] using ClaudeNarrativeClient (Messages API)");
                return claudeClient;
            }
            log.warn("[NarrativeClient] provider=claude but ClaudeNarrativeClient unavailable, falling back to template");
        }

        log.info("[NarrativeClient] using TemplateNarrativeClient");
        return templateClient;
    }
}
