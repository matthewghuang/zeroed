package com.zeroed.app.services;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.Clock;
import java.time.Duration;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

import tools.jackson.databind.ObjectMapper;

/** Run with GROQ_API_KEY set to exercise live Groq categorization. */
@EnabledIfEnvironmentVariable(named = "GROQ_API_KEY", matches = "\\S+")
class GroqExpenseCategoryIntegrationTest {
    @Test
    void classifiesRepresentativeExpenseTitles() {
        String apiKey = System.getenv("GROQ_API_KEY");
        String model = System.getenv().getOrDefault("GROQ_MODEL", "openai/gpt-oss-20b");
        String baseUrl = System.getenv().getOrDefault("GROQ_BASE_URL", "https://api.groq.com/openai/v1");
        ExpenseCategoryProvider provider = new GroqExpenseCategoryProvider(apiKey, model, baseUrl, new ObjectMapper());
        ExpenseCategoryService service = new ExpenseCategoryService(
                provider, 20, 30, Duration.ofMinutes(1), Clock.systemUTC());

        List<Example> examples = List.of(
                new Example("Costco groceries", "Groceries"),
                new Example("Uber to airport", "Transportation"),
                new Example("Netflix", "Entertainment"),
                new Example("BC Hydro", "Utilities"),
                new Example("Dinner at restaurant", "Dining"),
                new Example("Monthly rent", "Housing"));

        for (Example example : examples) {
            assertEquals(example.category(), service.classify(example.title(), "groq-integration-test"), example.title());
        }
    }

    private record Example(String title, String category) {}
}
