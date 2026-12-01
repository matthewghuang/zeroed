package com.zeroed.app.dto;

import org.hibernate.validator.constraints.Length;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
	@Email
	@NotBlank
	String email,

	@NotBlank
	@Length(max = 72)
	String password,

    @NotBlank
    @Size(min = 3, max = 30)
    @Pattern(regexp = "[A-Za-z0-9._-]+")
    String username) {
}
