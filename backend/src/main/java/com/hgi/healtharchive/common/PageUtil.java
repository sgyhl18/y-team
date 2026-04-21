package com.hgi.healtharchive.common;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

public final class PageUtil {

    private static final int DEFAULT_PAGE_SIZE = 20;
    private static final int MAX_PAGE_SIZE = 100;
    private static final int ADMIN_DEFAULT_PAGE_SIZE = 100;
    private static final int ADMIN_MAX_PAGE_SIZE = 500;
    private static final int MOBILE_DEFAULT_PAGE_SIZE = 10;
    private static final int MOBILE_MAX_PAGE_SIZE = 50;

    private PageUtil() {
    }

    public static Pageable of(int page, int size, String sortField, Sort.Direction direction) {
        return PageRequest.of(toPageIndex(page), clamp(size, DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE), Sort.by(direction, sortField));
    }

    public static Pageable of(int page, int size) {
        return of(page, size, "createdAt", Sort.Direction.DESC);
    }

    public static Pageable ofAdmin(int page, int size, String sortField, Sort.Direction direction) {
        return PageRequest.of(toPageIndex(page), clamp(size, ADMIN_DEFAULT_PAGE_SIZE, ADMIN_MAX_PAGE_SIZE), Sort.by(direction, sortField));
    }

    public static Pageable ofMobile(int page, int size) {
        return PageRequest.of(toPageIndex(page), clamp(size, MOBILE_DEFAULT_PAGE_SIZE, MOBILE_MAX_PAGE_SIZE),
                Sort.by(Sort.Direction.DESC, "createdAt"));
    }

    private static int toPageIndex(int page) {
        return Math.max(page - 1, 0);
    }

    private static int clamp(int size, int defaultSize, int maxSize) {
        if (size < 1) {
            return defaultSize;
        }
        return Math.min(size, maxSize);
    }
}
