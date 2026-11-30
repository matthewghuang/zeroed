package com.zeroed.app.services;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ExpenseCategoryService {
    public static final List<String> CATEGORIES = List.of(
            "Groceries", "Transportation", "Entertainment", "Utilities", "Dining", "Housing",
            "Travel", "Healthcare", "Shopping", "Education", "Personal", "Other");

    private static final Set<String> CATEGORY_SET = Set.copyOf(CATEGORIES);
    private static final int MAX_CACHE_ENTRIES = 1000;
    private static final int MAX_RATE_LIMIT_USERS = 10_000;

    private final ExpenseCategoryProvider provider;
    private final int requestsPerUserPerWindow;
    private final int globalRequestsPerWindow;
    private final Duration window;
    private final Clock clock;
    private final Map<String, String> cache = new LinkedHashMap<>(16, 0.75f, true);
    private final Map<String, RateWindow> rateWindows = new ConcurrentHashMap<>();
    private RateWindow globalRateWindow;

    @Autowired
    public ExpenseCategoryService(ExpenseCategoryProvider provider,
                                  @Value("${zeroed.expense-categorization.requests-per-minute:20}") int requestsPerUserPerMinute,
                                  @Value("${zeroed.expense-categorization.global-requests-per-minute:30}") int globalRequestsPerMinute) {
        this(provider, requestsPerUserPerMinute, globalRequestsPerMinute, Duration.ofMinutes(1), Clock.systemUTC());
    }

    ExpenseCategoryService(ExpenseCategoryProvider provider, int requestsPerUserPerWindow,
                           Duration window, Clock clock) {
        this(provider, requestsPerUserPerWindow, Integer.MAX_VALUE, window, clock);
    }

    ExpenseCategoryService(ExpenseCategoryProvider provider, int requestsPerUserPerWindow,
                           int globalRequestsPerWindow, Duration window, Clock clock) {
        this.provider = provider;
        this.requestsPerUserPerWindow = requestsPerUserPerWindow;
        this.globalRequestsPerWindow = globalRequestsPerWindow;
        this.window = window;
        this.clock = clock;
    }

    public String classify(String title, String userKey) {
        String normalizedTitle = title.trim().replaceAll("\\s+", " ");
        if (normalizedTitle.length() < 3 || !provider.isConfigured()) return "Other";

        String cacheKey = normalizedTitle.toLowerCase(Locale.ROOT);
        synchronized (cache) {
            String cached = cache.get(cacheKey);
            if (cached != null) return cached;
        }

        enforceRateLimit(userKey);
        String category;
        try {
            String result = provider.classify(normalizedTitle);
            if (!CATEGORY_SET.contains(result)) return "Other";
            category = result;
        } catch (RuntimeException exception) {
            return "Other";
        }

        synchronized (cache) {
            cache.put(cacheKey, category);
            if (cache.size() > MAX_CACHE_ENTRIES) {
                cache.remove(cache.keySet().iterator().next());
            }
        }
        return category;
    }

    private synchronized void enforceRateLimit(String userKey) {
        Instant now = clock.instant();
        if (globalRateWindow == null || Duration.between(globalRateWindow.startedAt(), now).compareTo(window) >= 0) {
            globalRateWindow = new RateWindow(now, 0);
            rateWindows.clear();
        }

        RateWindow userWindow = rateWindows.get(userKey);
        if (userWindow == null || Duration.between(userWindow.startedAt(), now).compareTo(window) >= 0) {
            userWindow = new RateWindow(now, 0);
        }
        if (globalRateWindow.requests() >= globalRequestsPerWindow
                || userWindow.requests() >= requestsPerUserPerWindow) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "Expense category classification rate limit reached. Please select a category manually.");
        }

        globalRateWindow = new RateWindow(globalRateWindow.startedAt(), globalRateWindow.requests() + 1);
        rateWindows.put(userKey, new RateWindow(userWindow.startedAt(), userWindow.requests() + 1));
        if (rateWindows.size() > MAX_RATE_LIMIT_USERS) {
            rateWindows.entrySet().removeIf(entry ->
                    Duration.between(entry.getValue().startedAt(), now).compareTo(window) >= 0);
        }
    }

    private record RateWindow(Instant startedAt, int requests) {}
}
