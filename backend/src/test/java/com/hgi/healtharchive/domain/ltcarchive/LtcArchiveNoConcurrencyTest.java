package com.hgi.healtharchive.domain.ltcarchive;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDate;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import static org.junit.jupiter.api.Assertions.assertEquals;

/**
 * 验证并发 20 线程分配档案编号无撞号。
 */
@SpringBootTest
@ActiveProfiles({"tianjin", "h2"})
class LtcArchiveNoConcurrencyTest {

    /** 档案服务。 */
    @Autowired
    private LtcArchiveService archiveService;

    @Test
    void concurrentAllocateArchiveNo_noDuplicate() throws InterruptedException {
        int threadCount = 20;
        ExecutorService pool = Executors.newFixedThreadPool(threadCount);
        CountDownLatch latch = new CountDownLatch(threadCount);
        Set<String> results = Collections.synchronizedSet(new HashSet<>());

        LocalDate today = LocalDate.now();
        for (int i = 0; i < threadCount; i++) {
            pool.submit(() -> {
                try {
                    String no = archiveService.allocateArchiveNo(today);
                    results.add(no);
                } finally {
                    latch.countDown();
                }
            });
        }
        latch.await();
        pool.shutdown();

        assertEquals(threadCount, results.size(),
                "Expected " + threadCount + " unique archive numbers, got " + results.size() + ": " + results);
    }
}
