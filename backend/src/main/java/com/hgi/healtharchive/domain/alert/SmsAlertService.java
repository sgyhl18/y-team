package com.hgi.healtharchive.domain.alert;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@Slf4j
public class SmsAlertService {

    public void send(List<String> phones, String message) {
        if (phones == null || phones.isEmpty() || message == null || message.isBlank()) {
            return;
        }
        log.warn("SMS alert dispatched to {}: {}", phones, message);
    }
}
