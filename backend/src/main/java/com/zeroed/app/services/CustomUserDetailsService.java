package com.zeroed.app.services;

import java.util.Locale;
import java.util.Optional;

import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import com.zeroed.app.models.User;
import com.zeroed.app.repositories.UserRepository;

@Service 
public class CustomUserDetailsService implements UserDetailsService {
	private final UserRepository userRepository;

	public CustomUserDetailsService(UserRepository userRepository) {
		this.userRepository = userRepository;
	}

	// The login field accepts an email or a username. Usernames never contain '@',
	// so the two cannot be confused.
	@Override
	public UserDetails loadUserByUsername(String identifier) throws UsernameNotFoundException {
		String value = identifier.trim().toLowerCase(Locale.ROOT);
		Optional<User> found = value.contains("@")
			? userRepository.findByEmail(value)
			: userRepository.findByUsername(value);
		User user = found.orElseThrow(() -> new UsernameNotFoundException("Invalid credentials"));

		// The principal name stays the email, because other controllers look the user up by it.
		return org.springframework.security.core.userdetails.User
			.withUsername(user.getEmail())
			.password(user.getPasswordHash())
			.roles(user.getRole().name())
			.build();
	}
	
}