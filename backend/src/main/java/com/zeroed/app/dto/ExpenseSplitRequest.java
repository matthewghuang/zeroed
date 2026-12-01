package com.zeroed.app.dto;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

import com.zeroed.app.models.ExpenseSplitType;

import tools.jackson.databind.JsonNode;

public record ExpenseSplitRequest(ExpenseSplitType type, List<Long> participantIds, Map<Long, BigDecimal> values) {
    private static final Pattern VALUE = Pattern.compile("[0-9]{1,9}(?:\\.[0-9]{1,4})?");

    static ExpenseSplitRequest from(JsonNode body, Map<String, String> errors) {
        ExpenseSplitType type = null;
        if (body.has("splitType")) {
            JsonNode node = body.get("splitType");
            type = switch (node.isString() ? node.asString() : "") {
                case "equal" -> ExpenseSplitType.EQUAL;
                case "percentage" -> ExpenseSplitType.PERCENTAGE;
                case "ratio" -> ExpenseSplitType.RATIO;
                case "exact" -> ExpenseSplitType.EXACT;
                default -> null;
            };
            if (type == null) errors.put("splitType", "must be equal, percentage, ratio, or exact");
        }
        List<Long> ids = body.has("participantIds")
                ? ExpenseRequestValidation.participantIds(body.get("participantIds"), errors) : null;
        Map<Long, BigDecimal> values = body.has("splits") ? values(body.get("splits"), errors) : null;
        return new ExpenseSplitRequest(type, ids, values);
    }

    private static Map<Long, BigDecimal> values(JsonNode node, Map<String, String> errors) {
        if (node.isArray() && !node.isEmpty()) {
            Map<Long, BigDecimal> values = new LinkedHashMap<>();
            for (JsonNode entry : node) {
                Long id = ExpenseRequestValidation.userId(entry.get("userId"));
                JsonNode value = entry.get("value");
                if (!entry.isObject() || entry.size() != 2 || id == null || values.containsKey(id)
                        || value == null || !value.isString() || !VALUE.matcher(value.asString()).matches()) {
                    errors.put("splits", "must contain only unique integer user IDs and nonnegative decimal string values");
                    return null;
                }
                values.put(id, new BigDecimal(value.asString()));
            }
            return values;
        }
        errors.put("splits", "must be a non-empty array of {userId, value} entries");
        return null;
    }
}
