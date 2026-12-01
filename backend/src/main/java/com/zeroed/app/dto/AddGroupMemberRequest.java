package com.zeroed.app.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AddGroupMemberRequest(@NotBlank @Size(max = 30) String username) {
}
