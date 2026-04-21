package com.hgi.healtharchive.domain.alert;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@Slf4j
public class PhoneCallAlertService {

    public void callChain(List<String> phones, String message) {
        if (phones == null || phones.isEmpty()) {
            return;
        }
        log.warn("Phone alert chain dispatched to {} with message {}", phones, message);
    }
}
