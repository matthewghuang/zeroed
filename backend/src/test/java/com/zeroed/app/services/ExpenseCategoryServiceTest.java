package com.zeroed.app.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;

import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

class ExpenseCategoryServiceTest {
    private final ExpenseCategoryProvider provider = mock(ExpenseCategoryProvider.class);

    @Test
    void skipsShortTitlesBeforeCallingConfiguredProvider() {
        ExpenseCategoryService service = service(10);
        when(provider.isConfigured()).thenReturn(true);

        assertEquals("Other", service.classify("ab", "person@example.com"));
        assertEquals("Other", service.classify("  ", "person@example.com"));
        verify(provider, never()).classify(anyString());
    }

    @Test
    void fallsBackWhenProviderIsNotConfigured() {
        ExpenseCategoryService service = service(10);
        when(provider.isConfigured()).thenReturn(false);

        assertEquals("Other", service.classify("Costco groceries", "person@example.com"));
        verify(provider, never()).classify(anyString());
    }

    @Test
    void cachesResultsByNormalizedTitleAndDoesNotSendUserInformationToProvider() {
        ExpenseCategoryService service = service(10);
        when(provider.isConfigured()).thenReturn(true);
        when(provider.classify("Costco Groceries")).thenReturn("Groceries");

        assertEquals("Groceries", service.classify(" Costco   Groceries ", "first@example.com"));
        assertEquals("Groceries", service.classify("costco groceries", "second@example.com"));
        verify(provider).classify("Costco Groceries");
    }

    @Test
    void mapsUnsupportedCategoriesAndProviderFailuresToOther() {
        ExpenseCategoryService service = service(10);
        when(provider.isConfigured()).thenReturn(true);
        when(provider.classify("Mystery purchase")).thenReturn("Secret");
        when(provider.classify("Broken connection")).thenThrow(new IllegalStateException("provider unavailable"));

        assertEquals("Other", service.classify("Mystery purchase", "person@example.com"));
        assertEquals("Other", service.classify("Broken connection", "person@example.com"));
    }

    @Test
    void rateLimitsUncachedRequestsPerUserButAllowsCacheHits() {
        ExpenseCategoryService service = service(1);
        when(provider.isConfigured()).thenReturn(true);
        when(provider.classify("Costco groceries")).thenReturn("Groceries");
        when(provider.classify("Uber ride")).thenReturn("Transportation");

        assertEquals("Groceries", service.classify("Costco groceries", "person@example.com"));
        assertEquals("Groceries", service.classify("Costco groceries", "person@example.com"));
        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.classify("Uber ride", "person@example.com"));
        assertEquals(429, error.getStatusCode().value());
        assertTrue(error.getReason().contains("rate limit"));
        assertEquals("Transportation", service.classify("Uber ride", "another@example.com"));
    }

    @Test
    void cachesOtherAndEnforcesTheSharedApiLimitAcrossUsers() {
        ExpenseCategoryService service = new ExpenseCategoryService(provider, 10, 1,
                Duration.ofMinutes(1), Clock.fixed(Instant.parse("2026-11-30T00:00:00Z"), ZoneOffset.UTC));
        when(provider.isConfigured()).thenReturn(true);
        when(provider.classify("Unclear purchase")).thenReturn("Other");

        assertEquals("Other", service.classify("Unclear purchase", "first@example.com"));
        assertEquals("Other", service.classify("Unclear purchase", "first@example.com"));
        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.classify("Taxi ride", "second@example.com"));
        assertEquals(429, error.getStatusCode().value());
        verify(provider).classify("Unclear purchase");
    }

    private ExpenseCategoryService service(int requestsPerMinute) {
        return new ExpenseCategoryService(provider, requestsPerMinute, Duration.ofMinutes(1),
                Clock.fixed(Instant.parse("2026-11-30T00:00:00Z"), ZoneOffset.UTC));
    }
}
