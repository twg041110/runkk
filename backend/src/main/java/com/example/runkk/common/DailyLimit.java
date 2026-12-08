package com.example.runkk.common;

import java.time.LocalDate;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * "하루에 몇 번까지" 세는 작은 도구 (서버 메모리에만 둬요. 서버를 다시 켜면 처음부터 세요).
 * 날짜가 바뀌면 지난 날 것은 버려요.
 */
public class DailyLimit {

    private final int max;
    private final Map<String, Integer> counts = new ConcurrentHashMap<>();
    private volatile LocalDate day = LocalDate.now();

    public DailyLimit(int max) {
        this.max = max;
    }

    /** 한 번 쓴 것으로 세고, 오늘 한도를 넘었으면 false */
    public boolean tryUse(String key) {
        LocalDate today = LocalDate.now();
        if (!today.equals(day)) {
            counts.clear();
            day = today;
        }
        return counts.merge(key, 1, Integer::sum) <= max;
    }
}
