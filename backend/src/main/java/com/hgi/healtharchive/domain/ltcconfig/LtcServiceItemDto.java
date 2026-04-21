package com.hgi.healtharchive.domain.ltcconfig;

import lombok.Data;
import java.util.List;

@Data
public class LtcServiceItemDto {
    private String id, code, name, category, payer, version, status;
    private List<String> roles;
    private Integer minDuration;
    private Boolean needOrder, needConsent;
}
