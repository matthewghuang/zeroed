package com.zeroed.app.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ClassifyExpenseRequest(@NotBlank @Size(max = 200) String title) {}
