package com.hgi.healtharchive.common;

import com.fasterxml.jackson.core.type.TypeReference;
import jakarta.persistence.Converter;

import java.util.List;

@Converter
public class StringListJsonConverter extends JsonTextConverter<List<String>> {
    @Override
    protected TypeReference<List<String>> typeReference() {
        return new TypeReference<>() {};
    }
}
