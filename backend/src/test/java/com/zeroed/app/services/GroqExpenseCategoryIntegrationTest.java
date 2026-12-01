package com.zeroed.app.services;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Duration;
import java.util.List;
import java.util.Properties;

import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.Test;

import tools.jackson.databind.ObjectMapper;

/** Uses GROQ_API_KEY from the environment or the root .env to test live Groq categorization. */
class GroqExpenseCategoryIntegrationTest {
    @Test
    void classifiesRepresentativeExpenseTitles() {
        Properties dotenv = loadDotEnv();
        String apiKey = configuredValue("GROQ_API_KEY", dotenv);
        Assumptions.assumeTrue(apiKey != null && !apiKey.isBlank(),
                "Set GROQ_API_KEY in the environment or root .env to run this live test");
        String model = configuredValue("GROQ_MODEL", dotenv, "openai/gpt-oss-20b");
        String baseUrl = configuredValue("GROQ_BASE_URL", dotenv, "https://api.groq.com/openai/v1");
        ExpenseCategoryProvider provider = new GroqExpenseCategoryProvider(apiKey, model, baseUrl, new ObjectMapper());
        ExpenseCategoryService service = new ExpenseCategoryService(
                provider, 20, 30, Duration.ofMinutes(1), Clock.systemUTC());

        List<Example> examples = List.of(
                new Example("Superstore", "Groceries"),
                new Example("TV from Superstore", "Shopping"),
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

    private static Properties loadDotEnv() {
        Properties merged = new Properties();
        for (Path path : List.of(Path.of(".env"), Path.of("../.env"), Path.of("backend/.env"))) {
            if (!Files.isRegularFile(path)) continue;
            try (var reader = Files.newBufferedReader(path)) {
                Properties file = new Properties();
                file.load(reader);
                for (String name : file.stringPropertyNames()) {
                    String existing = merged.getProperty(name);
                    if (existing == null || existing.isBlank()) {
                        merged.setProperty(name, file.getProperty(name));
                    }
                }
            } catch (IOException ignored) {
                // Try the next project-local dotenv location.
            }
        }
        return merged;
    }

    private static String configuredValue(String name, Properties dotenv) {
        return configuredValue(name, dotenv, null);
    }

    private static String configuredValue(String name, Properties dotenv, String fallback) {
        String value = System.getenv(name);
        if (value != null && !value.isBlank()) return value;
        return dotenv.getProperty(name, fallback);
    }

    private record Example(String title, String category) {}
}
