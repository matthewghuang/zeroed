package com.zeroed.app.models;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;

@Entity
@Table(
    name = "users",
    uniqueConstraints = @UniqueConstraint(
        name = "uk_users_email",
        columnNames = "email"
    )
)
public class User {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

	@Email
	@NotBlank
	@Size(max = 254)
    @Column(name = "email", nullable = false, length = 254)
    private String email;

    // Store only the encoded result returned by Spring Security's PasswordEncoder.
	@NotBlank
    @Column(name = "password_hash", nullable = false, length = 255)
    private String passwordHash;
    @Size(max = 30)
    @Column(name = "username", length = 30, unique = true)
    private String username;

	@NotNull
    @Enumerated(EnumType.STRING)
    @Column(name = "role", nullable = false, length = 16)
    private UserRole role = UserRole.REGULAR;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected User() {
    }

    /** Create a regular user. Pass an already-encoded password hash, never a raw password. */
    public User(String email, String passwordHash) {
        this.email = email;
		this.passwordHash = passwordHash;
        this.role = UserRole.REGULAR;
    }

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) {
            createdAt = Instant.now();
        }
        if (role == null) {
            role = UserRole.REGULAR;
        }
    }

    public Long getId() {
        return id;
    }

    public String getEmail() {
        return email;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public UserRole getRole() {
        return role;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public String getUsername() {
        return username;
}

    public void setUsername(String username) {
        this.username = username;
}
}
